import test from 'node:test';
import assert from 'node:assert/strict';
import {planWall,salonConstrain} from '../src/print-plan.js';
import {makeVisitorRoutes} from '../src/visitor-route.js';

// Match the twelve frames in salon.js without constructing a WebGL scene.
const frames=Array.from({length:12},(_,i)=>{
  const sign=i<6?-1:1;
  return {i,point:{x:sign*6.7,y:2.06,z:7.5-i%6*3},normal:{x:-sign,z:0}};
});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function start(count=90,player=0){
  const actors=Array.from({length:6},(_,i)=>({
    height:count===90?1.65:1.67+i*.035,speed:0,
    root:{position:{x:1.26,y:0,z:5.86},rotation:{y:0}}
  }));
  const routes=makeVisitorRoutes(frames,count);
  routes.place(actors,player);
  return {actors,routes};
}

test('Visitors spend most of each route facing actual artwork and walk one at a time',()=>{
  const inspect=frames.map(({point,normal})=>({x:point.x+normal.x*3.45,z:point.z}));
  for(const count of [48,90]){
    const {actors,routes}=start(count);
    const player=structuredClone(actors[0]),guests=actors.slice(1);
    const {slots}=planWall(count),seen=guests.map(()=>new Set());
    const watching=guests.map(()=>0),framesElapsed=150*20;
    for(let n=0;n<framesElapsed;n++){
      const before=guests.map(({root})=>({...root.position,yaw:root.rotation.y}));
      routes.step(.05,actors,0);
      assert.ok(guests.filter(a=>a.speed>0).length<=1);
      for(const [i,a] of guests.entries()){
        const {position:p,rotation}=a.root,{phase,frame,tilt}=a.visit;
        assert.ok(Math.abs(p.x)>3.9&&p.y===0);
        assert.deepEqual(salonConstrain({...p},.5),p);
        assert.ok(inspect.every(q=>distance(p,q)>1.1));
        for(let j=0;j<i;j++)assert.ok(distance(p,guests[j].root.position)>2.8);
        assert.ok(Math.abs(rotation.y-before[i].yaw)<=.251);
        assert.ok(a.speed<1.45);
        close(a.speed,distance(p,before[i])*20);
        if(phase!=='view')continue;
        watching[i]++;seen[i].add(frame);
        assert.equal(a.speed,0);
        if(frame==='wall'){
          const d=(9.78-p.z)/Math.cos(rotation.y);
          const x=p.x+d*Math.sin(rotation.y),y=a.height-.3+d*Math.tan(tilt);
          assert.ok(slots.some(s=>Math.hypot(s.x-x,s.y-y)<1e-7));
        }else{
          const {point,normal}=frames[frame],d=distance(point,p);
          assert.ok((p.x-point.x)*normal.x>1.7);
          close(Math.sin(rotation.y),(point.x-p.x)/d);
          close(Math.cos(rotation.y),(point.z-p.z)/d);
          close(a.height-.3+d*Math.tan(tilt),point.y);
        }
      }
    }
    assert.ok(watching.every(n=>n/framesElapsed>.7&&n/framesElapsed<.9));
    assert.ok(seen.every(s=>s.size>=2));
    assert.deepEqual(new Set(seen.flatMap(s=>[...s])),new Set([...frames.keys(),'wall']));
    assert.deepEqual(actors[0],player);
  }
});

test('Wall clock and facing agree across different frame rates and freeze with dt=0',()=>{
  const fast=start(90,4),slow=start(90,4);
  for(let n=0;n<1200;n++){
    slow.routes.step(.05,slow.actors,4);
    for(let j=0;j<3;j++)fast.routes.step(1/60,fast.actors,4);
    for(let i=0;i<6;i++){
      const a=fast.actors[i].root,b=slow.actors[i].root;
      close(distance(a.position,b.position),0);
      close(a.rotation.y,b.rotation.y);
    }
  }
  const poses=slow.actors.map(a=>structuredClone(a.root));
  slow.routes.step(0,slow.actors,4);
  assert.deepEqual(slow.actors.map(a=>a.root),poses);
});

test('Changing the player mid-stride hands off the existing route without displacing anyone',()=>{
  const {actors,routes}=start(),control=start();
  for(let i=0;i<40;i++){
    routes.step(.05,actors,0);
    control.routes.step(.05,control.actors,0);
  }
  const next=actors.findIndex(a=>a.speed>0);
  assert.ok(next>0);
  [actors[0].root,actors[next].root]=[actors[next].root,actors[0].root];
  routes.place(actors,next);
  assert.equal(actors[next].visit,null);
  for(let i=0;i<120;i++){
    routes.step(.05,actors,next);
    control.routes.step(.05,control.actors,0);
    for(let j=0;j<6;j++){
      const ref=control.actors[j===next?0:j===0?next:j];
      assert.deepEqual(actors[j].root,ref.root);
      assert.deepEqual(actors[j].visit,ref.visit);
    }
  }
});

