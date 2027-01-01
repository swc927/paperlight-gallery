// npm run build -- --pages --fast --collection <reviewed-player>
// node test/fast-player.mjs [--webkit]
// Time the local browser independently of the production network.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {localMedia} from './fixture-media.mjs';
import {expected} from '../pages-edition.mjs';

const html=await readFile(new URL('../dist/pages/index.html',import.meta.url),'utf8');
const data=id=>html.match(new RegExp('<script type="application/json" id="'+id+'">([^<]+)</script>'))[1];
const items=id=>JSON.parse(data(id));
assert.ok(Buffer.byteLength(html)<9*1024*1024,'Check the opening download budget.');
assert.equal(createHash('sha256').update(data('prints')).digest('hex'),expected);
const art=[...items('textures'),...items('wing-art')];
const voices=items('cast-voice').tracks;
const music=items('piano-recordings').map(t=>t.audio);
const allowed=new Set([...art,...voices,...music]);
assert.equal(allowed.size,65);
const files=new Map();
for(const path of allowed){
  const asset=await localMedia(new URL(path,'http://localhost'));
  files.set('/'+path,asset);
}
const requests=[],errors=[];
const server=createServer((req,res)=>{
  if(req.method==='GET'&&req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
  if(req.method==='GET'&&files.has(req.url)){
    requests.push(req.url.slice(1));
    const {contentType,body}=files.get(req.url);
    return res.writeHead(200,{'Content-Type':contentType}).end(body);
  }
  if(/^\/jay-exhibit\/stage-[1-6]\.webp$/.test(req.url)){
    // A photograph on the current salon's rail can arrive after startup.
    return readFile(new URL('../dist/pages'+req.url,import.meta.url)).then(body=>
      res.writeHead(200,{'Content-Type':'image/webp'}).end(body),()=>{
        errors.push('Missing portrait');res.writeHead(404).end();
      });
  }
  if(req.url==='/favicon.ico')return res.writeHead(204).end();
  errors.push('Unexpected request');res.writeHead(404).end();
});
const safari=process.argv.includes('--webkit');
const browser=await (safari?webkit:chromium).launch(safari?{}:{executablePath:process.env.CHROME||undefined});
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'en-US'});
  p.on('pageerror',error=>errors.push(error.message));
  p.on('console',log=>{if(log.type()==='error')errors.push(log.text().slice(0,130))});
  const origin='http://127.0.0.1:'+server.address().port;
  await p.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin){
      if(u.pathname.startsWith('/jay-exhibit/')&&!await p.locator('body[data-ready=yes]').count())
        errors.push('Early portrait request');
      return r.continue();
    }
    errors.push('Unexpected external request');return r.abort();
  });
  p.setDefaultTimeout(25000);
  const start=Date.now();
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.locator('body[data-ready=yes][data-level=salons][data-cast=bears]').waitFor({state:'attached'});
  const elapsed=Date.now()-start;
  await p.waitForFunction(()=>document.querySelector('#salonAudio')?.dataset.preset==='0');
  assert.deepEqual(requests,[]);
  console.log('PASS',safari?'WebKit':'Chromium',elapsed+'ms localhost ready,',Buffer.byteLength(html),'bytes, approved prints, 65 checked media files, no early media downloads');
  const playing=()=>p.waitForFunction(()=>{
    const a=document.querySelector('#salonAudio');
    return a?.src.startsWith('blob:')&&!a.paused&&a.duration>15&&a.currentTime>0;
  });
  await p.tap('#skyBar [data-sky=menu]');
  await playing();
  assert.deepEqual(requests,[music[0]]);
  await p.keyboard.press('Escape');await p.keyboard.press('u');
  await p.tap('#songNext');await playing();
  assert.deepEqual(requests,music.slice(0,2));
  await p.keyboard.press('Escape');await p.keyboard.press('Home');
  await p.locator('body[data-level=art]').waitFor({state:'attached'});
  assert.deepEqual(new Set(requests.slice(2)),new Set(items('textures')));
  await p.keyboard.press('c');
  await p.waitForFunction(()=>document.querySelector('#overlay.duet'));
  await p.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.mp3')).length>=3);
  assert.ok(voices.includes(requests.at(-1)));
  assert.deepEqual(errors,[]);
  console.log('PASS two streamed piano selections, on-demand lobby, on-demand cast audio and unchanged CSP');
}finally{await browser.close();server.close()}
