import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {showClock,balconySeat,views,shot} from '../src/show.js';
import {concertSet} from '../src/concert-set.js';
import {makePiano} from '../src/recital-piano.js';
import {companions} from '../src/companions.js';
import {makeBear} from '../src/bear-rig.js';
import {makeDoorman} from '../src/doormen.js';
import {setBearLight} from '../src/collection-kit.js';

const sample={Skin:'DARK GREEN',Head:'BROWN BEANIE',Glasses:'GOLD GLASSES',
  Clothes:'SPLICE ZEBRA PATTERN HOODIE',Bag:'GIG BAG',Necklace:'SKULL NECKLACE',
  Accessories:'MICROPHONE'};
const spec=companions(['100001'],[sample])[0];

test('Concert reveal, silent keyboard movement, audience cue and freeze all use the recital clock',()=>{
  const scene=new Scene(),clock=showClock(true),piano=makePiano();
  scene.add(piano);
  const kit={box(){},lamp(){},post(){},gem(){},add(){}};
  const perform=concertSet(scene,kit),step=()=>{const cue=clock.step(.1);perform(clock.time,cue)};
  const curtain=scene.getObjectByName('Velvet traveller');
  const grid=scene.getObjectByName('Northern lights • LED wall');
  const ranks=['Ivory keys','Ebony keys'].map(name=>piano.getObjectByName(name));
  const keys=()=>ranks.flatMap(o=>Array.from(o.instanceMatrix.array));
  assert.deepEqual(ranks.map(mesh=>mesh.count),[52,36]);
  step();const resting=keys();
  assert.ok(!clock.live&&!curtain.visible&&!grid.visible);
  clock.concert(true);
  step();assert.ok(curtain.visible);
  for(let i=0;i<37;i++)step();
  assert.ok(!curtain.visible&&grid.visible);
  assert.ok(scene.userData.concert.cheer>.99);
  assert.notDeepEqual(keys(),resting);
  const pressed=keys(),elapsed=clock.time;
  clock.move(false);step();step();
  assert.equal(clock.time,elapsed);
  assert.deepEqual(keys(),pressed);
  clock.concert(false);step();assert.deepEqual(keys(),resting);
  assert.equal(scene.userData.concert.cheer,0);
  assert.ok(!curtain.visible&&!grid.visible);
  clock.concert(true);step();
  assert.ok(curtain.visible&&clock.moving);
});

test('Both opera boxes face the stage, with seat eyes above the safety rails',()=>{
  for(const side of [-1,1]){
    const {eye,position,yaw,pitch}=balconySeat(side);
    assert.ok(eye.y>5.65&&eye.y>position.y+.5);
    const toward=new Vector3(-Math.sin(yaw),-Math.tan(pitch),-Math.cos(yaw)).normalize();
    assert.ok(toward.dot(new Vector3(0,3.6,-10.4).sub(eye).normalize())>.99);
  }
  const frame=shot(views.indexOf('Box seat'),0,1.4);
  assert.ok(new Vector3(...frame.eye).distanceTo(balconySeat().eye)<.01);
});

test('Companions aim their camera at the selected art and release all borrowed props',()=>{
  const actor=makeBear(spec),scene=new Scene();
  scene.add(actor.root);
  const target=new Vector3(.28,2.53,4),acting={phase:'view',target};
  let t=0;
  function pose(name){
    actor.root.userData.pose=name;
    for(let i=0;i<36;i++)actor.update(t+=1/60,0,false,false,false,acting);
    actor.root.updateMatrixWorld(true);
    actor.root.traverse(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)));
  }
  pose('camera');
  const camera=actor.root.getObjectByName('Gallery camera');
  const targetDirection=target.clone().sub(camera.getWorldPosition(new Vector3())).normalize();
  assert.ok(targetDirection.dot(camera.getWorldDirection(new Vector3()))>.99);
  pose('sitCoffee');
  const cup=actor.root.getObjectByName('Coffee cup');
  assert.ok(cup.visible&&!camera.visible);
  for(const p of ['wave','highfive','glasses','cheer','sit'])pose(p);
  assert.ok(!cup.visible&&!camera.visible);
  actor.dispose();
});

test('A snapshot flashes once at the camera, then a saved photo can fire it again',()=>{
  const actor=makeBear(spec),scene=new Scene(),root=actor.root;
  scene.add(root);
  root.userData.pose='camera';
  const flash=()=>root.getObjectByName('Gallery camera flash');
  actor.update(0);actor.update(.5);
  assert.ok(!flash()?.visible);
  actor.update(.74);
  const light=flash(),peak=light.scale.x;
  assert.equal(light.parent.name,'Gallery camera');
  assert.ok(light.visible&&peak>.5&&light.material.depthTest&&!light.material.depthWrite);
  actor.update(.91);
  assert.ok(light.visible&&light.scale.x<peak);
  actor.update(1.1);assert.ok(!light.visible);
  actor.update(5.64);assert.ok(!light.visible);
  root.userData.shutter();actor.update(5.65);assert.ok(light.visible);
  root.userData.shutter();actor.update(5.95);assert.ok(!light.visible);
  root.userData.pose='wave';actor.update(6.12);
  assert.ok(!light.visible);
  actor.dispose();
});

test('Art viewers use the same shutter at low frame rates and respect reduced motion',()=>{
  const original=globalThis.matchMedia;
  try{
    for(const matches of [false,true]){
      globalThis.matchMedia=()=>({matches});
      const actor=makeBear({...spec,seed:4}),scene=new Scene();
      scene.add(actor.root);
      const view={phase:'view',target:new Vector3(.28,2.53,4)};
      actor.update(0);
      let flashes=0;
      for(let i=1;i<=38;i++){
        actor.update(i/12,0,false,false,false,view);
        if(actor.root.getObjectByName('Gallery camera flash')?.visible)flashes++;
      }
      assert.ok(matches?flashes===0:flashes>=2&&flashes<=4);
      actor.dispose();
    }
  }finally{
    if(original)globalThis.matchMedia=original;
    else delete globalThis.matchMedia;
  }
});

test('Star lenses and the ushers share one light clock across all five environments',()=>{
  const actor=makeBear(spec),guard=makeDoorman(1),stars=[];
  let shades;
  actor.root.traverse(node=>{
    if(node.geometry?.attributes.finish?.getX(0)===3)stars.push(node.material);
  });
  guard.root.traverse(node=>{
    if(node.material?.uniforms?.bearSweep&&!node.geometry.attributes.finish)shades=node.material;
  });
  assert.equal(stars.length,2);
  const {bearKey,bearSweep}=shades.uniforms;
  for(const lens of stars){
    assert.equal(lens.uniforms.bearKey,bearKey);
    assert.equal(lens.uniforms.bearSweep,bearSweep);
  }
  setBearLight();
  const neutral=bearKey.value.clone(),initial=bearSweep.value.clone();
  for(const mode of [0,1,2,3,4]){
    setBearLight(mode,1);
    assert.equal(bearKey.value.w,mode);
    assert.ok(bearKey.value.toArray().every(Number.isFinite));
    assert.ok(initial.distanceTo(bearSweep.value)>.01);
    const frozen=bearSweep.value.clone();
    setBearLight(mode,1);
    assert.deepEqual(bearSweep.value,frozen);
  }
  setBearLight(-1,NaN);
  assert.deepEqual(bearKey.value,neutral);
  assert.deepEqual(bearSweep.value,initial);
  actor.dispose();
});