test('A player standing in the path is passed safely and the next print is reached',()=>{
  const {actors,routes}=start(),visitor=actors[5];
  const player=actors[0].root.position;
  Object.assign(player,{x:4.82,z:2.35});
  for(let n=0;n<180;n++){
    const prev={...visitor.root.position};
    routes.step(.05,actors,0);
    assert.ok(distance(player,visitor.root.position)>=.999);
    assert.ok(distance(prev,visitor.root.position)<.092);
  }
  assert.equal(visitor.visit.frame,7);
  assert.equal(visitor.visit.phase,'view');
  assert.equal(visitor.speed,0);
  assert.deepEqual(player,{x:4.82,y:0,z:2.35});
});

test('A visitor sidesteps a direct approach from the aisle, then returns to the same print',()=>{
  const {actors,routes}=start(),guest=actors[1];
  const p=actors[0].root.position,origin={...guest.root.position};
  p.z=origin.z;
  for(let n=0;n<360;n++){
    p.x=-1.2-Math.min(5,n*3.9/60,(359-n)*3.9/60);
    const prev={...guest.root.position};
    routes.step(1/60,actors,0);
    assert.ok(distance(p,guest.root.position)>=.999);
    assert.ok(distance(prev,guest.root.position)<.08);
    assert.ok(Math.abs(guest.root.position.x)>4);
  }
  assert.deepEqual(guest.root.position,origin);
  assert.equal(guest.visit.frame,4);
  assert.equal(guest.speed,0);
});

test('A full house walks staggered routes, studies the entire exhibition and leaves a clear aisle',()=>{
  const routes=makeVisitorRoutes(frames,90,true);
  const actors=Array.from({length:routes.count+1},()=>({
    height:1.7,speed:0,root:{position:{x:1.26,y:0,z:5.86},rotation:{y:0}}
  }));
  assert.equal(routes.count,16);
  routes.place(actors,0);
  const readers=actors.slice(1),stops=new Set(),eyes=readers.map(()=>0);
  let moving=0;
  for(let i=0;i<1800;i++){
    routes.step(.05,actors,0);
    moving=Math.max(moving,readers.filter(a=>a.speed>.1).length);
    readers.forEach(({visit,root},k)=>{
      const p=root.position;
      assert.ok(Math.abs(p.x)>1.89);
      assert.ok(Math.hypot(p.x,p.z-9.57)>2.2);
      for(let j=0;j<k;j++)assert.ok(distance(p,readers[j].root.position)>1.5);
      if(visit.phase!=='view')return;
      eyes[k]++;stops.add(visit.frame);
      if(visit.frame==='wall')return;
      const target=frames[visit.frame].point;
      const facing=Math.sin(root.rotation.y)*(target.x-p.x)+Math.cos(root.rotation.y)*(target.z-p.z);
      assert.ok(facing/distance(target,p)>.97);
    });
  }
  assert.ok(moving>=4);
  assert.ok(eyes.every(n=>n>1100&&n<1710));
  assert.deepEqual(stops,new Set([...frames.keys(),'wall']));
  const before=actors.map(a=>structuredClone(a.root));
  [actors[0].root,actors[4].root]=[actors[4].root,actors[0].root];
  routes.place(actors,4);
  assert.equal(actors[4].visit,null);
  assert.deepEqual(actors.slice(6).map(a=>a.root),before.slice(6));
});

test('Readers sidestep a player moving between rows and respect another player at a print',()=>{
  const routes=makeVisitorRoutes(frames,90,true);
  const actors=Array.from({length:17},()=>({
    height:1.7,speed:0,root:{position:{x:1.26,y:0,z:5.86},rotation:{y:0}}
  }));
  routes.place(actors,0);
  const p=actors[0].root.position,friend={x:-4.85,z:-5.12};
  for(let n=0;n<2100;n++){
    p.x=5.8*Math.sin(n*.022);p.z=8*Math.cos(n*.0175);
    routes.step(.05,actors,0,[friend]);
    for(let i=1;i<actors.length;i++){
      const a=actors[i].root.position;
      assert.ok(distance(a,p)>.98);
      assert.ok(distance(a,friend)>.98);
      assert.deepEqual(salonConstrain({...a},.5),a);
      for(let j=1;j<i;j++)assert.ok(distance(a,actors[j].root.position)>1.15);
    }
  }
  assert.deepEqual(friend,{x:-4.85,z:-5.12});
});
