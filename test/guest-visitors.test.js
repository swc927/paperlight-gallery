import assert from 'node:assert/strict';
import test from 'node:test';
import {salonPose,salonReaders} from '../src/guest-visitors.js';

test('VVIP visitors use different approved bears, skipping the cast and connected players',()=>{
  const bears=Array.from({length:90},(_,i)=>({number:String(i+1),seed:1+67*i,traits:{Accessories:'TEAPOT'}}));
  const reserved=[0,1,2,3,4,5,28,15,16];
  const readers=salonReaders(bears,reserved);
  assert.equal(new Set(readers.map(b=>b.number)).size,4);
  for(const b of readers)assert.ok(!reserved.includes(bears.indexOf(b)));
  assert.equal(salonReaders([bears[0],bears[0],bears[1]],[]).length,2);
  assert.deepEqual(salonReaders(bears.slice(0,6),reserved),[]);
  assert.deepEqual(salonReaders([]),[]);
});

test('All four salon visitors walk, pause at two frames and stay clear of one another and furniture',()=>{
  const stops=Array.from({length:4},()=>new Set());
  for(let frame=0;frame<60*30;frame++){
    const t=frame/60;
    const people=stops.map((_,i)=>salonPose(i,t));
    for(const [i,p] of people.entries()){
      const last=salonPose(i,t-1/60);
      const speed=60*Math.hypot(p.x-last.x,p.z-last.z);
      const delta=p.yaw-last.yaw;
      assert.ok(speed<1.1&&Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.06);
      assert.ok(Math.abs(p.x)>.9&&Math.hypot(p.x,p.z)<4.6);
      assert.ok(Math.hypot(Math.abs(p.x)-4.76,p.z+1.61)>1.1);
      assert.ok(Math.abs(p.x)<2.12||p.z<.1);
      for(let j=0;j<i;j++)assert.ok(Math.hypot(p.x-people[j].x,p.z-people[j].z)>1.8);
      if(p.attention===1&&speed===0)stops[i].add(p.x+','+p.z);
    }
  }
  for(const views of stops)assert.equal(views.size,2);
});
