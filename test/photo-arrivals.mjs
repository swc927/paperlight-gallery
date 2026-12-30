// Run with node test/photo-arrivals.mjs. Only a throwaway, loopback PHP site
// and a one-pixel PNG are used. No live artwork, wallet or network provider.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {copyFile,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const base=await mkdtemp(join(tmpdir(),'paperlight-photos-'));
const web=join(base,'public_html'),photos=join(base,'.collector-photos');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const ready={number:'997',size:1,sha256:digest(png)};
const pending={number:'2',size:0,sha256:null};
const manifest=JSON.stringify({series:'PhantaBear',items:[{number:'11',image:'data:image/avif;base64,AA=='}]});
const snapshot=arrivals=>writeFile(join(web,'exhibit-owned.json'),JSON.stringify({
  revision:digest(manifest).slice(0,16),block:1,checked:Math.floor(Date.now()/1000),visible:['11'],arrivals
}));
let server;
try{
  await mkdir(web);
  await mkdir(photos);
  for(const name of ['prints.php','guest-art.php'])await copyFile(new URL('../deploy/'+name,import.meta.url),join(web,name));
  await writeFile(join(web,'index.html'),'<script type="application/json" id="prints">'+manifest+'</script>');
  const file=join(photos,ready.sha256+'.png');
  await writeFile(file,png);
  server=spawn('php',['-S','127.0.0.1:0','-t',web],{stdio:['ignore','ignore','pipe']});
  const [banner]=await once(server.stderr,'data',{signal:AbortSignal.timeout(5000)});
  const origin=banner.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(origin,'Expected a local PHP server');
  const request=(query='',method='GET')=>fetch(origin+'/prints.php'+query,{method,redirect:'error'});
  const page=async query=>(await request(query)).text();
  const ids=html=>[...html.matchAll(/<article id="bear-(\d+)">/g)].map(match=>match[1]);
  await snapshot();
  assert.deepEqual(ids(await page()),['11']);
  await snapshot([ready,pending]);
  const html=await page();
  assert.deepEqual(ids(html),['997','2','11']);
  assert.match(html,/href="\?photo=997"/);
  assert.match(html,/Awaiting original/);
  assert.doesNotMatch(html,/\?photo=2"/);
  for(const id of ids(html))assert.ok(html.includes('href="https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/'+id+'"'));
  const response=await request('?photo=997');
  assert.equal(response.headers.get('content-type'),'image/png');
  assert.match(response.headers.get('cache-control'),/no-store/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),png);
  assert.equal((await request('?photo=997','HEAD')).status,200);
  for(const bad of ['2','11','0997','-1','10001','../997','997%0A',ready.sha256])
    assert.equal((await request('?photo='+bad)).status,404);
  assert.equal((await request('?photo[]=997')).status,404);
  const batch=Array.from({length:150},(_,i)=>({...pending,number:String(i+100)}));
  await snapshot([...batch,ready]);
  assert.deepEqual(ids(await page('?page=13')),[...batch.slice(144).map(r=>r.number),'997','11']);
  // Removing a sold token revokes its link, even with bytes still on disk.
  await snapshot([pending]);
  assert.equal((await request('?photo=997')).status,404);
  assert.deepEqual(ids(await page()),['2','11']);
  for(const invalid of [[ready,ready],[{...ready,size:2}],[{...ready,sha256:'../other'}]]){
    await snapshot(invalid);
    assert.equal((await request('?photo=997')).status,404);
  }
  await snapshot([ready]);
  const altered=Buffer.from(png);
  altered[45]^=1;
  await writeFile(file,altered);
  assert.equal((await request('?photo=997')).status,404);
  console.log('PASS photo arrivals, ordering, pagination, pending, exact PNG, removal and invalid metadata');
}finally{
  if(server?.pid&&server.exitCode===null)server.kill();
  await rm(base,{recursive:true,force:true});
}
