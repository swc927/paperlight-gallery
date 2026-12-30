import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../deploy/transfer-events.js',import.meta.url),'utf8');
const primary='https://phantabear.com',mirror='https://swc927.github.io';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const hash='0x'+'ab'.repeat(32);
const normal={block:99,changed:false,pending:0};

function view({origin=primary,pathname='/',online=true,shown=99,photos=false}={}){
  const requests=[],replies=[],sockets=[],notices=[],timers=new Map(),listeners={};
  let reloads=0;
  const addEventListener=(type,fn)=>{listeners[type]=fn};
  const body={dataset:{block:photos?String(shown):''},append:n=>notices.push(n)};
  const document={body,addEventListener,hidden:false,getElementById:id=>notices.find(n=>n.id===id),
    createElement:()=>({style:{},buttons:[],append(b){this.buttons.push(b)},setAttribute(k,v){this[k]=v},
      remove(){notices.splice(notices.indexOf(this),1)}})};
  const window={addEventListener,paperlightBoot:photos?undefined:{snapshot:Promise.resolve({block:shown})}};
  class WebSocket{
    constructor(url){this.url=url;this.sent=[];sockets.push(this)}
    send(data){this.sent.push(JSON.parse(data))}
    open(){this.readyState=1;this.onopen()}
    receive(message){this.onmessage({data:JSON.stringify({jsonrpc:'2.0',...message})})}
    event(subscription,result){this.receive({method:'eth_subscription',params:{subscription,result}})}
    close(){this.readyState=3;this.onclose()}
  }
  const navigator={onLine:online};
  runInNewContext(source,{
    location:{origin,pathname,reload(){reloads++}},window,document,navigator,WebSocket,AbortSignal,
    fetch:async (url,options)=>{
      requests.push({url,...options,body:JSON.parse(options.body)});
      const reply=replies.shift()||normal;
      return {ok:true,json:async()=>reply};
    },
    setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms},
    clearTimeout:id=>timers.delete(id)
  });
  return {requests,replies,sockets,notices,timers,listeners,navigator,document,reloads:()=>reloads};
}
function subscribe(app){
  const ws=app.sockets[0];
  assert.equal(ws.url,'wss://ethereum-rpc.publicnode.com');
  ws.open();ws.receive({id:1,result:'0x1a'});
  const [channel,filter]=ws.sent[0].params;
  assert.equal(ws.sent[0].method,'eth_subscribe');
  assert.equal(channel,'logs');
  assert.deepEqual(Object.keys(filter),['address','topics']);
  assert.equal(filter.address,'0x67d9417c9c3c250f61a83c7e8658dac487b56b09');
  assert.deepEqual(filter.topics,['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef']);
  const padded='0x'+'0'.repeat(24)+'a'.repeat(40);
  const log={...filter,topics:[...filter.topics,padded,padded,'0x'+'0'.repeat(63)+'5'],
    transactionHash:hash,blockNumber:'0x64',removed:false,data:'0x'};
  return {ws,log};
}

test('Only public gallery origins send an immediate catch-up, without account or credentials',async()=>{
  for(const [origin,pathname] of [['null','/'],[mirror,'/foreign/'],['https://phantabear.com.example','/']]){
    const app=view({origin,pathname});
    assert.equal(app.requests.length+app.sockets.length,0);
  }
  for(const [origin,pathname] of [[primary,'/'],['https://www.phantabear.com','/prints.php'],[mirror,'/paperlight-gallery/']]){
    const app=view({origin,pathname});
    subscribe(app);
    await tick();
    assert.equal(app.requests.length,1);
    const [req]=app.requests;
    assert.equal(req.url,(origin===mirror?primary:'')+'/transfer.php');
    assert.deepEqual(req.body,{visit:true});
    assert.deepEqual([req.method,req.credentials,req.redirect,req.referrerPolicy],['POST','omit','error','no-referrer']);
    assert.equal(req.headers['X-Gallery'],'events');
    assert.equal(req.headers['Content-Type'],'application/json');
    assert.equal(app.timers.size+app.notices.length,0);
  }
});

test('Ignore unrelated, removed, malformed and repeated transfers, then wait for finalized block events',async()=>{
  const app=view(),{ws,log}=subscribe(app);
  await tick();
  ws.onmessage({data:'broken'});
  ws.event('0x2',log);
  for(const skip of [{removed:true},{data:'0x1'},{address:''},{topics:[]},{topics:[...log.topics.slice(0,3),hash]},
    {topics:[hash,...log.topics.slice(1)]},{transactionHash:'invalid'}])ws.event('0x1a',{...log,...skip});
  assert.equal(app.requests.length,1);
  app.replies.push({...normal,pending:100});
  ws.event('0x1a',log);ws.event('0x1a',log);
  await tick();
  assert.deepEqual(app.requests.slice(1).map(r=>r.body),[{transactionHash:hash}]);
  assert.deepEqual(ws.sent.at(-1).params,['newHeads']);
  ws.receive({id:2,result:'0x2b'});
  ws.event('0x2b',{number:'0x6a'});
  ws.event('0x2b',{number:'0x6b'});
  assert.equal(ws.sent.length,3);
  assert.equal(ws.sent[2].method,'eth_getBlockByNumber');
  assert.deepEqual(ws.sent[2].params,['finalized',false]);
  ws.receive({id:3,result:{number:'0x63'}});
  assert.equal(app.requests.length,2);
  app.replies.push({...normal,block:101,changed:true});
  ws.event('0x2b',{number:'0x6c'});
  ws.receive({id:3,result:{number:'0x65'}});
  await tick();
  assert.deepEqual(app.requests[2].body,{visit:true});
  assert.equal(ws.sent.at(-1).method,'eth_unsubscribe');
  assert.deepEqual(ws.sent.at(-1).params,['0x2b']);
  assert.equal(app.timers.size,0);
  assert.equal(app.notices.length,1);
  assert.equal(app.notices[0].role,'status');
  assert.equal(app.reloads(),0);
  app.notices[0].buttons[0].onclick();
  assert.equal(app.reloads(),1);
});

test('A newer server snapshot shows a dismissible notice, except when already displayed',async()=>{
  for(const photos of [false,true]){
    const app=view({photos});
    const {ws,log}=subscribe(app);
    await tick();
    app.replies.push({...normal,changed:true});
    ws.event('0x1a',log);
    await tick();
    assert.equal(app.notices.length,0);
    app.replies.push({...normal,block:111});
    app.listeners.pageshow({persisted:true});
    await tick();
    assert.equal(app.notices.length,1);
    app.notices[0].buttons[1].onclick();
    assert.equal(app.notices.length+app.reloads(),0);
  }
});

test('Bounded disconnect recovery, no timers for visits or transfers, and pause on pagehide',async()=>{
  const app=view({online:false});
  assert.equal(app.requests.length+app.sockets.length,0);
  app.navigator.onLine=true;app.listeners.online();
  await tick();
  for(const delay of [1000,2000,4000]){
    app.sockets.at(-1).close();
    assert.equal(app.timers.size,1);
    app.timers.get(delay)();app.timers.delete(delay);
  }
  app.sockets.at(-1).close();
  assert.equal(app.timers.size,0);
  assert.equal(app.requests.length,1);
  app.listeners.visibilitychange();
  assert.equal(app.sockets.length,5);
  app.listeners.pagehide();
  assert.equal(app.sockets.at(-1).readyState,3);
  assert.equal(app.timers.size,0);
});
