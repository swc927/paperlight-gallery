import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Scene,Vector3} from 'three';
import {companions} from '../src/companions.js';
import {makeBear} from '../src/bear-rig.js';
import {socialRig} from '../src/collection-rig.js';
import {createSocialFX} from '../src/social-fx.js';
import {durations,tools} from '../src/social-actions.js';

function visitor(scene,tool,x,neck='STAR NECKLACE'){
  const [spec]=companions(['100001'],[{Skin:'MAGENTA',Head:'BROWN BEANIE',
    Clothes:'SPLICE ZEBRA PATTERN HOODIE',Bag:'GIG BAG',Glasses:'GOLD GLASSES',
    Accessories:tool,Necklace:neck}]);
  const actor=makeBear(spec);
  scene.add(actor.root);actor.root.position.set(x,0,.15);actor.root.rotation.y=-x;
  actor.update(.6);
  return actor;
}
const action=(source,target,kind,phase=.36,variant=0)=>({
  source:source.root,target:target?.root,kind,variant,duration:durations[kind],age:phase*durations[kind]
});
const shown=scene=>scene.children.filter(m=>m.isInstancedMesh&&m.visible&&m.count);
function state(actor){
  const state=[];
  actor.root.updateMatrixWorld(true);
  actor.root.traverse(o=>{
    if(o.isGroup)state.push(...o.matrixWorld.elements,o.visible);
  });
  state.push(socialRig(actor.root).u.jaw.value);
  return state;
}

test('All tools move the supplied rigs and leave the original joint poses intact',()=>{
  const scene=new Scene(),fx=createSocialFX(scene),other=visitor(scene,'CASH',1);
  other.root.userData.pose='sitCoffee';other.update(1);
  const target=state(other);
  for(const [tool,kind] of Object.entries(tools)){
    const actor=visitor(scene,tool,-1),before=state(actor);
    const shapes=new Set();
    for(const p of [.14,.27,.46,.63,.87]){
      fx.step([action(actor,other,kind,p)]);
      assert.notDeepEqual(state(actor),before,kind);
      assert.ok(state(actor).every(x=>x===true||x===false||Number.isFinite(x)),kind);
      for(const m of shown(scene)){
        shapes.add(m.name);
        assert.ok(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite),kind);
      }
      fx.reset();
      assert.deepEqual(state(actor),before,kind);
      assert.deepEqual(state(other),target,kind);
      assert.equal(shown(scene).length,0);
    }
    if(kind!=='skate')assert.ok(shapes.size,kind);
    actor.dispose();
  }
  fx.clear();other.dispose();
  assert.equal(scene.children.length,0);
});

test('Skating plants the actual held deck on its wheels below both shoes',()=>{
  const scene=new Scene(),fx=createSocialFX(scene),a=visitor(scene,'SKATEBOARD',-.8);
  const r=socialRig(a.root);
  fx.step([action(a,null,'skate')]);
  scene.updateMatrixWorld(true);
  const deck=new Box3().setFromObject(r.held,true);
  assert.ok(Math.abs(deck.min.y)<.002);
  for(const foot of r.shoes){
    const sole=new Box3().setFromObject(foot,true);
    assert.ok(Math.abs(sole.min.y-deck.max.y)<.011);
    assert.ok(deck.containsPoint(sole.getCenter(new Vector3()).setY(.12)));
  }
  let peak=0;
  for(let i=0;i<100;i++){
    a.root.position.z+=.091;
    fx.step([action(a,null,'skate',.36+i/660)]);
    scene.updateMatrixWorld(true);
    deck.setFromObject(r.held,true);
    assert.ok(deck.min.y>-.002);
    peak=Math.max(peak,deck.min.y);
  }
  assert.ok(peak>.21);
  fx.clear();a.dispose();
});

test('Bag variants, headphones, tea, and shared paint batch across all 12 participants',()=>{
  const scene=new Scene(),fx=createSocialFX(scene),a=visitor(scene,'PAINTBRUSH',-1,'HEADPHONE');
  const b=visitor(scene,'TEAPOT',1);
  for(const [i,kind] of ['star','heart','gem','coin'].entries()){
    fx.step([action(a,null,'bag',.59,i)]);
    assert.ok(shown(scene).some(m=>m.name==='Social · '+kind));
  }
  fx.step([action(a,null,'necklace')]);
  assert.ok(shown(scene).some(m=>m.name==='Social · note'));
  fx.step([action(b,a,'tea')]);
  assert.ok(shown(scene).some(m=>m.name==='Social · stream'&&m.count===12));
  const splashes=Array.from({length:12},(_,i)=>action(a,b,'paint',.52,i%4));
  fx.step(splashes);
  const [drops]=shown(scene);
  assert.equal(shown(scene).length,1);
  assert.equal(drops.count,12*21);
  fx.step(splashes);
  assert.equal(shown(scene)[0],drops);
  a.root.userData.swimming=true;
  fx.step(splashes);
  assert.equal(shown(scene).length,0);
  fx.clear();a.dispose();b.dispose();
  assert.equal(scene.children.length,0);
});
