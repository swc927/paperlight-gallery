import test from 'node:test';
import assert from 'node:assert/strict';
import {Ray,Vector3} from 'three';
import {freeSeat,furnitureHit,isSeated} from '../src/lounge-life.js';
import {pose} from '../src/visit-state.js';
import {obscuresPlayer} from '../src/gallery-guests.js';
import {companions} from '../src/companions.js';
import {makeBear} from '../src/bear-rig.js';

const chair=x=>({eye:new Vector3(x,1.38,1),room:6,level:.43,yaw:.64,width:.45,depth:.41,height:.4});

test('Next seat stays in this salon and avoids the café patron and drinking friends',()=>{
  const a=chair(-1),b=chair(1),centre={...chair(0),reserved:true};
  const seats=[a,centre,b,{...chair(-.1),room:5}],p={x:-.2,z:4};
  const friends=[{x:-.96,z:.98,wing:7,pose:'sitTea'}];
  assert.equal(freeSeat(seats,6,p,friends,7),b);
  assert.equal(freeSeat(seats,6,p,friends,7,b),undefined);
  assert.equal(freeSeat(seats,6,p,friends,8,b),a);
  assert.equal(freeSeat(seats,6,p,[],7,a),b);
  assert.equal(freeSeat(seats,4,p,[],7),undefined);
  friends[0].privateSalon=true;
  assert.equal(freeSeat(seats,6,p,friends,7),a);
});

test('Cushion and counter taps respect depth, salon and nearest artwork',()=>{
  const seat=chair(1),counter={...chair(1),drink:'sitCoffee',level:1.26,eye:new Vector3(1,1.26,-1)};
  const room={seats:[seat],service:[counter]};
  const tap=y=>new Ray(new Vector3(1,y,4),new Vector3(0,0,-1));
  assert.equal(furnitureHit(tap(.51),room,6),seat);
  assert.equal(furnitureHit(tap(1.25),room,6),counter);
  assert.equal(furnitureHit(tap(.51),room,6,1.1),undefined);
  assert.equal(furnitureHit(tap(.51),room,5),undefined);
  assert.equal(furnitureHit(tap(1.98),room,6),undefined);
});

test('The room accepts known drink poses only. Each cup rises, lowers and clears on standing',()=>{
  const packet=key=>pose({wing:7,x:1,y:.23,z:-4,speed:0,yaw:0,pose:key}).pose;
  assert.equal(packet('sitUnknown'),'');
  const sample={Skin:'DARK GREEN',Head:'BROWN BEANIE',Glasses:'GOLD GLASSES',Clothes:'SPLICE ZEBRA PATTERN HOODIE',
    Bag:'GIG BAG',Necklace:'SKULL NECKLACE',Accessories:'MICROPHONE'};
  const actor=makeBear(companions(['100001'],[sample])[0]);
  let clock=0;
  function step(n){
    for(let i=0;i<n;i++)actor.update(clock+=1/60);
    actor.root.updateMatrixWorld(true);
  }
  for(const [drink,name] of [['sitTea','Tea bowl'],['sitCoffee','Coffee cup']]){
    actor.root.userData.pose=packet(drink);
    assert.ok(isSeated(actor.root.userData.pose));
    step(77);
    const cup=actor.root.getObjectByName(name);
    assert.ok(cup.visible);
    const sip=cup.getWorldPosition(new Vector3());
    step(85);
    assert.ok(sip.y-cup.getWorldPosition(new Vector3()).y>.16);
    actor.root.userData.pose='';
    step(22);
    assert.ok(!cup.visible);
  }
  actor.dispose();
});

test('Only a foreground visitor between a low camera and player blocks the view',()=>{
  const camera={x:3,y:1.85,z:6},player={x:3,z:2};
  assert.ok(obscuresPlayer({x:3.35,z:3},camera,player));
  assert.equal(obscuresPlayer({x:4.6,z:4},camera,player),false);
  assert.equal(obscuresPlayer({x:3,z:1.9},camera,player),false);
  assert.equal(obscuresPlayer({x:3,z:7},camera,player),false);
  assert.equal(obscuresPlayer({x:3,z:3},{...camera,y:4},player),false);
  assert.equal(obscuresPlayer({x:3,z:3},camera,null),false);
});
