import assert from 'node:assert/strict';
import test from 'node:test';
import {sharedReading} from '../src/room-life.js';
import {roomTracks} from '../src/room-tracks.js';
import {placements} from '../src/arcade-plan.js';
import {planWall} from '../src/print-plan.js';
import {prints} from '../src/shared-stage.js';

const pack=n=>Math.round(n*100);
function looking({point,normal},distance=4){
  const {x,y,z}=point;
  return [7,pack(x+normal.x*distance),pack(z+normal.z*distance),
    pack(Math.atan2(-normal.x,-normal.z)),0,0,32,4,16,pack(Math.atan2(y-1.4,distance))];
}
function sample(row,next=row){
  const tracks=roomTracks();
  tracks.add({key:0,time:1000,people:[row]},1);
  tracks.add({key:0,time:1200,people:[next]},1.2);
  tracks.draw(1.2);
  return tracks.actor(7);
}

test('Readers resolve physical lightboxes across arches and theatre tiles from the shared pose',()=>{
  const read=sharedReading(93);
  for(const f of [...placements,...prints]){
    const row=sample(looking(f)),key=f.room==null?-1:0;
    const result=read(row,key);
    assert.equal(result.phase,'view');
    assert.equal(result.frame,f.i);
    assert.equal(result.target,f.point);
    assert.equal(read(row,key),result);
  }
  const tile=planWall(93).slots[80];
  const point={x:tile.x,y:tile.y,z:9.78};
  const row=sample(looking({point,normal:{x:0,z:-1}},2.2));
  const result=read(row,-1);
  assert.deepEqual(result.target,point);
  assert.equal(result.frame,prints.length+80);
  const original=result.target;
  row.tilt+=.046;
  assert.equal(read(row,-1).target,original);
});

test('A passing turn, steps, detours and encounters cannot trigger an art gesture',()=>{
  const read=sharedReading(90),pose=looking(placements[0]);
  const row=sample(pose),next=pose.slice();
  next[3]+=2;
  const turning=sample(pose,next);
  assert.equal(read(turning,0).phase,'turn');
  for(const patch of [{speed:.01},{flag:1},{flag:2},{flag:3},{tilt:0},{yaw:row.yaw+.28}]){
    const saved={...row};
    assert.equal(read(row,0).phase,'view');
    const result=read(Object.assign(row,patch),0);
    assert.equal(result.target,null);
    assert.notEqual(result.phase,'view');
    Object.assign(row,saved);
  }
  assert.equal(read(row,-2).target,null);
  assert.equal(read(row,-3).target,null);
});
