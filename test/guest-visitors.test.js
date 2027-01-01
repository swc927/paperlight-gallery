import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene,PerspectiveCamera} from 'three';
import {arrival} from '../src/salon-party.js';
import {companions} from '../src/companions.js';
import {createGuestVisitors,salonPose,salonReaders} from '../src/guest-visitors.js';

test('VVIP visitors use different approved bears, skipping the cast and connected players',()=>{
  const bears=Array.from({length:90},(_,i)=>({number:String(i+1),seed:1+67*i,traits:{Accessories:'CASH'}}));
  const reserved=[0,1,2,3,4,5,28,15,16];
  const readers=salonReaders(bears,reserved);
  assert.equal(new Set(readers.map(b=>b.number)).size,4);
  for(const b of readers)assert.ok(!reserved.includes(bears.indexOf(b)));
  assert.equal(salonReaders([bears[0],bears[0],bears[1]],[]).length,2);
  assert.deepEqual(salonReaders(bears.slice(0,6),reserved),[]);
  assert.deepEqual(salonReaders([]),[]);
});

test('All four salon visitors walk, pause at two frames and stay clear of one another and furniture',()=>{
  const stops=Array.from({length:4},()=>new Set());
  for(let frame=0;frame<60*30;frame++){
    const t=frame/60;
    const people=stops.map((_,i)=>salonPose(i,t));
    for(const [i,p] of people.entries()){
      const last=salonPose(i,t-1/60);
      const speed=60*Math.hypot(p.x-last.x,p.z-last.z);
      const delta=p.yaw-last.yaw;
      assert.ok(speed<1.1&&Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.06);
      assert.ok(Math.abs(p.x)>.9&&Math.hypot(p.x,p.z)<4.6);
      assert.ok(Math.hypot(Math.abs(p.x)-4.76,p.z+1.61)>1.1);
      assert.ok(Math.abs(p.x)<2.12||p.z<.1);
      for(let j=0;j<i;j++)assert.ok(Math.hypot(p.x-people[j].x,p.z-people[j].z)>1.8);
      if(p.attention===1&&speed===0)stops[i].add(p.x+','+p.z);
    }
  }
  for(const views of stops)assert.equal(views.size,2);
});

function salon(mode='watch',count=4,aspect=1.6,shared){
  const slots=[32,41,23,11].slice(0,count);
  const traits=['MICROPHONE','JOKER CARD','HAMBURGER','PLAYING CARDS'].map(Accessories=>({
    Skin:'MAGENTA',Head:'BROWN BEANIE',Clothes:'SPLICE ZEBRA PATTERN HOODIE',Bag:'GIG BAG',
    Glasses:'GOLD GLASSES',Accessories,Necklace:'MONEY NECKLACE'
  }));
  const bears=companions(slots.map(String),traits,slots);
  const scene=new Scene(),camera=new PerspectiveCamera(aspect<1?71:60,aspect,.045,35);
  camera.position.set(0,1.62,4.91);
  camera.rotation.x=.127;
  const visitors=createGuestVisitors({scene,camera,bears,mode,shared});
  const people=scene.children.filter(o=>o.userData.spectator);
  let t=0;
  function advance(seconds,index=-1,crew){
    for(let i=0;i<seconds*20;i++)visitors.step(t+=.05,.05,index,crew);
  }
  const effects=()=>scene.children.filter(m=>m.isInstancedMesh&&m.visible&&m.count).map(m=>m.name);
  return {people,scene,camera,advance,effects,dispose:visitors.dispose};
}

test('Idle salon pairs face each other, play with their own props and resume browsing',()=>{
  const {people,scene,advance,effects,dispose}=salon();
  const [left,right]=people;
  advance(3.5);
  assert.ok(effects().includes('Social · card'));
  assert.ok(Math.sin(left.rotation.y)>.99&&Math.sin(right.rotation.y)<-.99);
  const mark=people.map(p=>p.position.clone());
  advance(2);
  assert.equal(left.userData.pose,'cheer');
  assert.ok([left,right].every((p,i)=>p.position.equals(mark[i])));
  assert.ok(people.slice(2).some((p,i)=>!p.position.equals(mark[i+2])));
  advance(2);
  assert.deepEqual(effects(),[]);
  assert.equal(left.userData.pose,'');
  advance(10);
  assert.ok(!right.position.equals(mark[1]));
  const seen=new Set();
  for(let i=0;i<340;i++){
    advance(.25);
    for(const e of effects())seen.add(e);
    for(const [j,p] of people.entries())
      for(let k=0;k<j;k++)assert.ok(p.position.distanceTo(people[k].position)>1.8);
  }
  assert.ok(seen.has('Social · heart')&&seen.has('Social · note'));
  dispose();assert.equal(scene.children.length,0);
});

