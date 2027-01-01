import {test} from 'node:test';
import assert from 'node:assert/strict';

// Fake browser, monotonic clock and transport. No connections, persistent IDs,
// analytics writes, real accounts or wallet prompts.
async function simulate(t,privacy={}){
  const listeners={},requests=[],headers=[],storage=new Map();
  const handle=(key,fn)=>{listeners[key]=fn};
  const target={closest:()=>false};
  let timer,now=100;
  for(const [name,value] of Object.entries({
    location:{origin:'https://phantabear.com'},navigator:privacy,performance:{now:()=>now},
    document:{addEventListener:handle,visibilityState:'visible',hidden:false,documentElement:{lang:'en'}},
    window:{addEventListener:handle},localStorage:{getItem:k=>storage.get(k),removeItem:k=>storage.delete(k),setItem:(k,v)=>storage.set(k,v)},
    setInterval:fn=>{timer=fn},fetch:async(url,options)=>{
      assert.equal(url,'/players.php');assert.equal(options.credentials,'omit');
      headers.push(options.headers);requests.push(JSON.parse(options.body));return {status:204};
    }
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  const stats=await import('../src/player-stats.js?fixture='+encodeURIComponent(t.name));
  stats.startPlayerStats();
  return {stats,requests,headers,storage,
    input:opts=>listeners.pointerdown?.({type:'pointerdown',button:0,target,isTrusted:true,...opts}),
    visibility:hidden=>{
      document.hidden=hidden;document.visibilityState=hidden?'hidden':'visible';listeners.visibilitychange?.();
    },
    advance:seconds=>{for(let i=0;i<seconds;i++){now+=1000;timer?.()}}
  };
}
test('Passive traffic and synthetic clicks stay out. Day IDs, play time and action counts have fixed fields.',async t=>{
  const {stats,requests,advance,input,visibility,storage}=await simulate(t);
  advance(65);input({isTrusted:false});advance(8);
  assert.equal(requests.length,0);
  input();advance(4);assert.equal(requests.length,1);
  assert.equal(requests[0].seconds,0);
  for(const action of ['art','salon','lounge','interest','unrelated'])stats.recordPlay(action);
  advance(2);assert.equal(requests.length,2);
  assert.deepEqual(requests[1],{...requests[0],art:1,salon:1,lounge:1,interest:1,seconds:6});
  assert.equal(Object.keys(requests[1]).length,7);
  visibility(true);advance(100);visibility(false);advance(30);
  assert.equal(requests.at(-1).seconds,6);
  input();advance(95);
  assert.equal(requests.at(-1).seconds,36);
  const n=requests.length;
  stats.togglePlayerStats();input();advance(10);
  assert.equal(requests.length,n);
  assert.equal(storage.has('phanta.daily'),false);
  assert.match(stats.privacyMenu(),/statistics · Off/);
});
for(const preference of [{webdriver:true},{globalPrivacyControl:true},{doNotTrack:'1'}]){
  test('Disable statistics for '+Object.keys(preference)[0],async t=>{
    const {requests,input,advance,storage}=await simulate(t,preference);
    input();advance(60);
    assert.equal(requests.length,0);
    assert.equal(storage.size,0);
  });
}


for(const [label,userAgent,points,device] of [
  ['iPadOS','Macintosh Safari',5,'tablet'],['Android tablet','Android Chrome',2,'tablet'],
  ['iOS','iPhone Mobile',5,'phone'],['Android phone','Android Mobile',2,'phone'],
  ['desktop','X11 Linux',0,'desktop'],['other','',0,'unknown']
]){
  test('Coarse '+label+' and language headers use no model, locale region or screen details',async t=>{
    const {stats,headers,requests,input,advance}=await simulate(t,{userAgent,maxTouchPoints:points,language:'ms-MY'});
    input();
    assert.equal(headers[0]['X-Gallery-Device'],undefined);
    document.documentElement.lang='zh-Hant';
    advance(6);
    assert.deepEqual(headers[1],{'Content-Type':'application/json','X-Gallery':'Play',
      'X-Gallery-Device':device,'X-Gallery-Language':'zh-Hant','X-Gallery-Browser-Language':'ms'});
    assert.equal(Object.keys(requests[1]).length,7);
    assert.match(stats.privacyMenu(),/裝置類型/);
    document.documentElement.lang='en';
    assert.match(stats.privacyMenu(),/approximate country/);
  });
}
test('Unexpected language strings never leave the browser',async t=>{
  const {headers,input,advance}=await simulate(t,{language:'private-example'});
  document.documentElement.lang='personal';
  input();advance(6);
  assert.equal(headers[1]['X-Gallery-Browser-Language'],'unknown');
  assert.equal(headers[1]['X-Gallery-Language'],'unknown');
});
