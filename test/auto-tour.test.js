import test from 'node:test';
import assert from 'node:assert/strict';
import {salons,placements,planSalons,bayFor,bayEntry,arcadeSight} from '../src/arcade-plan.js';
import {createTour,tourOrder} from '../src/auto-tour.js';

test('A walking tour covers every lightbox once, including new rows and partial rooms',()=>{
  for(const count of [72,90,93,108,109,144,145,180,216]){
    const plan=planSalons(count);
    for(const r of plan.salons){
      const stops=tourOrder(r,plan.salons,plan.placements);
      assert.equal(stops.length,count);
      assert.equal(new Set(stops.map(s=>s.i)).size,count);
      assert.equal(stops[0].room,r.i);
      assert.equal(stops.filter((s,i)=>!i||s.room!==stops[i-1].room).length,plan.salons.length);
    }
  }
});

test('From any salon the full route uses open arches, avoids furniture and pauses at each frame',()=>{
  for(const room of salons){
    let p=bayEntry(room.i);
    const tour=createTour(p),seen=new Set();
    for(let i=0;i<tour.count;i++){
      const leg=tour.step(p,.05,false),f=tour.target;
      assert.ok(leg.length);
      for(const q of leg){
        assert.ok(arcadeSight(p,q,true));
        p=q;
      }
      assert.equal(tour.number,i+1);
      assert.equal(bayFor(p),f.room);
      assert.ok(arcadeSight(p,f.point));
      assert.equal(tour.step(p,.05,false),undefined);
      assert.ok(tour.viewing);
      seen.add(f.i);
      tour.paused=true;
      tour.step(p,60,false);
      assert.ok(tour.viewing);
      tour.paused=false;
      tour.step(p,3.66,false);
      assert.ok(tour.viewing);
    }
    assert.equal(tour.step(p,.05,false),'done');
    assert.equal(seen.size,placements.length);
  }
});

test('A blocked path retries from the current position without skipping a work',()=>{
  const p=bayEntry(0),tour=createTour(p),target=tour.target;
  const first=tour.step(p,.05,false);
  assert.equal(tour.step(p,20,true),undefined);
  assert.equal(tour.step(p,0,false),undefined);
  const alternate=tour.step(p,.05,false);
  assert.notDeepEqual(first,alternate);
  for(let i=0;i<8&&!tour.paused;i++)tour.step(p,.05,false);
  assert.ok(tour.paused);
  assert.equal(tour.target,target);
  assert.equal(tour.viewing,false);
  tour.paused=false;
  assert.deepEqual(tour.step(p,.05,false),first);
});
