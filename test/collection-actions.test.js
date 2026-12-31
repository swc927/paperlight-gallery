import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {companions} from '../src/companions.js';
import {makeBear} from '../src/bear-rig.js';
import {pointedFrame} from '../src/friend-actors.js';
import {placements} from '../src/arcade-plan.js';

function reader(){
  const traits={Skin:'MAGENTA',Head:'NONE',Clothes:'HOODIE',Glasses:'GOLD GLASSES',
    Accessories:'MICROPHONE',Bag:'NONE',Necklace:'NONE'};
  return makeBear(companions(['100001'],[traits])[0]);
}
const world=o=>o.getWorldPosition(new Vector3());
function alignment(finger,target){
  const tip=finger.localToWorld(new Vector3(0,-.065,0));
  const shoulder=world(finger.parent.parent);
  return tip.sub(shoulder).normalize().dot(new Vector3().copy(target).sub(shoulder).normalize());
}

test('A point follows world-space art even on a scaled reader, then returns to rest',()=>{
  const actor=reader(),reference=reader(),finger=actor.root.getObjectByName('pointer');
  const at={x:-11,y:2.25,z:-8},yaw=Math.atan2(-3,4);
  for(const a of [actor,reference]){
    a.root.scale.setScalar(.86);
    a.root.position.set(-8,0,-12);a.root.rotation.y=yaw;
  }
  assert.equal(actor.point(0,{x:-8,z:-17,y:2}),false);
  assert.equal(actor.point(0,at),true);
  for(let i=0;i<=150;i++){
    actor.update(i/60);reference.update(i/60);
    if(i===48)assert.ok(alignment(finger,at)>.99999);
  }
  assert.ok(world(finger).distanceTo(world(reference.root.getObjectByName('pointer')))<.00001);
  actor.dispose();reference.dispose();
});

test('Readers alternate pointing and playing, never pointing while walking or facing away',()=>{
  const actor=reader(),finger=actor.root.getObjectByName('pointer');
  const grip=actor.root.getObjectByName('grip'),target={x:0,y:2.25,z:4};
  const look={target,phase:'view'};
  let pointing=0,playing=0;
  for(let i=0;i<350;i++){
    actor.update(i/60,0,false,false,false,look);
    if(alignment(finger,target)>.99999)pointing++;
    if(grip.parent.rotation.z>.28)playing++;
  }
  assert.ok(pointing>=50&&playing>10);
  actor.root.rotation.y=Math.PI;
  for(let i=350;i<550;i++){
    actor.update(i/60,0,false,false,false,look);
    if(i>372)assert.equal(finger.scale.y,1);
  }
  actor.root.rotation.y=0;
  for(let i=550;i<730;i++){
    actor.update(i/60,1,false,false,false,{...look,phase:'walk'});
    assert.equal(finger.scale.y,1);
  }
  actor.dispose();
});

test('An idle player does a quieter trick and leaves the portrait pose still',()=>{
  const actor=reader(),reference=reader();
  const grip=a=>world(a.root.getObjectByName('grip'));
  let biggest=0;
  for(let i=0;i<440;i++){
    actor.update(i/60);
    reference.update(i/60,0,false,false,true);
    biggest=Math.max(biggest,grip(actor).distanceTo(grip(reference)));
    if(i<210||i>355)assert.ok(grip(actor).distanceTo(grip(reference))<1e-6);
  }
  assert.ok(biggest>.03);
  actor.dispose();reference.dispose();
});

test('A remote gesture picks out the same physical lightbox from the shared heading',()=>{
  for(const {point:p,normal:n} of placements){
    const guest={x:p.x+n.x*4.15,z:p.z+n.z*4.15,yaw:Math.atan2(-n.x,-n.z)};
    assert.equal(pointedFrame(guest,placements),p);
  }
  assert.deepEqual(pointedFrame({x:2,z:-8,yaw:0}),{x:2,y:2.25,z:-4});
});
