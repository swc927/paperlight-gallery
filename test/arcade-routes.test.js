import test from 'node:test';
import assert from 'node:assert/strict';
import {salons,placements,arcadeConstrain,bayFor} from '../src/arcade-plan.js';
import {makeArcadeRoutes} from '../src/arcade-routes.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const around=(room,r,angle)=>({x:room.x+r*Math.sin(angle),y:0,z:room.z+r*Math.cos(angle)});
function setup(room=salons[0],player=0){
  const routes=makeArcadeRoutes(placements);
  assert.equal(routes.count,72);
  const actors=Array.from({length:routes.count+1},(_,i)=>({
    height:1.65+i%7*.016,speed:0,root:{position:around(room,4.25,0),rotation:{y:0}}
  }));
  routes.place(actors,player);
  return {routes,actors,user:actors[player].root.position,guests:actors.filter((_,i)=>i!==player)};
}

test('Eight readers per salon walk continuous loops, stopping to face all 90 real lightboxes',()=>{
  const {routes,actors,guests}=setup();
  const before=guests.map(g=>({...g.root.position})),seen=guests.map(()=>new Set());
  const looking=guests.map(()=>0),walking=salons.map(()=>0);
  const ticks=2400;
  for(let n=0;n<ticks;n++){
    routes.step(.05,actors,0);
    for(const [i,g] of guests.entries()){
      const {position:p,rotation}=g.root,{phase,tilt,frame,lookX,lookY}=g.visit;
      const room=salons[Math.floor(i/8)];
      assert.equal(bayFor(p),room.i);
      assert.equal(placements[frame].room,room.i);
      assert.ok(gap(p,room)>3.85&&gap(p,room)<8.51&&p.y===0);
      assert.ok(gap(p,before[i])<.1,'A reader jumped instead of walking');
      Object.assign(before[i],p);
      assert.ok(Number.isFinite(lookX)&&Number.isFinite(lookY));
      for(let j=i-i%8;j<i;j++)assert.ok(gap(p,guests[j].root.position)>1.3);
      if(phase==='walk')walking[room.i]++;
      if(phase!=='view')continue;
      seen[i].add(frame);looking[i]++;
      assert.equal(g.speed,0);
      const {point,normal}=placements[frame],d=gap(p,point);
      assert.ok((p.x-point.x)*normal.x+(p.z-point.z)*normal.z>1.6);
      const dot=(point.x-p.x)*Math.sin(rotation.y)+(point.z-p.z)*Math.cos(rotation.y);
      assert.ok(dot/d>.999);
      assert.ok(Math.abs(g.height-.3+d*Math.tan(tilt)-point.y)<1e-6);
    }
  }
  assert.ok(seen.every(stops=>stops.size===10));
  assert.deepEqual(new Set(seen.flatMap(s=>[...s])),new Set(placements.map(frame=>frame.i)));
  assert.ok(looking.every(t=>t>ticks*.3&&t<ticks*.72));
  assert.ok(walking.every(t=>t>ticks*2&&t<ticks*6));
});

test('Readers stay clear of the lounge, doorways, each other and moving human visitors',()=>{
  const room=salons[4],{routes,actors,user,guests}=setup(room);
  const friends=[around(room,7.45,.48),around(room,7.15,-1.7),around(salons[7],7.1,.85)];
  const fixed=structuredClone(friends);
  for(let n=0;n<1800;n++){
    const next=around(room,7.2+1.55*Math.cos(n*.029),n*.019);
    Object.assign(user,next);
    routes.step(.05,actors,0,friends);
    assert.deepEqual(user,next);
    for(const salon of [room,salons[7]]){
      for(let i=salon.i*8;i<salon.i*8+8;i++){
        const p=guests[i].root.position;
        assert.ok(gap(p,salon)>3.85&&gap(p,salon)<8.51);
        assert.ok(gap(p,arcadeConstrain({...p},.5))<1e-6);
        assert.ok(gap(user,p)>1);
        for(const f of friends)assert.ok(gap(p,f)>1);
        for(let j=salon.i*8;j<i;j++)assert.ok(gap(p,guests[j].root.position)>1.15);
      }
    }
  }
  assert.deepEqual(friends,fixed);
});

test('A pause holds every pose and a bear change hands off the same route without a jump',()=>{
  const {routes,actors}=setup(salons[3],2);
  for(let i=0;i<90;i++)routes.step(.05,actors,2);
  const before=structuredClone(actors);
  routes.step(0,actors,2);
  assert.deepEqual(actors,before);
  const next=actors.findIndex(a=>a.speed>.2);
  assert.ok(next>=0&&next!==2);
  [actors[2].root,actors[next].root]=[actors[next].root,actors[2].root];
  routes.place(actors,next);
  assert.equal(actors[next].visit,null);
  assert.equal(actors[2].visit.frame,before[next].visit.frame);
  for(const [i,g] of actors.entries())assert.deepEqual(g.root,before[i===2?next:i===next?2:i].root);
  routes.step(.05,actors,next);
  assert.ok(gap(actors[2].root.position,before[next].root.position)<.1);
  assert.deepEqual(actors[next].root,before[2].root);
});
