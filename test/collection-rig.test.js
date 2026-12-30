import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Scene,Vector3} from 'three';
import {companions,lookup} from '../src/companions.js';
import {makeBear} from '../src/bear-rig.js';

const sample={Skin:'DARK GREEN',Head:'BROWN BEANIE',Glasses:'GOLD GLASSES',
  Clothes:'SPLICE ZEBRA PATTERN HOODIE',Bag:'GIG BAG',Necklace:'SKULL NECKLACE',
  Accessories:'MICROPHONE'};
const entry=traits=>companions(['100001'],[traits])[0];

test('Complete wardrobe selects the portrait rig by trait values regardless of slot',()=>{
  const b=entry(sample),other=companions(['100002','100001'],[{},sample])[1];
  for(const key of ['fur','muzzle','nose','frame','lens','traits','coat','accent','style']){
    assert.deepEqual(b[key],other[key]);
  }
  assert.equal(b.fur,0x2c5330);
  assert.equal(b.muzzle,0xba9471);
  assert.equal(b.nose,0x4e3729);
  assert.equal(b.frame,0xd39900);
  assert.equal(b.lens,0x060606);
  assert.ok(lookup(b,'#100001 skull microphone zebra gold'));
  assert.ok(!lookup(b,'jump rope'));
  assert.equal(entry({...sample,Head:'<img>'}).traits,undefined);
  assert.equal(entry({...sample,Necklace:undefined}).traits,undefined);
  assert.equal(entry({...sample,Glasses:'unlisted'}).traits,undefined);
  assert.deepEqual(entry({...sample,image:'ignored',html:'ignored'}),b);
});

test('Articulated collector has two separate star inserts and a carried object that follows the hand',()=>{
  const actor=makeBear(entry(sample)),scene=new Scene();
  scene.add(actor.root);
  assert.ok(actor.root.userData.collection);
  const meshes=[],lenses=[];
  actor.root.traverse(m=>{
    if(!m.isMesh)return;
    meshes.push(m);
    if(m.geometry.attributes.finish?.getX(0)===3)lenses.push(m);
    for(const attr of Object.values(m.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  });
  assert.equal(lenses.length,2);
  assert.ok(lenses.every(m=>m.geometry.attributes.position.count===10));
  const rest=new Box3().setFromObject(actor.root);
  assert.ok(rest.min.y>-.002&&rest.max.y>1.6);
  const carried=meshes.find(m=>m.parent.position.x>.32);
  assert.ok(carried);
  const at=()=>carried.getWorldPosition(new Vector3());
  const initial=at();
  for(let i=0;i<48;i++)actor.update(i/60,1.1,i>20,false,true,{jaw:.47});
  assert.ok(at().distanceTo(initial)>.01);
  assert.ok(actor.headPoint().toArray().every(Number.isFinite));
  const disposed=new Set();
  for(const m of meshes)m.geometry.addEventListener('dispose',()=>disposed.add(m.geometry));
  actor.dispose();
  assert.equal(actor.root.parent,null);
  assert.equal(disposed.size,new Set(meshes.map(m=>m.geometry)).size);
});

test('Show off lifts the tool, then returns to the unmodified idle motion',()=>{
  const a=makeBear(entry(sample)),b=makeBear(entry(sample));
  const difference=()=>{
    const wrist=g=>g.root.getObjectByName('grip').getWorldPosition(new Vector3());
    return wrist(a).distanceTo(wrist(b));
  };
  a.flourish(0);
  for(let i=0;i<=120;i++){
    a.update(i/60);b.update(i/60);
    if(i===51)assert.ok(difference()>.05);
  }
  assert.ok(difference()<1e-6);
  a.dispose();b.dispose();
});
