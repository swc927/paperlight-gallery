import test from 'node:test';
import assert from 'node:assert/strict';
import {salons,placements,planSalons,bayFor,bayEntry,arcadeBoom,arcadePath,arcadeSight,arcadeConstrain} from '../src/arcade-plan.js';

test('Every supported collection gets one reachable hanging per print and contiguous room labels',()=>{
  for(const total of [71,217,90.5,NaN,'90',null])assert.throws(()=>planSalons(total),RangeError);
  for(let total=72;total<=108;total++){
    const {salons,placements}=planSalons(total);
    assert.equal(placements.length,total);
    assert.equal(new Set(placements.map(({point:p})=>p.x+','+p.z)).size,total);
    let next=0;
    for(const room of salons){
      assert.equal(room.first,next);
      assert.ok(room.count>=8&&room.count<=12);
      assert.equal(room.walls.reduce((n,w)=>n+w.count,0),room.count);
      for(const wall of room.walls){
        if(wall.width>9)assert.equal(wall.count,2);
        else assert.ok(wall.count===0||wall.count===1);
      }
      for(const {i,point,normal} of placements.slice(next,next+room.count)){
        assert.equal(i,next++);
        assert.equal(placements[i].room,room.i);
        const p={x:point.x+normal.x*7.3,z:point.z+normal.z*7.3};
        assert.equal(bayFor(p),room.i);
        assert.deepEqual(arcadeConstrain({...p}),p);
        assert.ok(arcadeSight(p,point));
      }
    }
    assert.equal(next,total);
  }
  for(const total of [89,91]){
    const plan=planSalons(total);
    assert.deepEqual(plan.placements.slice(0,80),placements.slice(0,80));
    assert.equal(plan.salons[8].count,total-80);
  }
});

test('All 90 works have an unobstructed viewing position on desktop and phone',()=>{
  assert.equal(placements.length,90);
  for(const room of salons){
    const works=placements.filter(f=>f.room===room.i);
    assert.equal(works.length,10);
    assert.deepEqual(room.walls.map(w=>w.count),room.i%2?[2,0,2,1,2,0,2,1]:[2,1,2,0,2,1,2,0]);
    for(const {point,normal} of works)for(const dist of [4.15,5.8,7.3]){
      const p={x:point.x+normal.x*dist,z:point.z+normal.z*dist};
      assert.equal(bayFor(p),room.i);
      assert.deepEqual(arcadeConstrain({...p}),p);
      assert.ok(arcadeSight(p,point));
    }
  }
});

test('Each portal can be walked both ways while walls block the camera and picks',()=>{
  let doors=0;
  for(const room of salons){
    const entry=bayEntry(room.i);
    assert.equal(bayFor(entry),room.i);
    assert.equal(arcadeBoom(entry,0,1,3.75),3.75);
    if(room.i<8)assert.ok(room.walls.some(w=>w.neighbor===room.i+1));
    for(const w of room.walls){
      const place=(d,u)=>({x:w.x+w.nx*d+w.nz*u,z:w.z+w.nz*d-w.nx*u});
      const u=w.door?4:0;
      assert.ok(!arcadeSight(place(2,u),place(-1,u)));
      assert.ok(arcadeBoom(place(2,u),-w.nx,-w.nz,4)<2);
      if(!w.door)continue;
      doors++;
      const p=place(2,0);
      assert.ok(arcadeSight(p,place(-2,0),true));
      for(let j=0;j<40;j++){
        p.x-=w.nx*.1;p.z-=w.nz*.1;
        arcadeConstrain(p);
      }
      assert.equal(bayFor(p),w.neighbor);
    }
  }
  assert.equal(doors,24);
});

test('Floor taps route around the lounge and through open doors',()=>{
  for(const room of salons)for(const dest of salons){
    let p=bayEntry(room.i);
    const end={x:dest.x,z:dest.z-6};
    const path=arcadePath(p,end);
    assert.deepEqual(path.at(-1),end);
    for(const q of path){
      assert.ok(arcadeSight(p,q,true));
      p=q;
    }
  }
});
