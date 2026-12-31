import test from 'node:test';
import assert from 'node:assert/strict';
import {activate} from '../src/edition.js';

activate({active:Array(93),slots:[],key:'visibility'},Array(87));
const {salons,placements,bayFor,arcadeSight}=await import('../src/arcade-plan.js');
const {visibleSalons}=await import('../src/arcade-sightlines.js');

test('Visible rooms include every open line of sight through arches and under the mirror',()=>{
  assert.equal(salons.length,15);
  for(const room of salons)for(const wall of room.walls){
    if(!wall.door)continue;
    for(const d of [-.01,0,.01,1.5,5.6])for(const u of [-1.98,0,1.98]){
      const eye={x:wall.x+wall.nx*d+wall.nz*u,z:wall.z+wall.nz*d-wall.nx*u,y:1.6};
      const mask=visibleSalons(eye);
      assert.equal(mask,visibleSalons({...eye,y:-eye.y}));
      assert.ok(mask&(1<<bayFor(eye)));
      assert.ok(mask&(1<<wall.neighbor));
      for(const {point,room:i} of placements){
        if(arcadeSight(eye,point))assert.ok(mask&(1<<i));
      }
    }
  }
});

test('Hidden corners are culled while a distant room stays visible through aligned doors',()=>{
  const eye={x:salons[0].x,z:salons[0].z+4};
  const mask=visibleSalons(eye);
  assert.ok(mask&(1<<12));
  assert.ok(!(mask&(1<<14)));
});
