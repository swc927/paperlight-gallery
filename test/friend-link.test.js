import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {linkRoom} from '../src/friend-link.js';

// Reorder connection events deliberately without contacting a signalling service.
class Channel extends EventEmitter {
  serialization='json';
  messages=[];
  ready(){this.open=true;this.emit('open')}
  send(msg){this.messages.push(msg)}
  close(){this.open=false;this.emit('close')}
}
class Peer extends EventEmitter {
  static latest;
  channels=[];
  constructor(){super();Peer.latest=this}
  connect(){const c=new Channel();this.channels.push(c);return c}
  destroy(){this.destroyed=true;for(const c of this.channels)c.close()}
}
const start={x:0,z:0,yaw:0,wing:6,speed:0};
async function setup(t,guest,nick){
  t.mock.timers.enable({apis:['setInterval','setTimeout','Date']});
  globalThis.window=Object.assign(new EventTarget(),{Peer});
  globalThis.document={createElement:()=>({}),head:{append:s=>s.onload()}};
  const events=[],stops=[];
  const link=linkRoom({nick,joinCode:guest?'ABCD'.repeat(4):'',preferred:0,start,
    changed:rows=>events.push(rows),stopped:msg=>stops.push(msg),denied:assert.fail});
  t.after(()=>{link.stop();delete globalThis.window;delete globalThis.document});
  await Promise.resolve();
  const peer=Peer.latest;peer.emit('open');
  return {peer,link,events,stops};
}

test('A stalled channel gets a retry and only one channel joins, even on a late open',async t=>{
  const {peer,events,stops}=await setup(t,true);
  t.mock.timers.tick(8200);
  const [slow,ready]=peer.channels;
  ready.ready();slow.ready();
  assert.deepEqual(slow.messages,[]);
  assert.deepEqual(ready.messages,[{type:'join',bear:0}]);
  ready.emit('data',{type:'state',id:'p1',list:[{...start,id:'host',bear:0},{...start,id:'p1',bear:1}]});
  t.mock.timers.tick(12000);
  assert.equal(events.length,1);assert.deepEqual(stops,[]);
  assert.equal(peer.channels.length,2);
  assert.ok(ready.messages.some(m=>m.type==='move'));
});

test('A cancelled join never opens a new channel',async t=>{
  const {peer,link,stops}=await setup(t,true);
  link.stop();t.mock.timers.tick(31000);
  assert.equal(peer.channels.length,1);
  assert.equal(stops.length,1);assert.equal(peer.destroyed,true);
});

test('Unfinished connections take no seats and the thirteenth real player is refused',async t=>{
  const {peer,events}=await setup(t,false);
  for(let i=0;i<6;i++)peer.emit('connection',new Channel());
  for(let i=0;i<12;i++){
    const c=new Channel();
    peer.emit('connection',c);c.ready();
    c.emit('data',{type:'join',bear:0});
    assert.equal(c.messages[0].type,i<11?'state':'full');
  }
  assert.deepEqual(events.at(-1).map(r=>r.bear),[0,1,2,3,4,5,6,7,8,9,10,11]);
});

test('A silent host triggers promotion using the latest local pose, without leaving the room',async t=>{
  const {peer,events,stops,link}=await setup(t,true);
  const channel=peer.channels[0],round={game:'race',start:500,caught:[]};
  channel.ready();
  channel.emit('data',{type:'state',id:'p1',chat:true,list:[{...start,id:'host',bear:0,round},{...start,id:'p1',bear:1}]});
  t.mock.timers.tick(15100);
  link.applyPose({...start,x:1,wing:8,z:-2});
  t.mock.timers.tick(500);
  const successor=Peer.latest;
  assert.notEqual(successor,peer);
  successor.emit('open');
  assert.equal(link.hosting,true);
  assert.equal(peer.destroyed,true);
  assert.deepEqual(events.at(-1),[{...start,id:'host',bear:1,x:1,z:-2,wing:8,round,points:0,turn:0}]);
  assert.deepEqual(stops,[]);
});

