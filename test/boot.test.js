import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pagesTemplate} from '../pages-edition.mjs';

const source=readFileSync(new URL('../src/boot.js',import.meta.url),'utf8');
const primary='https://phantabear.com',backup='https://swc927.github.io';

function launch(origin,fetch){
  const elements={},timers=new Map();
  function element(id){
    return elements[id]??={style:{setProperty(){}},getAttribute:()=>11,setAttribute(){},querySelector:element};
  }
  element('bootHelp').hidden=true;
  const window={};
  runInNewContext(source,{
    window,document:{getElementById:element},location:{origin},fetch,AbortController,
    setTimeout:(callback,ms)=>{timers.set(ms,callback);return ms},
    clearTimeout:id=>timers.delete(id)
  });
  return {boot:window.paperlightBoot,elements,timers};
}

test('The help links and loader start before any large embedded assets',()=>{
  const html=pagesTemplate(readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
  let last=-1;
  for(const token of ['id="bootPhotos"','id="bootBackup"','/*BOOT*/','ASSET_DATA',
    'phase(2,','WING_DATA','phase(3,','PRINT_VOICE','phase(4,','PIANO_DATA','phase(5,',
    'PRIVATE_PRINTS','phase(6,','/*BUNDLE*/']){
    const at=html.indexOf(token);
    assert.ok(at>last,token);
    last=at;
  }
});

test('The mirror keeps the main site link when ownership checks time out',async()=>{
  let request;
  const {boot,elements,timers}=launch(backup,(url,options)=>new Promise((resolve,reject)=>{
    request={url,options};
    options.signal.addEventListener('abort',()=>reject(Error('Unavailable')));
  }));
  assert.equal(request.url,primary+'/holdings.php');
  assert.equal(request.options.credentials,'omit');
  assert.equal(elements.bootBackup.href,primary+'/');
  timers.get(4500)();
  assert.equal(await boot.snapshot,null);
  assert.equal(elements.bootHelp.hidden,true);
  timers.get(15000)();
  assert.equal(elements.bootHelp.hidden,false);
  boot.finish();
  assert.equal(timers.size,0);
  assert.equal(elements.bootHelp.hidden,true);
  boot.failed(true);
  assert.equal(elements.bootHelp.hidden,false);
  assert.match(elements.bootNote.textContent,/WebGL/);
});

test('Only the hosted site and mirror can start a collection request',async()=>{
  let calls=0;
  const fetch=async()=>{calls++;return new Response('{"visible":[]}')};
  assert.equal(await launch('null',fetch).boot.snapshot,null);
  assert.equal(calls,0);
  assert.equal((await launch(primary,fetch).boot.snapshot).visible.length,0);
  assert.equal(calls,1);
  const full=async()=>new Response(JSON.stringify({arrivals:Array.from({length:10000},(_,i)=>String(i+1))}));
  assert.equal((await launch(backup,full).boot.snapshot).arrivals.length,10000);
  const tooLarge=async()=>new Response(' '.repeat(96*1024)+'{}');
  assert.equal(await launch(primary,tooLarge).boot.snapshot,null);
});
