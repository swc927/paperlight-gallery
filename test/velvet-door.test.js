import assert from 'node:assert/strict';
import test from 'node:test';
import {clearGuards,threshold} from '../src/velvet-door.js';
import {salons} from '../src/arcade-plan.js';

test('VVIP has a clear central aisle and both guards have a protected footprint',()=>{
  const wall=salons[0].walls[4];
  assert.equal(wall.x,threshold.x);
  assert.equal(wall.z,0);
  assert.equal(wall.door,false);
  for(let z=-7.5;z<-.66;z+=.053){
    const centre={x:threshold.x,z};
    assert.deepEqual(clearGuards({...centre}),centre);
    for(const side of [-1,1]){
      const x=threshold.x+side*1.96;
      for(let offset=-1;offset<=1;offset+=.043){
        const p=clearGuards({x:x+offset,z});
        assert.ok(p.z<=-.66+1e-9 && Math.hypot(p.x-x,p.z+1.12)>=.81-1e-9);
      }
    }
  }
});
