import test from 'node:test';
import assert from 'node:assert/strict';
import {capacity,pose,snapshot,visitState} from '../src/visit-state.js';

import {readCode} from '../src/friend-link.js';

test('Room codes accept pasted links and spaced characters but reject ambiguous input',()=>{
  const sample='ABCD'.repeat(4);
  assert.equal(readCode('  abcd abcd-abcd abcd '),sample);
  assert.equal(readCode('https://example.org/play/#room='+sample),sample);
  for(const bad of ['',sample.slice(1),sample+'5','0'.repeat(16),'I'.repeat(16),sample+'?other'])assert.equal(readCode(bad),'');
});

const start={x:1,z:2,yaw:0,speed:0,wing:-1};
const guest={id:'a1',bear:0,...start};

test('Every room clamps its coordinates, speed and heading',()=>{
  for(let wing=-1;wing<=7;wing++){
    const [x,low,high]=wing===-1?[5.3,-6.4,6.4]:wing===6?[6.52,-8.4,9.6]:wing===7?[33,-66,0]:[12,-96,0];
    const p={wing,x:100,z:100,speed:12,yaw:Math.PI*1.5};
    assert.deepEqual(pose(p),{wing,x,z:high,speed:4.3,yaw:-Math.PI/2});
    assert.deepEqual(pose({...p,x:-100,z:-200,speed:-1,yaw:-p.yaw}),{wing,x:-x,z:low,speed:0,yaw:Math.PI/2});
  }
  for(const yaw of [-Math.PI,Math.PI,0,Number.MAX_VALUE,-Number.MAX_VALUE]){
    const p=pose({...start,yaw});
    assert.ok(Math.abs(p.yaw)<=Math.PI);
    assert.deepEqual(pose(p),p);
  }
});

test('Malformed movement and identity fields fail without coercion',()=>{
  const room=visitState();
  for(const value of [null,[],{},Object.create(start),{...start,wing:9},{...start,wing:-2},{...start,wing:1.5}])
    assert.equal(pose(value),null);
  for(const field of Object.keys(start))for(const bad of [undefined,null,'0',false,NaN,Infinity,-Infinity]){
    const value={...guest,[field]:bad};
    assert.equal(snapshot([value]),null);
    assert.equal(room.add('a',1,value),null);
  }
  for(const id of [1,null,'','A','a b','a\n','__proto__','a'.repeat(17)]){
    assert.equal(room.add(id,0,start),null);
    assert.equal(snapshot([{...guest,id}]),null);
  }
  for(const bear of ['1',-1,90,1.5,null,NaN]){
    assert.equal(room.add('a',bear,start),null);
    assert.equal(snapshot([{...guest,bear}]),null);
  }
  assert.deepEqual(room.list(),[]);
});

test('Snapshots reject duplicates, holes and oversized rosters and copy only allowed fields',()=>{
  const input={...guest,z:100,extra:'ignored'};
  const rows=snapshot([input]);
  input.bear=4;
  assert.deepEqual(rows,[{...guest,z:6.4}]);
  for(const value of [null,guest,[],new Array(1),[guest,null],[guest,{...guest,id:'b'}],
    [guest,{...guest,bear:1}],Array.from({length:capacity+1},(_,bear)=>({...guest,bear,id:String(bear)}))])
    assert.equal(snapshot(value),null);
});

test('Simultaneous join preferences wrap, full rooms reject joins and seats reopen in order',()=>{
  const room=visitState();
  assert.equal(capacity,12);
  for(const id of 'abcdefghijkl')assert.ok(room.add(id,89,start));
  assert.deepEqual(room.list().map(g=>g.bear),[89,0,1,2,3,4,5,6,7,8,9,10]);
  assert.deepEqual(snapshot(room.list()),room.list());
  assert.equal(room.add('m',8,start),null);
  assert.equal(room.remove('b'),true);
  assert.equal(room.remove('b'),false);
  assert.equal(room.add('a',0,start),null);
  assert.equal(room.add('m',0,start).bear,0);
  assert.equal(room.list().map(g=>g.id).join(''),'acdefghijklm');
});

test('The first claim wins. Losing or invalid updates leave the entire roster intact',()=>{
  const room=visitState();
  room.add('a',0,start);room.add('b',1,start);
  assert.equal(room.take('b',2),true);
  const before=room.list();
  assert.equal(room.take('b',2),true);
  assert.equal(room.take('a',2),false);
  assert.equal(room.take('a',90),false);
  assert.equal(room.take('c',1),false);
  assert.equal(room.move('c',start),false);
  assert.equal(room.move('a',{...start,yaw:NaN}),false);
  assert.deepEqual(room.list(),before);
  assert.equal(room.take('a',1),true);
  assert.equal(room.remove('b'),true);
  assert.equal(room.take('a',2),true);
});

test('Caller mutations and extra movement fields cannot overwrite host state',()=>{
  const room=visitState(),id='a'.repeat(16);
  const joined=room.add(id,3,start);
  joined.bear=4;room.list()[0].id='b';
  const move={...guest,wing:6,x:100};
  assert.equal(room.move(id,move),true);
  move.z=0;
  assert.deepEqual(room.list(),[{...start,id,bear:3,wing:6,x:6.52}]);
});

test('Gesture changes survive a round trip without invalidating older clients',()=>{
  assert.deepEqual(pose(start),start);
  for(const gesture of [255,0,8]){
    const msg={...guest,gesture};
    assert.deepEqual(snapshot([msg]),[msg]);
  }
  for(const gesture of [-1,256,.5,'1',Infinity,{},[1]])assert.deepEqual(pose({...start,gesture}),start);
});

test('Rooftop, pose and game packets stay bounded',()=>{
  const base={...start,wing:8,x:99,z:-99,y:100,pose:'highfive',round:{game:'seek',start:1,caught:['a','!']},points:300};
  assert.deepEqual(pose(base),{...base,x:15,z:-12,y:0,round:{...base.round,caught:['a']},points:3,turn:0});
  assert.equal(pose({...base,wing:7}).y,3.34);
  assert.equal(pose({...base,pose:'<img>'}).pose,'');
});
