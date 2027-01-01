import test from 'node:test';
import assert from 'node:assert/strict';
import {bayEntry,planSalons} from '../src/arcade-plan.js';
import {makeArcadeRoutes} from '../src/arcade-routes.js';
import {makeVisitorRoutes} from '../src/visitor-route.js';

const {placements}=planSalons(93);
const frames=Array.from({length:12},(_,i)=>{
  const sign=i<6?-1:1;
  return {i,point:{x:sign*6.7,y:2.06,z:7.5-i%6*3},normal:{x:-sign,z:0}};
});
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

// Compare consecutive *resolved* steps. An oscillating visitor can travel
// at full speed without going anywhere or ever crossing a body's boundary.
function replay(routes,origin,count,hz){
  const actors=Array.from({length:routes.count+1},()=>({
    height:1.65,speed:0,root:{position:{y:0,...origin},rotation:{y:0}}
  }));
  routes.place(actors,0);
  const group=actors.slice(1,count+1);
  const last=group.map(({root})=>({...root.position,yaw:root.rotation.y,dx:0,dz:0,flips:0}));
  function advance(seconds,friends=[]){
    for(let frame=0;frame<seconds*hz;frame++){
      routes.step(1/hz,actors,0,friends);
      for(let i=0;i<count;i++){
        const {position:p,rotation:r}=group[i].root,q=last[i];
        const dx=p.x-q.x,dz=p.z-q.z,delta=r.y-q.yaw;
        const flip=dx*q.dx+dz*q.dz< -1e-6&&Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))>.5;
        q.flips=flip?q.flips+1:0;
        if(q.flips>2)assert.fail('Repeated reversal for visitor '+(i+1)+' at '+hz+' fps');
        q.x=p.x;q.z=p.z;q.dx=dx;q.dz=dz;q.yaw=r.y;
      }
    }
  }
  return {actors,advance};
}

test('Sakura readers settle beside an occupied print and resume their route',()=>{
  for(const hz of [20,60]){
    const {actors,advance}=replay(makeArcadeRoutes(placements,93),bayEntry(0),12,hz);
    advance(57);
    const reader=actors[2],spot={...reader.root.position};
    assert.equal(reader.visit.phase,'view');
    advance(1);
    assert.ok(gap(reader.root.position,spot)<.001);
    assert.ok(gap(reader.root.position,actors[9].root.position)>1.36);
    advance(12);
    assert.ok(gap(reader.root.position,spot)>.1);
  }
});

test('A theatre visitor waits beside a friend blocking a print and returns when it clears',()=>{
  for(const hz of [30,60]){
    const {actors,advance}=replay(makeVisitorRoutes(frames,93,true),{x:1.26,z:5.86},16,hz);
    const friend=Object.freeze({x:-4.9,y:0,z:-7.05});
    advance(19,[friend]);
    assert.ok(gap(actors[1].root.position,friend)>1.11);
    assert.ok(actors[1].speed<.02);
    advance(2);
    assert.equal(actors[1].visit.phase,'view');
    assert.ok(gap(actors[1].root.position,{x:-5.14,z:-7.22})<.01);
  }
});

test('Leaving a prop encounter does not alternate between two passing sides',()=>{
  const {actors,advance}=replay(makeVisitorRoutes(frames,93,true),{x:1.26,z:5.86},16,60);
  actors[1].encounter={x:-4.88,z:-.72,look:actors[0].root.position};
  advance(9);
  assert.ok(gap(actors[1].root.position,actors[2].root.position)>1.27);
  delete actors[1].encounter;
  advance(6);
  assert.ok(gap(actors[1].root.position,{x:-5.14,z:-7.22})<.01);
});
