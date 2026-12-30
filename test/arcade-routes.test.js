import test from 'node:test';
import assert from 'node:assert/strict';
import {makeArcadeRoutes} from '../src/arcade-routes.js';

const frames=Array.from({length:90},(_,i)=>({
  i,point:{x:i<45?-6.62:6.62,y:2.25,z:-1.8-3.6*(i%45)}
}));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function setup(z=-2){
  const routes=makeArcadeRoutes(frames);
  assert.equal(routes.count,16);
  const actors=Array.from({length:17},(_,i)=>({
    height:1.65+i*.006,speed:0,root:{position:{x:0,y:0,z},rotation:{y:0}}
  }));
  routes.place(actors,0);
  return {routes,actors,user:actors[0].root.position,guests:actors.slice(1)};
}

test('Sixteen silent readers cover all 90 real frames without visible jumps in either direction',()=>{
  const {routes,actors,user,guests}=setup();
  const seen=new Set(),watch=guests.map(()=>0),before=guests.map(g=>({...g.root.position}));
  let jumps=0,walking=0;
  // One return trip at the normal walking speed of 2.08 m/s.
  const ticks=Math.round(320/(2.08*.05));
  for(let n=0;n<ticks;n++){
    user.z=-1-Math.min(n,ticks-n)*2.08*.05;
    routes.step(.05,actors,0);
    let nearby=0;
    for(const [i,g] of guests.entries()){
      const {position:p,rotation}=g.root,{phase,tilt,frame}=g.visit;
      assert.ok(Math.abs(p.x)>2.7&&Math.abs(p.x)<5.3&&p.z<-.75&&p.z> -161.25&&p.y===0);
      if(gap(p,user)<15)nearby++;
      if(gap(p,before[i])>.1){
        assert.ok(gap(before[i],user)>36&&gap(p,user)>36,'Both ends must be behind fog');
        jumps++;
      }
      Object.assign(before[i],p);
      if(phase==='walk')walking++;
      if(phase!=='view')continue;
      seen.add(frame);watch[i]++;
      const aim=frames[frame].point,d=gap(p,aim);
      const dot=(aim.x-p.x)*Math.sin(rotation.y)+(aim.z-p.z)*Math.cos(rotation.y);
      assert.ok(dot/d>.999);
      assert.ok(Math.abs(g.height-.3+d*Math.tan(tilt)-aim.y)<1e-6);
    }
    assert.ok(nearby>=2);
  }
  assert.equal(jumps,28);
  assert.deepEqual(seen,new Set(frames.keys()));
  assert.ok(watch.every(t=>t>ticks*.4&&t<ticks*.75));
  assert.ok(walking>ticks*4);
});

test('Readers yield to runners, friends and other readers without moving a player',()=>{
  const {routes,actors,user,guests}=setup(-81);
  const friends=[{x:-4.34,z:-81},{x:4.2,z:-91.8}];
  const fixed=structuredClone(friends);
  for(let n=0;n<2000;n++){
    const x=6.1*Math.sin(n*.022),z=-81+15*Math.cos(n*.008);
    Object.assign(user,{x,z});
    routes.step(.05,actors,0,friends);
    assert.deepEqual(user,{x,y:0,z});
    for(let i=0;i<guests.length;i++){
      const p=guests[i].root.position;
      assert.ok(Math.abs(p.x)<=5.98&&gap(user,p)>1);
      for(const f of friends)assert.ok(gap(p,f)>1);
      for(let j=0;j<i;j++)assert.ok(gap(p,guests[j].root.position)>1.15);
    }
  }
  assert.deepEqual(friends,fixed);
});

test('A pause holds every pose and a mid-walk bear change hands off the route',()=>{
  const {routes,actors}=setup(-134);
  for(let i=0;i<90;i++)routes.step(.05,actors,0);
  const before=structuredClone(actors);
  routes.step(0,actors,0);
  assert.deepEqual(actors,before);
  const next=actors.findIndex(a=>a.speed>.2);
  assert.ok(next>0);
  [actors[0].root,actors[next].root]=[actors[next].root,actors[0].root];
  routes.place(actors,next);
  assert.equal(actors[next].visit,null);
  assert.equal(actors[0].visit.frame,before[next].visit.frame);
  for(const [i,g] of actors.entries())assert.deepEqual(g.root,before[i===0?next:i===next?0:i].root);
  routes.step(.05,actors,next);
  assert.ok(gap(actors[0].root.position,before[next].root.position)<.1);
  assert.deepEqual(actors[next].root,before[0].root);
});
