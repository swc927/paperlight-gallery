import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Scene,Vector3} from 'three';
import {companions} from '../src/companions.js';
import {makeBear} from '../src/bear-rig.js';
import {socialRig} from '../src/collection-rig.js';
import {pickShowOff,showDuration,showKinds} from '../src/show-off.js';
import {createSocialFX} from '../src/social-fx.js';
import {tools} from '../src/social-actions.js';

function visitor(scene,Accessories='BASKETBALL',Necklace='STAR NECKLACE'){
  const [spec]=companions(['1234'],[{Skin:'MAGENTA',Head:'BROWN BEANIE',
    Clothes:'SPLICE ZEBRA PATTERN HOODIE',Bag:'GIG BAG',Glasses:'GOLD GLASSES',
    Accessories,Necklace}]);
  const a=makeBear(spec);
  scene.add(a.root);a.update(.6);scene.updateMatrixWorld(true);
  return a;
}
function aim(node,x,y,z,behind=false){
  const point=node.localToWorld(new Vector3(x,y,z));
  const eye=point.clone().add(new Vector3(0,0,behind?-6:6));
  return new Raycaster(eye,point.sub(eye).normalize());
}
test('Taps on a moving wardrobe hit the closest visible part, including the far side of the bag',()=>{
  const scene=new Scene(),a=visitor(scene),r=socialRig(a.root);
  const rays={
    hat:aim(r.head,0,.34,0),glasses:aim(r.head,.26,.03,.37),bag:aim(r.bag,-.18,0,-.37,true),
    necklace:aim(r.chain,0,0,.26),prop:aim(r.held,0,0,0),shoes:aim(r.shoes[0],0,0,.05),coat:aim(r.body,.16,-.14,.19)
  };
  for(const kind of showKinds){
    const hit=pickShowOff(rays[kind],scene);
    assert.equal(hit?.kind,kind);assert.equal(hit.root,a.root);
    assert.ok(hit.distance>5&&hit.distance<7);
    assert.equal(pickShowOff(rays[kind],scene,null,3),null);
  }
  const own=visitor(scene);
  own.root.position.z=1.9;
  scene.updateMatrixWorld(true);
  assert.equal(pickShowOff(rays.hat,scene).root,own.root);
  assert.equal(pickShowOff(rays.hat,scene,own.root),null);
  own.root.visible=false;
  assert.equal(pickShowOff(rays.hat,scene).root,a.root);
  r.arms[1].visible=false;
  assert.notEqual(pickShowOff(rays.prop,scene)?.kind,'prop');
  a.dispose();own.dispose();
});

const action=(source,part,t)=>({source,kind:'show',part,duration:showDuration,age:showDuration*t,variant:2});
function snapshot(root){
  root.updateMatrixWorld(true);
  const state=[socialRig(root).u.jaw.value];
  root.traverse(o=>{if(o.isGroup)state.push(...o.matrixWorld.elements,o.visible)});
  return state;
}
test('Tap flourishes animate all handheld items and wardrobe regions then restore every joint',()=>{
  const scene=new Scene(),fx=createSocialFX(scene);
  function check(root,part){
    const before=snapshot(root),position=root.position.clone(),q=root.quaternion.clone();
    const seen=new Set();
    for(const t of [.18,.36,.64,.85]){
      fx.step([action(root,part,t)]);
      assert.notDeepEqual(snapshot(root),before);
      assert.ok(root.position.equals(position)&&root.quaternion.equals(q));
      for(const m of scene.children)if(m.isInstancedMesh&&m.visible&&m.count){
        assert.ok(m.instanceMatrix.array.subarray(0,16*m.count).every(Number.isFinite));
        seen.add(m.name);
      }
      fx.reset();assert.deepEqual(snapshot(root),before);
    }
    assert.ok(seen.size,part+' '+socialRig(root).type);
    return seen;
  }
  for(const tool of Object.keys(tools)){
    const a=visitor(scene,tool);
    check(a.root,'prop');a.dispose();
  }
  const a=visitor(scene,'TEAPOT','HEADPHONE');
  for(const part of showKinds)if(part!=='prop'){
    const seen=check(a.root,part);
    if(part==='necklace')assert.ok(seen.has('Social · note'));
  }
  a.root.userData.swimming=true;
  assert.ok(check(a.root,'coat').has('Social · drop'));
  fx.clear();a.dispose();assert.equal(scene.children.length,0);
});
