import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {chatPayload,chatLimit,maxLength,nickname} from '../src/room-chat-protocol.js';
import {linkRoom} from '../src/friend-link.js';

test('Chat accepts bounded plain text or a valid gallery selection only',()=>{
  for(const text of [42,{},null,'  ','\n\u202e','x'.repeat(maxLength+1)])
    assert.equal(chatPayload({text}),null);
  assert.deepEqual(chatPayload({text:'   🚀\r\n  你好！   ',sender:'host',bear:0}),{text:'🚀 你好！'});
  assert.deepEqual(chatPayload({text:'',art:0}),{text:'',art:0});
  for(const art of ['0',false,1.3,-1,99999,{}])assert.equal(chatPayload({text:'',art}),null);
  assert.deepEqual(chatPayload({text:'<i>hello</i>'}),{text:'<i>hello</i>'});
});

test('A burst cools down independently on each link',t=>{
  t.mock.timers.enable({apis:['Date']});
  const first=chatLimit(),second=chatLimit();
  for(let i=0;i<5;i++)assert(first());
  assert(!first());assert(second());
  t.mock.timers.tick(4999);assert(!first());
  t.mock.timers.tick(1);assert(first());
});

test('Host assigns the speaker, relays only to joined channels and handles switches and departure',async t=>{
  class Peer extends EventEmitter{
    constructor(){super();Peer.current=this}
    destroy(){}
  }
  class Channel extends EventEmitter{
    serialization='json';
    open=true;
    messages=[];
    send(m){if(m.type==='chat')this.messages.push(m)}
    close(){this.open=false}
  }
  globalThis.window=Object.assign(new EventTarget(),{Peer});
  globalThis.document={createElement:()=>({}),head:{append:s=>s.onload()}};
  const received=[];
  const link=linkRoom({joinCode:'',preferred:0,start:{wing:8,x:0,z:5,speed:0,yaw:0},
    changed:()=>{},denied:assert.fail,stopped:()=>{},receive:m=>received.push(m)});
  t.after(()=>{link.stop();delete globalThis.window;delete globalThis.document});
  await Promise.resolve();
  const peer=Peer.current;peer.emit('open');
  const [first,second,waiting]=[new Channel(),new Channel(),new Channel()];
  for(const c of [first,second,waiting])peer.emit('connection',c);
  first.emit('data',{type:'join',bear:1});
  second.emit('data',{type:'join',bear:2});
  first.emit('data',{type:'say',sender:'host',bear:0,text:' My bear ',art:2});
  assert.deepEqual(received,[{type:'chat',sender:'p1',bear:1,text:'My bear',art:2}]);
  assert.deepEqual(second.messages,received);
  assert.deepEqual(first.messages,received);
  assert.deepEqual(waiting.messages,[]);
  first.emit('data',{type:'choose',bear:4});
  for(let i=0;i<12;i++)first.emit('data',{type:'say',text:'message'});
  assert.equal(received.length,5);
  assert.equal(received.at(-1).bear,4);
  second.emit('data',{type:'say',text:'reply'});
  assert.equal(received.at(-1).bear,2);
  assert.equal(link.say({text:'my reply'}),'');
  assert.equal(received.at(-1).sender,'host');
  second.emit('data',{type:'leave'});
  second.emit('data',{type:'say',text:'after leaving'});
  assert.equal(received.length,7);
  link.stop();
  assert(link.say({text:'after closing'}));
  assert.equal(received.length,7);
});

test('Room nicknames are optional, normalized, bounded and never markup',()=>{
  assert.equal(nickname('   '),'');
  assert.equal(nickname('  小熊   １２  '),'小熊 12');
  assert.equal(nickname('Nai_Cha-茶'),'Nai_Cha-茶');
  for(const bad of ['---','A\u200bB','X\u202e','A\u3164B','<em>abc</em>','x" onclick="abc',{},false,'熊'.repeat(17)])
    assert.equal(nickname(bad),null);
});
