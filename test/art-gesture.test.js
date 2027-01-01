import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {makeBear} from '../src/bear-rig.js';
import {companions} from '../src/companions.js';
import {socialRig} from '../src/collection-rig.js';
import {createSocialFX} from '../src/social-fx.js';
import {durations,propPose} from '../src/social-actions.js';
import {readerServing,salonPose} from '../src/salon-tracks.js';

const spec=companions(['1'],[{Skin:'MAGENTA',Head:'NONE',Clothes:'HOODIE',Glasses:'GOLD GLASSES',
  Accessories:'TEAPOT',Bag:'NONE',Necklace:'NONE'}])[0];
const art=new Vector3(0,2.28,4);
const action={kind:'appraise',seq:3,frame:42,target:-1,variant:0};

test('A gesture carries a local print index and one of four choices, never a peer target',()=>{
  assert.deepEqual(propPose({...action,position:art}),action);
  assert.equal(propPose({...action,frame:215}).frame,215);
  for(const invalid of [{target:1},{frame:-1},{frame:216},{frame:'1'},{variant:4},{frame:1.1}]){
    assert.equal(propPose({...action,...invalid}),null);
  }
});

test('Four distinct poses keep feet planted, protect the grip and release every joint',()=>{
  const scene=new Scene(),actor=makeBear(spec),fx=createSocialFX(scene),root=actor.root;
  scene.add(root);
  const {body,head,pointer,arms,shoes,grip,u}=socialRig(root);
  const world=node=>node.getWorldPosition(new Vector3());
  const state=()=>[...shoes.flatMap(n=>world(n).toArray()),...grip.quaternion.toArray()];
  root.scale.setScalar(.86);
  actor.update(1);
  const feet=state(),base=world(pointer);
  function play(variant,age){
    fx.step([{source:root,art,kind:'appraise',variant,age,duration:durations.appraise}]);
    assert.deepEqual(state(),feet);
  }
  play(0,1.19);
  assert.ok(body.rotation.x>.12&&u.smile.value>.95&&u.blink.value>.82);
  play(1,1.05);
  assert.ok(body.position.z>.11&&head.rotation.z<-.23);
  play(1,2.68);assert.ok(head.rotation.z>.23);
  play(2,3.39);
  const line=scene.getObjectByName('Social · stream');
  assert.equal(line.count,5);
  play(3,2.7);
  assert.equal(line.count,0);
  const tip=pointer.localToWorld(new Vector3(0,-.065,0)),shoulder=world(arms[0]);
  assert.ok(tip.sub(shoulder).normalize().dot(art.clone().sub(shoulder).normalize())>.999);
  fx.reset();
  assert.ok(world(pointer).distanceTo(base)<1e-6);
  fx.clear();actor.dispose();
});

test('Readers animate on room time, independent of when the rig came into view',()=>{
  const early=makeBear(spec),late=makeBear(spec);
  const a=socialRig(early.root),b=socialRig(late.root);
  const read={phase:'view',target:art,frame:0};
  // Seed 1, frame 0. The first beat is close study, the next traces a star.
  for(let i=0;i<=90;i++)early.update(i/60,0,false,false,false,read);
  assert.ok(a.body.position.z>.1);
  late.update(1.5,0,false,false,false,read);
  assert.ok(a.arms[0].quaternion.angleTo(b.arms[0].quaternion)<1e-6);
  for(const actor of [early,late])actor.update(8,0,false,false,false,read);
  assert.equal(a.pointer.scale.y,1.76);
  assert.ok(a.arms[0].quaternion.angleTo(b.arms[0].quaternion)<1e-6);
  late.update(8.1,0,false,false,false,{...read,quiet:true});
  assert.equal(b.pointer.scale.y,1);
  early.update(8.1,1,false,false,false,{...read,phase:'walk'});
  assert.equal(a.pointer.scale.y,1);
  early.dispose();late.dispose();
});

test('Every VVIP route makes time for all four reactions and both refreshments, separately',()=>{
  for(let i=0;i<4;i++){
    const gestures=new Set(),refreshments=new Set();
    for(let j=0;j<1200;j++){
      const t=j/10,pose=salonPose(i,t),snack=readerServing(i,t);
      if(snack)refreshments.add(Math.sign(snack));
      if(pose.artAge>=0&&pose.artAge<durations.appraise){
        assert.equal(snack,0);
        assert.equal(pose.attention,1);
        gestures.add(pose.artStyle);
      }
    }
    assert.equal(gestures.size,4);assert.equal(refreshments.size,2);
  }
});
