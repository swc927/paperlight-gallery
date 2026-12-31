import assert from 'node:assert/strict';
import test from 'node:test';
import {salonHanging,rankOf,ranks} from '../src/salon-hanging.js';
import {visitState,pose} from '../src/visit-state.js';
import {arrival} from '../src/salon-party.js';

const bears=Object.keys(ranks).map((number,i)=>({i,number}));
const face=i=>'portrait'+i;
const pose0={x:1,z:-4,yaw:1.4,wing:7,speed:0};
test('OpenSea ranks follow the active collection and keep centre, wings and side placements',()=>{
  assert.equal(bears.length,93);
  assert.equal(new Set(Object.values(ranks)).size,93);
  assert.equal(rankOf('8734'),92);
  assert.equal(rankOf('unknown'),null);
  const display=salonHanging(bears,[],face);
  assert.deepEqual(display.map(e=>rankOf(e.number)),[92,163,264,304,289,187]);
  assert.ok(display.every(e=>e.house&&e.image===face(bears.find(b=>b.number===e.number).i)));
  assert.equal(rankOf(salonHanging(bears.filter(b=>b.number!=='8734'),[],face)[0].number),163);
});
test('Verified art occupies only its booked frame, rotates without duplicates and restores curator art',()=>{
  const premium={slot:1,number:'8734',id:'guest'},side={slot:3,number:'200',id:'another'};
  const frames=salonHanging(bears,[premium,side],face);
  assert.equal(frames[1],premium);assert.equal(frames[3],side);
  assert.equal(new Set(frames.map(e=>e.number)).size,6);
  assert.equal(frames[5].number,'2559');
  assert.equal(salonHanging(bears,[],face)[0].number,'8734');
});
test('Private movement requires eligibility, including host recovery, and cannot displace the outside pose',()=>{
  const room=visitState(i=>i===23);
  const inner={...pose0,privateSalon:true,salon:{x:-2,z:3,yaw:1.1,speed:2.5}};
  assert.equal(room.add('bad',0,inner),null);
  room.add('one',0,pose0);
  assert.equal(room.move('one',inner),false);
  assert.ok(room.take('one',23));assert.ok(room.move('one',inner));
  assert.equal(room.take('one',0),false);
  assert.equal(room.list()[0].x,1);
  assert.deepEqual(room.list()[0].salon,inner.salon);
  assert.equal(pose({...inner,salon:{x:Infinity}}).salon,null);
  assert.equal(pose({...inner,salon:{...inner.salon,z:9000}}).salon.z,5.1);
  assert.ok(room.move('one',{...pose0,privateSalon:false}));
  assert.equal(room.list()[0].salon,null);assert.ok(room.take('one',0));
});
test('Twelve stationary entrants get distinct, separated starting locations',()=>{
  const rows=[];
  for(let i=0;i<12;i++){
    const salon=arrival(rows,i);
    assert.ok(rows.every(r=>Math.hypot(r.salon.x-salon.x,r.salon.z-salon.z)>1.08));
    rows.push({id:i,privateSalon:true,salon});
  }
});
