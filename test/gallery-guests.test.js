import test from 'node:test';
import assert from 'node:assert/strict';
import {guestSelection,makeAudience} from '../src/gallery-guests.js';
import {planSalons} from '../src/arcade-plan.js';

test('Spectators reserve no playable slots and only conflicting outfits change',()=>{
  const cast=[0,1,2,3,4,5],first=guestSelection(90,11,cast,[],[]);
  assert.equal(new Set([...cast,...first]).size,17);
  const next=guestSelection(90,11,cast,[{bear:first[5]}],first);
  assert.equal(new Set([...cast,...next,first[5]]).size,18);
  assert.deepEqual(first.filter((n,i)=>next[i]!==n),[first[5]]);
  let current=next;
  for(let i=0;i<90;i++){
    const group=Array.from({length:6},(_,j)=>(i+j)%90);
    const all=guestSelection(90,11,group,[],current);
    assert.equal(new Set([...group,...all]).size,17);
    current=all;
  }
});

test('A single roster keeps the theatre, all salons and every playable choice distinct',()=>{
  const select=makeAudience(90);
  for(let start=0;start<90;start++){
    const cast=Array.from({length:6},(_,j)=>(start+j)%90);
    const hall=select(cast,[],true),theatre=select(cast,[],false);
    assert.equal(hall.length,72);
    assert.equal(theatre.length,11);
    assert.equal(new Set([...hall,...theatre,...cast]).size,89);
    const friends=hall.slice(0,5).concat(theatre[0]).map(bear=>({bear}));
    const online=select(cast,friends,true),other=select(cast,friends,false);
    assert.equal(new Set([...online,...other,...friends.map(f=>f.bear)]).size,89);
    assert.deepEqual(online,makeAudience(90)([],friends.reverse(),true));
    assert.deepEqual(hall,select(cast,[],true));
  }
});

test('All supported collections reserve six distinct players before assigning spectators',()=>{
  for(let count=72;count<=180;count++){
    const select=makeAudience(count),{readersPerRoom,salons}=planSalons(count);
    assert.equal(readersPerRoom,Math.min(8,Math.floor((count-17)/salons.length)));
    const cast=[count-1,0,1,2,3,4],online=cast.map(bear=>({bear}));
    for(const friends of [[],online]){
      const hall=select(cast,friends,true),theatre=select(cast,friends,false);
      assert.equal(hall.length,salons.reduce((n,r)=>n+r.readers,0));
      assert.ok(hall.length>=salons.length*readersPerRoom);
      if(count===93){
        assert.equal(hall.length,76);
        assert.equal(salons[0].readers,12);
      }
      assert.equal(theatre.length,11);
      const roster=[...cast,...hall,...theatre];
      assert.ok(roster.every(i=>Number.isInteger(i)&&i>=0&&i<count));
      assert.equal(new Set(roster).size,roster.length);
    }
  }
});

test('The Tea Room has a walking teapot until the player chooses that bear',()=>{
  const cast=[0,1,2,3,4,5],tea=77,select=makeAudience(93,93,tea);
  const halls=select(cast,[],true),theatre=select(cast,[],false);
  const {salons}=planSalons(93);
  const room=salons.find(s=>s.name==='Tea Room');
  const start=salons.slice(0,room.i).reduce((n,s)=>n+s.readers,0);
  assert.equal(halls[start+1],tea);
  assert.equal(new Set([...cast,...halls,...theatre]).size,93);
  cast[0]=tea;
  for(const large of [true,false])assert.ok(!select(cast,[],large).includes(tea));
});
