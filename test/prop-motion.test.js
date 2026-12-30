import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,SphereGeometry,Texture,Vector3} from 'three';
import {collectionKit} from '../src/collection-kit.js';
import {heldProp} from '../src/collection-props.js';
import {makeBear} from '../src/bear-rig.js';
import {companions} from '../src/companions.js';

const types=['BASKETBALL','BOOMBOX','CASH','GOLD INGOT','HAMBURGER','ICE CREAM',
  'JOKER CARD','MICROPHONE','MONEY GUN','NUNCHUCKS','PAINTBRUSH','PHANTACi BOTTLE',
  'PLAYING CARDS','SKATEBOARD','TEAPOT','WHIP','WINE'];

function sample(type){
  const grip=new Group(),image=new Texture();
  const kit=collectionKit(null,(w,h,d)=>new SphereGeometry(1,12,8).scale(w,h,d));
  const animate=heldProp(grip,{seed:19,traits:{Accessories:type},image},kit);
  kit.finish();
  const meshes=[];
  grip.traverse(m=>{if(m.isMesh)meshes.push(m)});
  const pose=(...args)=>{
    animate(...args);grip.updateMatrixWorld(true);
    return meshes.flatMap(m=>m.matrixWorld.toArray());
  };
  const dispose=()=>{
    image.dispose();
    for(const mat of new Set(meshes.map(m=>m.material)))mat.dispose();
    for(const m of meshes)m.geometry.dispose();
  };
  return {pose,meshes,dispose};
}

test('All carried items move independently of the wrist, without time drift or new geometry',()=>{
  for(const type of types){
    const {pose,meshes,dispose}=sample(type);
    const start=pose(0),walk=pose(.42,1,2,.7);
    assert.notDeepEqual(start,pose(.42),type);
    assert.notDeepEqual(walk,pose(.42),type);
    const buffers=meshes.map(m=>m.geometry.attributes.position);
    for(let i=0;i<120;i++){
      assert.ok(pose(i/30,1,i/6,1).every(Number.isFinite),type);
      assert.ok(meshes.every((m,j)=>m.geometry.attributes.position===buffers[j]),type);
    }
    assert.deepEqual(pose(0),start,type);
    dispose();
  }
});

test('Spinning ball keeps its centre above the fingertip',()=>{
  const {pose,meshes,dispose}=sample('BASKETBALL');
  const centre=new Vector3(.04,.48,.025);
  for(let i=0;i<48;i++){
    pose(i/24,.7,i/5);
    const point=centre.clone().applyMatrix4(meshes[0].matrixWorld);
    assert.ok(point.distanceTo(centre)<1e-6);
  }
  dispose();
});

test('Idle character update drives the held item inside the grip',()=>{
  const wardrobe={Skin:'MAGENTA',Head:'NONE',Clothes:'HOODIE',Glasses:'GOLD GLASSES',
    Accessories:'BASKETBALL',Bag:'NONE',Necklace:'NONE'};
  const actor=makeBear(companions(['100001'],[wardrobe])[0]);
  const grip=actor.root.getObjectByName('grip');
  const ball=grip.children.find(node=>node.isGroup);
  actor.update(0);
  const before=ball.quaternion.clone();
  actor.update(.32);
  assert.ok(before.angleTo(ball.quaternion)>.4);
  actor.dispose();
});
