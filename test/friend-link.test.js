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
async function setup(t,guest){
  t.mock.timers.enable({apis:['setInterval','setTimeout','Date']});
  globalThis.window=Object.assign(new EventTarget(),{Peer});
  globalThis.document={createElement:()=>({}),head:{append:s=>s.onload()}};
  const events=[],stops=[];
  const link=linkRoom({joinCode:guest?'ABCD'.repeat(4):'',preferred:0,start,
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
  t.mock.timers.tick(25000);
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

test('Unfinished connections take no seats and the seventh real player is refused',async t=>{
  const {peer,events}=await setup(t,false);
  for(let i=0;i<6;i++)peer.emit('connection',new Channel());
  for(let i=0;i<6;i++){
    const c=new Channel();
    peer.emit('connection',c);c.ready();
    c.emit('data',{type:'join',bear:0});
    assert.equal(c.messages[0].type,i<5?'state':'full');
  }
  assert.deepEqual(events.at(-1).map(r=>r.bear),[0,1,2,3,4,5]);
});
