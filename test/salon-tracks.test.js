import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import {companions} from '../src/companions.js';
import {salonConstrain,salonTracks} from '../src/salon-tracks.js';
import {createGuestVisitors} from '../src/guest-visitors.js';
import {sharedStage,readStage} from '../src/shared-stage.js';

const slots=[32,41,23,11,3,6,8];
const traits=['MICROPHONE','JOKER CARD','HAMBURGER','PLAYING CARDS','CASH','CASH','GOLD INGOT']
  .map(Accessories=>({Skin:'MAGENTA',Head:'BROWN BEANIE',Clothes:'SPLICE ZEBRA PATTERN HOODIE',
    Bag:'GIG BAG',Glasses:'GOLD GLASSES',Accessories,Necklace:'MONEY NECKLACE'}));
const bears=companions(slots.map(String),traits,slots);
const rows=[-1,1].map((side,i)=>({id:'guest'+i,privateSalon:true,bear:4+i,salon:{x:side*1.24,z:-1.65}}));

test('VVIP packets reserve bear choices on every floor and only dodge visitors inside',()=>{
  const far={id:'host',bear:1,privateSalon:false,salon:{x:-1.09,z:.24}};
  const roster=[far,...rows],tracks=salonTracks(bears,roster);
  tracks.step(2,.05,roster);
  const packet=tracks.packet();
  assert.deepEqual(packet.map(q=>q[0]),[0,2,3,6]);
  assert.deepEqual(packet[0].slice(1,3),[-109,24]);
  assert.deepEqual(salonTracks([],roster).packet(),[]);
  const gallery=bears.concat(Array.from({length:83},(_,id)=>({number:String(200+id),traits:{}})));
  const stage=sharedStage(gallery,{time:22});
  stage.advance(roster,.05);
  const left=stage.packet(rows[0]),right=stage.packet(rows[1]);
  assert.deepEqual(left,right);
  assert.ok(readStage(left,gallery,-3));
  assert.deepEqual(left.people.map(q=>q[0]),packet.map(q=>q[0]));
  assert.ok(left.people[0][2]<-250,'A new visitor joins the active lap');
});

test('Headless salon readers clear two stationary players and return along both aisles',()=>{
  for(const hz of [10,20,60]){
    const tracks=salonTracks(bears,rows);
    const passed=new Set(),returned=new Set();
    for(let tick=0;tick<hz*42;tick++){
      tracks.step(tick/hz,1/hz,rows);
      const packet=tracks.packet();
      for(const [index,row] of packet.entries()){
        const [id,x,z,yaw,speed,flag,stride]=row;
        assert.ok(row.length===10&&stride>=0);
        assert.equal(id,index);
        assert.ok(row.every(Number.isSafeInteger));
        assert.ok(Math.abs(yaw)<=315&&speed>=0&&speed<=300&&flag===0);
        const p={x:x/100,z:z/100};
        for(const {salon:q} of rows)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=1.09);
        for(const [,u,v] of packet.slice(0,index))assert.ok(Math.hypot(x-u,z-v)>108);
        salonConstrain(p);
        assert.ok(Math.hypot(x/100-p.x,z/100-p.z)<.01);
        if(index<2&&z<-365)passed.add(id);
        if(passed.has(id)&&z>0)returned.add(id);
      }
    }
    assert.equal(returned.size,2);
  }
});

test('Two VVIP cameras share positions and prop cues through late joins, turns and close-ups',()=>{
  const host=salonTracks(bears,rows);
  const poses=new Map();
  const shared={roster:rows,time:null,actor:id=>poses.get(id),layers(){}};
  function sample(time){
    shared.time=time;
    host.step(time,.05,rows);
    for(const [id,x,z,yaw,speed,flag,stride] of host.packet())
      poses.set(id,{x:x/100,z:z/100,yaw:yaw/100,speed:speed/100,flag,stride:stride/100});
  }
  function screen(aspect,mode='lively'){
    const scene=new Scene(),camera=new PerspectiveCamera(60,aspect,.045,35);
    camera.position.set(0,1.6,4.9);
    const visitors=createGuestVisitors({scene,camera,bears,shared,mode,exclude:[4,5],
      constrain(){assert.fail('Clients must not steer authoritative readers')}});
    const people=scene.children.filter(o=>o.userData.spectator);
    const step=(index=-1)=>{
      if(aspect<1)camera.rotation.y+=.35;
      return visitors.step(12,aspect<1?.05:1/60,index,{positions:[{x:-1.09,z:.24}]});
    };
    return {visitors,people,step};
  }
  const desk=screen(1.5),mobile=screen(.46),quiet=screen(.46,'quiet');
  assert.deepEqual(desk.step(),[]);
  assert.ok(desk.people.every(o=>!o.visible));
  assert.equal(desk.visitors.positions.length,0);
  for(const time of [2,4.5,6.5,16,43.7,45.8]){
    sample(time);
    const a=desk.step(),b=mobile.step();
    assert.equal(a.length,b.length);
    assert.deepEqual(quiet.step(),[]);
    for(const [i,o] of desk.people.entries()){
      const q=poses.get(i);
      assert.equal(o.position.x,q.x);assert.equal(o.position.z,q.z);
      assert.equal(o.rotation.y,q.yaw);
      assert.ok(o.position.equals(mobile.people[i].position));
      assert.equal(o.userData.pose,mobile.people[i].userData.pose);
      assert.equal(o.userData.roomStride,q.stride);
      assert.equal(o.userData.roomStride,mobile.people[i].userData.roomStride);
    }
    if(time===6.5||time===16){assert.equal(a.length,0);continue}
    const lead=time<42?0:1;
    assert.equal(a[0].source,desk.people[lead]);assert.equal(b[0].target,mobile.people[1-lead]);
    assert.equal(a[0].kind,lead?'cards':'mic');
    assert.equal(a[0].kind,b[0].kind);assert.equal(a[0].age,b[0].age);
    assert.deepEqual(mobile.step(0),[]);
    assert.equal(mobile.step()[0].age,a[0].age);
  }
  const before=desk.people[0].position.clone();
  poses.clear();shared.time=null;
  assert.deepEqual(desk.step(),[]);
  assert.ok(desk.people[0].position.equals(before));
  for(const screen of [desk,mobile,quiet])screen.visitors.dispose();
});
