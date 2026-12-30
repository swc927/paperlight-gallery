import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,SphereGeometry} from 'three';
import {collectionKit} from '../src/collection-kit.js';
import {collectionOutfit} from '../src/collection-outfit.js';

test('Suspended fittings move at rest and with footfalls without losing their attachment points',()=>{
  for(const Bag of ['OUTDOOR BACKPACK','GIG BAG','GOLD FONT TOTE','MEOW BAG','MULTIFUNCTION SHOULDER BAG','SPLICE MESH SHOULDER BAG']){
    const body=new Group(),arms=[new Group(),new Group()];
    body.add(...arms);
    const kit=collectionKit(null,(w,h,d)=>new SphereGeometry(1,8,6).scale(w,h,d));
    const traits={Clothes:'FABRIC SPLICING HOODIE',Necklace:'STAR NECKLACE',Bag};
    const animate=collectionOutfit({body,arms},{traits,seed:7},kit);
    kit.finish();
    const parts=['casework','pull','chain','charm','drawstrings'].map(n=>body.getObjectByName(n));
    const [bag,pull,chain,charm]=parts;
    assert.equal(pull.parent,bag);
    assert.equal(charm.parent,chain);
    function sample(t,pace,phase){
      animate(t,pace,phase,0);
      body.updateMatrixWorld();
      return parts.map(joint=>{
        const fixed=joint.pivot.clone().applyMatrix4(joint.parent.matrixWorld);
        const actual=joint.pivot.clone().applyMatrix4(joint.matrixWorld);
        assert.ok(actual.distanceTo(fixed)<1e-8,joint.name);
        assert.ok(joint.children.some(child=>child.isMesh));
        return joint.quaternion.clone();
      });
    }
    const rest=sample(0,0,0),breath=sample(.67,0,0);
    const left=sample(.67,1,.2),right=sample(.67,1,2.3);
    parts.forEach((joint,i)=>{
      assert.ok(rest[i].angleTo(breath[i])>.002,joint.name);
      assert.ok(left[i].angleTo(right[i])>.002,joint.name);
    });
    assert.deepEqual(sample(0,0,0),rest);
    body.traverse(child=>{
      if(child.isMesh){child.geometry.dispose();child.material.dispose()}
    });
  }
});
