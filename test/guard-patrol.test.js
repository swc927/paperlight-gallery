import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {bayEntry,bayFor,salons,planSalons} from '../src/arcade-plan.js';
import {makeArcadeRoutes} from '../src/arcade-routes.js';
import {assignments,circuit,createPatrols,passingLane} from '../src/guard-patrol.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const eye={x:-21.17,y:1,z:-1.64};
const focus=bayEntry(0);
const visible=scene=>scene.children.filter(o=>o.visible);

test('one patrol per salon plus a second in Sakura Court as the gallery grows',()=>{
  for(const size of [72,93,109,180,216]){
    const {salons}=planSalons(size),team=assignments(salons);
    assert.equal(team.length,salons.length+1);
    assert.equal(new Set(team.map(g=>g.id)).size,team.length);
    for(const room of salons)assert.equal(team.filter(g=>g.room===room).length,room.i?1:2);
  }
});

test('routes stop and turn, then resume without crossing lounges, walls or one another',()=>{
  const team=assignments(salons);
  for(const unit of team){
    let moving=0,watching=0,prev=circuit(unit,0);
    for(let i=1;i<=1300;i++){
      const p=circuit(unit,i*.05);
      assert.equal(bayFor(p),unit.room.i);
      assert.ok(gap(p,unit.room)>4.9&&gap(p,unit.room)<6.2);
      assert.ok(gap(p,prev)<.08&&Math.abs(p.yaw-prev.yaw)<.12);
      if(p.speed>.8)moving++;
      if(!p.speed&&Math.abs(p.yaw-prev.yaw)>.015)watching++;
      if(unit===team[0])assert.ok(gap(p,circuit(team.at(-1),i*.05))>8);
      prev=p;
    }
    assert.ok(moving>500&&watching>100);
  }
  const p=circuit(team[1],1);
  assert.equal(passingLane(p,[],[]),0);
  assert.ok(Math.abs(passingLane(p,[p],[]))>1.2);
  assert.ok(passingLane(p,[p],[{x:p.x+p.dx,z:p.z+p.dz}])<0);
});

test('full arrival loop with moving readers, mobile limit, map travel and photo mode',()=>{
  const scene=new Scene(),team=createPatrols(scene,7);
  const tour=makeArcadeRoutes();
  const readers=Array.from({length:tour.count},()=>({
    root:{position:new Vector3(),rotation:{}},rig:{root:{visible:true}},height:1.74
  }));
  const cast=[{root:{position:focus}},...readers];
  tour.place(cast,0);
  assert.equal(scene.children.length,0);
  for(let i=0;i<63*20;i++){
    tour.step(.05,cast,0,[],-1);
    team.step(i*.05,.05,eye,focus,readers,null,true);
    const guards=visible(scene);
    assert.equal(guards.length,i===0?1:2);
    for(const guard of guards){
      assert.ok(gap(guard.position,focus)>1.08);
      for(const g of readers)assert.ok(gap(guard.position,g.root.position)>.91);
      assert.ok(!guard.userData.collection&&!guard.userData.spectator);
    }
  }
  const built=new Set();
  for(const room of salons){
    const p=bayEntry(room.i);
    for(let i=0;i<3;i++)team.step(64+i*.05,.05,{...p,z:p.z+3},p,[],null,true);
    assert.ok(visible(scene).length<=2);
    for(const guard of visible(scene))if(bayFor(guard.position)===room.i)built.add(guard.userData.patrol);
  }
  assert.equal(built.size,10);
  team.hide();
  assert.equal(visible(scene).length,0);
});

test('a guard yielding to a friend pivots first and walks forward on both legs of the detour',()=>{
  const post=circuit(assignments(salons)[0],1);
  const me={...focus,y:0,wing:7},friend={x:post.x+.6,z:post.z-.2,y:0,wing:7};
  for(const dt of [.05,1/60]){
    const scene=new Scene(),patrol=createPatrols(scene,7);
    const travel=new Vector3(),forward=new Vector3();
    let previous,yaw,out=false,back=false,pivot=false;
    for(let i=0;i*dt<5;i++){
      const time=.8+i*dt,roster=time>1&&time<2.1?[me,friend]:[me];
      patrol.step(time,dt,eye,focus,[],{time,roster},true);
      const guard=visible(scene).find(g=>g.userData.patrol===1);
      assert.ok(guard);
      const left=guard.getObjectByName('Guard left boot'),right=guard.getObjectByName('Guard right boot');
      if(previous){
        travel.subVectors(guard.position,previous);
        const turn=Math.abs(guard.rotation.y-yaw);
        assert.ok(turn<=4*dt,'no instant about-face');
        assert.ok(travel.length()<=1.83*dt,'bounded catch-up speed');
        if(travel.length()>1e-6){
          out||=travel.z>.5*dt;
          back||=travel.z<-.5*dt;
          travel.normalize();
          assert.ok(guard.getWorldDirection(forward).dot(travel)>.93,'boots lead the walk');
          assert.ok(guard.getObjectByName('Guard coat').getWorldDirection(forward).dot(travel)>.74,'coat faces forward');
          assert.ok(guard.getObjectByName('Guard head').getWorldDirection(forward).dot(travel)>0,'glance stays in front');
        }else if(turn>2*dt&&Math.max(left.position.y,right.position.y)>.17){
          pivot=true;
          assert.equal(Math.abs(left.position.z),0);
          assert.equal(Math.abs(right.position.z),0);
        }
      }
      previous=guard.position.clone();yaw=guard.rotation.y;
    }
    assert.ok(out&&back&&pivot,'stepped out, turned in place and walked back');
  }
});

test('late joiners use the room clock and ignore friends in another wing or VVIP',()=>{
  function sample(local,others){
    const scene=new Scene(),patrol=createPatrols(scene,7);
    const shared={roster:[{...focus,wing:7,y:0},...others]};
    for(let i=0;i<5;i++){
      shared.time=5+.05*i;
      patrol.step(local+.05*i,.05,eye,focus,[],shared,true);
    }
    return visible(scene).map(g=>[g.userData.patrol,g.position.x,g.position.z,g.rotation.y,
      g.getObjectByName('Guard head').rotation.y]);
  }
  const nearby={...circuit(assignments(salons)[0],5),y:0,wing:7};
  const solo=sample(0,[]);
  assert.equal(solo.length,2);
  assert.deepEqual(sample(50,[{...nearby,wing:4},{...nearby,privateSalon:true}]),solo);
  assert.notDeepEqual(sample(50,[nearby]),solo);
});
