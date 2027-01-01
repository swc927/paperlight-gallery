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
      assert.ok(gap(guard.position,focus)>1.15);
      for(const g of readers)assert.ok(gap(guard.position,g.root.position)>1.15);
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

test('the patrol sees the rendered card player approaching its post, including while the route proxy stays at a print',()=>{
  const camera={...eye,y:4};
  for(const dt of [.05,1/60]){
    const scene=new Scene(),team=createPatrols(scene,7);
    const position=new Vector3(),visitor={root:{position:{x:-28,z:-14}},
      rig:{root:{position,visible:true}},encounter:{x:-22,z:-6.45}};
    let previous,movedEarly=false;
    for(let i=0;i*dt<8;i++){
      const time=i*dt,u=Math.max(0,Math.min(1,(time-.6)/1.9));
      position.set(-24.58+2.58*u,0,-3.85-2.6*u);
      team.step(time,dt,camera,focus,[visitor],null,true);
      const g=visible(scene).find(o=>o.userData.patrol===1);
      assert.ok(g);
      const p=g.position;
      assert.ok(gap(p,position)>1.15&&gap(p,focus)>1.15);
      assert.ok(gap(p,salons[0])>=3.89&&gap(p,salons[0])<=8.33);
      if(time<1.65&&p.z> -5.7)movedEarly=true;
      if(previous){
        const step=p.clone().sub(previous);
        assert.ok(step.length()<=1.83*dt);
        if(step.length()>1e-5)assert.ok(step.normalize().dot(g.getWorldDirection(new Vector3()))>.92);
      }
      previous=p.clone();
    }
    assert.ok(movedEarly,'reacted before contact');
  }
});

test('clear the mobile approach and rendered multiplayer positions, ignoring the bridge above',()=>{
  const camera={...eye,y:4};
  const post=circuit(assignments(salons)[0],1);
  const upstairs={...post,y:4,wing:7};
  const scene=new Scene(),team=createPatrols(scene,7);
  team.step(1,.05,camera,upstairs,[],null,true,null,[upstairs]);
  assert.ok(gap(visible(scene)[0].position,post)<1e-6);
  const visitor={root:{position:{x:-20.44,z:-7.1}},rig:{root:{visible:true}}};
  const friend=new Vector3(),shared={time:0,roster:[{...focus,wing:7,y:0},upstairs]};
  for(let i=0;i<480;i++){
    const time=shared.time=i/60,u=Math.max(0,Math.min(1,(time-3.95)/2.17));
    friend.set(-15.66-3.74*u,0,-7.01+1.11*u);
    team.step(time,1/60,camera,focus,[visitor],shared,true,null,[focus,friend]);
    const guard=visible(scene).find(o=>o.userData.patrol===1);
    assert.ok(guard);
    for(const p of [visitor.root.position,friend,focus])assert.ok(gap(guard.position,p)>1.15);
  }
});

test('two players approaching the outer wall see the same guard on the inner path',()=>{
  const camera={...eye,y:4},a=new Vector3(),b=new Vector3();
  const peers=[[a,b],[b,a]].map(ground=>{
    const scene=new Scene(),team=createPatrols(scene,7);
    return time=>{
      const roster=ground.map(p=>({...p,wing:7}));
      team.step(time,1/60,camera,ground[0],[],{time,roster},true,null,ground);
      return visible(scene).find(g=>g.userData.patrol===1).position;
    };
  });
  let prev;
  for(let i=0;i<270;i++){
    const t=i/60,u=Math.max(0,Math.min(1,(t-.3)/1.3));
    a.set(-20.74-1.02*u,0,-5.35+2.58*u);
    b.set(-22.14-.9*u,0,-5.8+2.68*u);
    const [host,guest]=peers.map(step=>step(t));
    assert.ok(gap(host,guest)<.01);
    assert.ok(gap(host,a)>1.15&&gap(host,b)>1.15);
    assert.ok(host.z<Math.min(a.z,b.z));
    if(prev)assert.ok(gap(prev,host)<1.83/60);
    prev=host.clone();
  }
});

