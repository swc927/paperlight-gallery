import test from 'node:test';
import assert from 'node:assert/strict';
import {guestSelection,makeAudience} from '../src/gallery-guests.js';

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