test('An occupied room ID reconnects to the winning host and stale signals cannot restart promotion',async t=>{
  const {peer,events,stops,link}=await setup(t,true);
  const first=peer.channels[0];
  const list=[{...start,id:'host',bear:0},{...start,id:'p1',bear:1}];
  first.ready();first.emit('data',{type:'state',id:'p1',list});
  first.close();t.mock.timers.tick(350);
  const loser=Peer.latest;
  loser.emit('error',{type:'unavailable-id'});
  const second=peer.channels[1];
  second.ready();
  assert.equal(second.messages[0].bear,1);
  second.emit('data',{type:'state',id:'p1',list});
  first.emit('close');loser.emit('open');
  t.mock.timers.tick(9500);
  assert.equal(link.hosting,false);
  assert.equal(events.length,2);
  assert.equal(peer.channels.length,2);
  assert.deepEqual(stops,[]);
});

test('A late handshake from the same peer cannot bump the live connection',async t=>{
  const {peer,events}=await setup(t,false);
  const a=new Channel(),b=new Channel();
  a.peer=b.peer='pl-visitor-v'+'a'.repeat(15);
  peer.emit('connection',a);a.ready();a.emit('data',{type:'join',bear:1});
  peer.emit('connection',b);b.close();
  a.emit('data',{type:'choose',bear:3});
  assert.equal(events.at(-1)[1].bear,3);
  assert(a.open);
});

test('Names belong to seats, survive bear changes and stay out of motion and chat packets',async t=>{
  const {peer,events,link}=await setup(t,false,'Gallery');
  const first=new Channel(),second=new Channel();
  peer.emit('connection',first);first.ready();
  first.emit('data',{type:'join',bear:1,nick:'水 星'});
  peer.emit('connection',second);second.ready();
  second.emit('data',{type:'join',bear:2,nick:'<img>'});
  assert.deepEqual(second.messages.at(-1).names,['Gallery','水 星','']);
  first.emit('data',{type:'rename',id:'host',nick:'星星'});
  assert.deepEqual(second.messages.at(-1).names,['Gallery','星星','']);
  first.emit('data',{type:'move',pose:{...start,x:1,nick:'Bad'}});
  first.emit('data',{type:'choose',bear:4});
  assert.equal(second.messages.at(-1).names,undefined);
  assert.ok(second.messages.at(-1).list.every(r=>!('nick' in r)));
  assert.equal(events.at(-1)[1].nick,'星星');
  assert.equal(events.at(-1)[1].bear,4);
  first.emit('data',{type:'say',text:'Hi',nick:'Spoof'});
  assert.deepEqual(second.messages.at(-1),{type:'chat',sender:'p1',bear:4,text:'Hi'});
  assert.equal(link.rename(''), '');
  assert.deepEqual(second.messages.at(-1).names,['','星星','']);
  first.emit('data',{type:'leave'});
  for(let i=0;i<10;i++)second.emit('data',{type:'rename',nick:'N'+i});
  assert.deepEqual(second.messages.at(-1).names,['','N4']);
});

test('Guest names survive a host handoff and untrusted host labels are filtered',async t=>{
  const {peer,link,events}=await setup(t,true,'阿星');
  const guest=peer.channels[0];guest.ready();
  assert.deepEqual(guest.messages[0],{type:'join',bear:0,nick:'阿星'});
  const list=[{...start,id:'host',bear:0},{...start,id:'p1',bear:1}];
  guest.emit('data',{type:'state',id:'p1',list,names:['<bad>','阿星']});
  assert.equal(events.at(-1)[0].nick,undefined);
  guest.emit('data',{type:'state',id:'p1',list});
  assert.equal(events.at(-1)[1].nick,'阿星');
  assert.equal(link.rename('甜甜'),'');
  assert.deepEqual(guest.messages.at(-1),{type:'rename',nick:'甜甜'});
  guest.emit('data',{type:'state',id:'p1',list,names:['Sun','甜甜']});
  guest.close();t.mock.timers.tick(300);Peer.latest.emit('open');
  assert.equal(link.hosting,true);
  assert.equal(events.at(-1)[0].nick,'甜甜');
});