test('a sprint through the patrol path leaves room to sidestep in either direction',()=>{
  for(const direction of [-1,1]){
    const camera={...eye,y:4},me=new Vector3(-24,0,-3),friend=new Vector3();
    const scene=new Scene(),team=createPatrols(scene,7);
    let previous;
    for(let i=0;i<210;i++){
      const time=i/60;
      friend.set(-22,0,-5.97+direction*3.6*(time-1.9));
      team.step(time,1/60,camera,me,[],null,true,null,[friend]);
      const guard=visible(scene).find(g=>g.userData.patrol===1);
      assert.ok(gap(guard.position,friend)>1.15);
      if(previous){
        const delta=guard.position.clone().sub(previous);
        assert.ok(delta.length()<.035);
        if(delta.length()>.0007)assert.ok(delta.normalize().dot(guard.getWorldDirection(new Vector3()))>.9);
      }
      previous=guard.position.clone();
    }
  }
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

test('first room clock correction does not jump a nearby guard into a different lane',()=>{
  const scene=new Scene(),team=createPatrols(scene,7),camera={...eye,y:4};
  const me=new Vector3(-20.74,0,-5.35),friend=new Vector3(-22.14,0,-5.80);
  const roster=[me,friend].map(p=>({...p,wing:7}));
  const step=time=>{
    team.step(1.71,1/60,camera,me,[],{time,roster},true,null,[me,friend]);
    return visible(scene).find(g=>g.userData.patrol===1).position.clone();
  };
  team.step(1.69,1/60,camera,me,[],null,true);
  const first=step(null);
  const next=step(.15);
  assert.ok(gap(first,next)<1.83/60);
  assert.ok(gap(next,me)>1.15&&gap(next,friend)>1.15);
});

test('a guard commits to a passing shoulder and finishes its sidestep before looking around',()=>{
  const camera={...eye,y:4};
  // The first spot made the lane alternate every frame. At the second
  // the last few centimetres of a sidestep repeatedly restarted the scan.
  for(const [x,z] of [[-16.75,-7],[-21.5,-6]])for(const hz of [20,60]){
    const scene=new Scene(),team=createPatrols(scene,7),me=new Vector3(x,0,z);
    const reversals=[];
    let lastYaw,lastTurn=0;
    for(let i=0;i<hz*13;i++){
      team.step(i/hz,1/hz,camera,me,[],null,true);
      const guard=visible(scene).find(o=>o.userData.patrol===1);
      assert.ok(guard);
      assert.ok(gap(guard.position,me)>1.15);
      const yaw=guard.rotation.y,turn=lastYaw==null?0:yaw-lastYaw;
      if(turn*lastTurn<-.3/hz**2){
        reversals.push(i);
        if(reversals.length>3)assert.ok(i-reversals.at(-4)>hz/2,'guard kept switching sides');
      }
      lastYaw=yaw;lastTurn=turn;
    }
  }
});

test('a pair in the aisle cannot trap a patrol against the sofa or force it to jump',()=>{
  const camera={...eye,y:4},unit=assignments(salons)[0];
  for(const hz of [20,60]){
    const scene=new Scene(),team=createPatrols(scene,7);
    const me=new Vector3(-21.5,0,-6),friend=new Vector3(-20.21,0,-6);
    const ground=[me,friend],roster=ground.map(p=>({...p,wing:7}));
    let previous;
    for(let i=0;i<=hz*21;i++){
      const time=i/hz;
      team.step(time,1/hz,camera,me,[],{time,roster},true,null,ground);
      const guard=visible(scene).find(o=>o.userData.patrol===1);
      assert.ok(guard);
      const p=guard.position;
      for(const q of ground)assert.ok(gap(p,q)>1.15);
      assert.ok(gap(p,unit.room)>=3.89&&gap(p,unit.room)<=8.33);
      if(previous)assert.ok(gap(previous,p)<1.83/hz,'jumped out of the crowd');
      previous=p.clone();
    }
    assert.ok(gap(previous,circuit(unit,21))<.03,'still stuck behind the pair');
  }
});

test('the second Sakura guard waits as a reader crosses behind a departing visitor',()=>{
  const camera={...eye,y:4},clamp=t=>Math.min(1,Math.max(0,t));
  for(const hz of [20,60]){
    const scene=new Scene(),team=createPatrols(scene,7);
    const readers=[0,1].map(()=>({root:{position:new Vector3()},rig:{root:{visible:true}}}));
    let previous,backward=0;
    for(let i=0;i<=hz*13;i++){
      const time=39+i/hz;
      readers[0].root.position.set(-19.78+2.02*clamp((time-44.5)/1.1),0,-6.49);
      readers[1].root.position.set(-19.48,0,-4.47-1.98*clamp((time-44.49)/1.045));
      team.step(time,1/hz,camera,focus,readers,null,true);
      const guard=visible(scene).find(o=>o.userData.patrol===10);
      if(!i)continue;
      assert.ok(guard);
      for(const reader of readers)assert.ok(gap(guard.position,reader.root.position)>1.15);
      if(previous){
        const step=guard.position.clone().sub(previous),d=step.length();
        backward=d>.0007&&step.dot(guard.getWorldDirection(new Vector3()))<-.25*d?backward+d:0;
        assert.ok(backward<.25,'walked into an approaching reader and slid backwards');
      }
      previous=guard.position.clone();
    }
    assert.ok(previous.x> -18,'continued the patrol');
  }
});
