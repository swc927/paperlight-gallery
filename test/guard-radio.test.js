import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Ray,Scene,Vector3} from 'three';
import {planSalons,salons} from '../src/arcade-plan.js';
import {obscuresEntrance} from '../src/gallery-guests.js';
import {makeDoorman} from '../src/doormen.js';
import {assignments,circuit,patrolRadio} from '../src/guard-patrol.js';
import {entranceRadio,exchange,guardRadios} from '../src/guard-radio.js';

test('two-way calls keep the mic up across a quiet handover and alternate who leads',()=>{
  for(let tick=0;tick<=3200;tick++){
    const t=tick/100,a=entranceRadio(t,0),b=entranceRadio(t,1);
    assert.equal(a.talk,b.listen);
    assert.equal(b.talk,a.listen);
    assert.equal(a.talk*a.listen,0);
    if(a.talk||b.talk)assert.equal(a.lift,1);
  }
  assert.equal(entranceRadio(1.7,0).talk,1);
  assert.equal(entranceRadio(17.7,1).talk,1);
  assert.deepEqual(exchange(1.35),{lift:1,talk:0,listen:0});
});

test('every patrol calls from a stop, including new salons, and Sakura partners answer each other',()=>{
  for(const count of [93,145,216]){
    const team=assignments(planSalons(count).salons);
    for(const unit of team){
      let spoke=false,heard=false;
      for(let tick=0;tick<1200;tick++){
        const t=tick/20,r=patrolRadio(unit,t);
        if(r.lift)assert.ok(circuit(unit,t).speed<1e-8);
        if(unit.id===1)assert.ok(Math.abs(r.talk-patrolRadio(team.at(-1),t).listen)<1e-8);
        spoke||=r.talk===1;
        heard||=r.listen===1;
      }
      assert.ok(spoke&&heard);
    }
  }
});

test('each handset has its own light, even on clones of the same uniform',()=>{
  for(const side of [-1,1]){
    const a=makeDoorman(side,1),b=makeDoorman(side,3);
    const color=g=>g.root.getObjectByName('Radio status').material.color;
    a.step(1,0,null,exchange(1));b.step(1,0,null,exchange(1,true));
    assert.ok(color(a).r>color(a).g&&color(b).g>color(b).r);
    assert.ok(a.root.getObjectByName('Speaking mouth').visible);
    assert.ok(!b.root.getObjectByName('Speaking mouth').visible);
  }
});

test('a local tap reaches only a visible, nearby handset and does not interrupt or duplicate a reply',()=>{
  const desk=guardRadios(),scene=new Scene(),{root}=makeDoorman(1);
  scene.add(root);
  root.position.set(salons[0].x,0,salons[0].z+6);scene.updateMatrixWorld();
  const p=new Vector3(0,.116,.09).applyMatrix4(root.getObjectByName('Guard radio').matrixWorld);
  const ray=new Ray(p.clone().add(new Vector3(0,0,2)),new Vector3(0,0,-1));
  const sample=(t,scheduled=exchange(0))=>desk.sample(root,0,t,scheduled);
  sample(0);
  assert.equal(desk.tap(ray,0,1),false);
  root.visible=false;
  assert.equal(desk.tap(ray,0),false);
  root.visible=true;
  assert.equal(desk.tap(ray,0),true);
  assert.equal(sample(1).talk,1);
  assert.equal(desk.sample(makeDoorman(-1).root,0,1,exchange(0)).listen,1);
  assert.equal(sample(1.9).listen,1);
  assert.equal(sample(3.1,exchange(1)).lift,0);
  sample(4);
  assert.equal(sample(6,exchange(1)).talk,1);
});

test('a first-person entrance view leaves both doormen visible without hiding the edges of the room',()=>{
  const door={x:salons[0].x,z:-.33};
  for(const z of [-6.72,-7.36]){
    const camera={x:door.x,z};
    for(const side of [-1,1]){
      const p={x:door.x+side*1.2,z:-4};
      assert.ok(obscuresEntrance(p,camera,door));
      assert.ok(!obscuresEntrance(p,camera,null));
      assert.ok(!obscuresEntrance({...p,z:z-1},camera,door));
      assert.ok(!obscuresEntrance({...p,x:door.x+side*4},camera,door));
    }
  }
});
