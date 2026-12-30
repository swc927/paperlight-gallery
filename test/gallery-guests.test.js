import test from 'node:test';
import assert from 'node:assert/strict';
import {guestSelection} from '../src/gallery-guests.js';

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