test('VVIP mobile camera movement and print close-ups interrupt prop play',()=>{
  const {scene,camera,advance,effects,dispose}=salon('lively',4,.46);
  advance(4);
  assert.ok(effects().includes('Social · card'));
  camera.rotation.y+=.1;
  advance(.05);assert.deepEqual(effects(),[]);
  for(let i=0;i<100;i++){
    camera.position.x+=.001;
    advance(.05);assert.deepEqual(effects(),[]);
  }
  for(let i=0;i<30;i++){
    advance(.25,0);assert.deepEqual(effects(),[]);
  }
  dispose();assert.equal(scene.children.length,0);
});

test('A lone visitor and quiet visitors leave the salon free of effects',()=>{
  for(const [mode,count] of [['lively',1],['quiet',4]]){
    const {scene,advance,dispose}=salon(mode,count);
    advance(20);
    assert.ok(!scene.children.some(m=>m.name.startsWith('Social · ')));
    dispose();assert.equal(scene.children.length,0);
  }
});

test('Salon games wait until bears return to view, allowing for a camera easing home',()=>{
  const {camera,scene,advance,effects,dispose}=salon();
  camera.rotation.x=1.06;
  advance(7);
  assert.ok(!scene.children.some(m=>m.name.startsWith('Social · ')));
  camera.rotation.x=.127;
  let played=false;
  for(let i=0;i<160;i++){
    camera.rotation.y=.05*Math.exp(-.32*i);
    advance(.05);
    if(effects().length)played=true;
  }
  assert.ok(played);
  dispose();assert.equal(scene.children.length,0);
});

test('Simultaneous VVIP arrivals use separate positions clear of the carts and couches',()=>{
  const rows=Array.from({length:12},(_,id)=>({id}));
  const entrants=rows.map(r=>arrival(rows,r.id));
  for(const [i,{x,z}] of entrants.entries()){
    for(const q of entrants.slice(0,i))assert.ok(Math.hypot(q.x-x,q.z-z)>1.09);
    assert.ok(Math.abs(Math.abs(x)-2.18)>.49||Math.abs(z-1.67)>.78);
    assert.ok(Math.abs(Math.abs(x)-3.25)>.82||Math.abs(z-2.11)>1.46);
    assert.ok(Math.abs(x)+z<5.08*Math.SQRT2&&z<5.08);
  }
});

test('Salon visitors pass a pair of stationary friends, then resume their gallery route',()=>{
  const {people,advance,dispose}=salon('quiet');
  const positions=[Object.freeze({x:-1.24,z:-1.65}),Object.freeze({x:1.24,z:-1.65})];
  const crew={positions};
  const previous=people.map(o=>o.position.clone()),passed=new Set(),home=new Set();
  for(let frame=0;frame<760;frame++){
    advance(.05,-1,crew);
    for(const [i,body] of people.entries()){
      const p=body.position;
      for(const q of positions)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>1.09);
      for(const other of people.slice(0,i))assert.ok(p.distanceTo(other.position)>1.09);
      assert.ok(p.distanceTo(previous[i])<.065,'A detour must not jump straight back to its route');
      previous[i].copy(p);
      if(i<2&&p.z< -3.65)passed.add(i);
      if(passed.has(i)&&p.z>0)home.add(i);
    }
  }
  assert.equal(home.size,2);
  dispose();
});

test('Shared VVIP visitors follow the same detours on both screens and late arrivals start on the current lap',()=>{
  const clock={time:23,layers(){}};
  const desktop=salon('quiet',4,1.6,clock),phone=salon('quiet',4,.46,clock);
  const a={x:-1.24,z:-1.65},b={x:1.24,z:-1.65};
  for(let frame=0;frame<400;frame++){
    clock.time=23+frame/20;
    desktop.advance(.05,-1,{positions:[a,b]});
    phone.advance(.05,-1,{positions:[b,a]});
    for(const [i,o] of desktop.people.entries()){
      const p=o.position;
      assert.ok(p.distanceTo(phone.people[i].position)<.001);
      for(const q of [a,b])assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>1.09);
      if(frame===0&&i<2)assert.ok(p.z< -2.6);
    }
  }
  desktop.dispose();phone.dispose();
});
