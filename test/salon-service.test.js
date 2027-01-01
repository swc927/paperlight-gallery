import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3,PerspectiveCamera} from 'three';
import {pose,visitState,snapshot} from '../src/visit-state.js';
import {serving,serveBear,serviceSeconds} from '../src/salon-service.js';
import {companions} from '../src/companions.js';
import {makeBear} from '../src/bear-rig.js';
import {socialRig} from '../src/collection-rig.js';
import {createGuestVisitors} from '../src/guest-visitors.js';

const slots=[32,41,23,11];
const traits=slots.map(()=>({Skin:'MAGENTA',Head:'BROWN BEANIE',Clothes:'SPLICE ZEBRA PATTERN HOODIE',
  Bag:'GIG BAG',Glasses:'GOLD GLASSES',Accessories:'GOLD INGOT',Necklace:'MONEY NECKLACE'}));
const bears=companions(slots.map(String),traits,slots);

test('Only an admitted salon member can publish a bounded serving time',()=>{
  const room=visitState(i=>i===1);
  const salon={x:1,z:1,speed:0,yaw:0,serve:serving('champagne',1.35)};
  const start={x:0,z:-1,wing:7,yaw:0,speed:0,privateSalon:true,salon};
  assert.equal(room.add('no',0,start),null);
  room.add('guest',1,start);
  assert.equal(snapshot(room.list())[0].salon.serve,136);
  salon.serve=serving('macaron',1.35);
  assert.ok(room.move('guest',start));
  assert.equal(snapshot(room.list())[0].salon.serve,-136);
  for(const serve of [0,421,-421,1.2,Infinity,'1',[],{}]){
    assert.equal(pose({...start,salon:{...salon,serve}}).salon.serve,undefined);
  }
  assert.equal(pose({...start,privateSalon:false}).salon,null);
  assert.equal(serving('macaron',serviceSeconds),0);
  assert.equal(serving('other',1),0);
});

test('Flute meets the muzzle, the drink level falls and two bites consume the macaron',()=>{
  const {root,update,dispose}=makeBear(bears[0]);
  const {chin,u,grip}=socialRig(root);
  const step=(kind,t)=>{
    serveBear(root,serving(kind,t));
    update((kind==='champagne'?10:16)+t);
  };
  const lip=()=>chin.localToWorld(new Vector3(0,-.058,.09));
  for(let frame=0;frame<=30;frame++)step('champagne',frame*.05);
  const flute=root.getObjectByName('Champagne flute');
  assert.ok(flute.visible&&u.jaw.value>.2);
  assert.ok(flute.localToWorld(new Vector3(0,.268,-.068)).distanceTo(lip())<.07);
  const level=flute.children[0].scale.y;
  step('champagne',2.3);
  assert.ok(flute.children[0].scale.y<level-.18);
  for(let frame=50;frame<=90;frame++)step('champagne',frame*.05);
  assert.equal(flute.visible,false);
  for(let frame=0;frame<=28;frame++)step('macaron',frame*.05);
  const cake=root.getObjectByName('Raspberry macaron');
  assert.ok(cake.visible&&cake.scale.x>.95&&u.jaw.value>.2);
  assert.ok(cake.localToWorld(new Vector3(0,0,-.115)).distanceTo(lip())<.07);
  step('macaron',2.1);assert.ok(cake.scale.x>.6&&cake.scale.x<.8);
  step('macaron',3.4);assert.equal(cake.scale.x,0);
  for(let frame=70;frame<=90;frame++)step('macaron',frame*.05);
  assert.ok(!cake.visible&&!flute.visible&&grip.visible);
  dispose();
});

test('Autonomous VVIP guests sip and eat at rest on the shared clock',()=>{
  const shared={time:0,layers(){}};
  const screen=aspect=>{
    const scene=new Scene(),camera=new PerspectiveCamera(65,aspect,.045,35);
    camera.position.set(0,1.6,4.9);
    const visitors=createGuestVisitors({scene,camera,bears,shared,mode:'lively'});
    const cast=scene.children.filter(o=>o.userData.spectator);
    return {visitors,cast};
  };
  const one=screen(1.6),two=screen(.46),seen=new Set();
  for(let i=0;i<42*12;i++){
    shared.time=i/12;
    for(const {visitors} of [one,two])visitors.step(shared.time,1/12,-1,{positions:[]});
    for(const [j,actor] of one.cast.entries()){
      assert.equal(actor.userData.serveAge,two.cast[j].userData.serveAge);
      if(actor.userData.serveAge>.75)seen.add(actor.userData.pose);
    }
  }
  assert.deepEqual(seen,new Set(['champagne','macaron']));
  one.visitors.dispose();two.visitors.dispose();
});
