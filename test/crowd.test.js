import {walkYaw,sampleYaw} from '../src/walk-direction.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bendStep,clearSpace,steer} from '../src/crowd.js';
import {swimStep} from '../src/pool-company.js';

const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

test('Head-on walkers pass on their own right and carry on at different frame rates',()=>{
  for(const fps of [20,30,60,120]){
    let left={x:-3,z:0},right={x:3,z:0};
    const dt=1/fps,stride=2.08*dt;
    for(let i=0;i<fps*4;i++){
      const a=steer({x:left.x+stride,z:left.z},left,[right],1.18,dt);
      const b=steer({x:right.x-stride,z:right.z},right,[left],1.18,dt);
      assert.ok(a.x>=left.x&&b.x<=right.x);
      assert.ok(gap(a,left)<=stride+1e-6&&gap(b,right)<=stride+1e-6);
      assert.ok(gap(a,b)>=1.179);
      left=a;right=b;
    }
    assert.ok(left.z>0&&right.z<0&&left.x>3&&right.x< -3);
  }
});

test('A reader does not avoid its own proposed or previous position',()=>{
  const p={x:1,z:1},before={x:.95,z:1};
  bendStep(p,before,[before,p],1.37,1/30);
  assert.deepEqual(p,{x:1,z:1});
});

test('A tight corner leaves space for two friends without moving their network samples',()=>{
  const wall=p=>{p.x=Math.max(0,p.x);p.z=Math.max(0,p.z)};
  const friends=[Object.freeze({x:0,z:.7}),Object.freeze({x:.88,z:0})];
  const next=clearSpace({x:.02,z:.01},friends,1.16,wall);
  assert.ok(next.x>=0&&next.z>=0);
  for(const q of friends)assert.ok(gap(next,q)>=1.159);
});

test('A full room can fan out even when all twelve samples start at the same spot',()=>{
  const bodies=[];
  for(let i=0;i<12;i++){
    const p=clearSpace({x:0,z:0},bodies,1.14);
    for(const q of bodies)assert.ok(gap(p,q)>=1.139);
    bodies.push(p);
  }
});

test('Swimmers and the float yield to two crossing players within the pool walls',()=>{
  const dt=1/30,swimmers=Array.from({length:4},()=>({x:0,z:0}));
  for(let frame=0;frame<60/dt;frame++){
    const t=frame*dt;
    const occupied=[{x:6*Math.cos(.31*t),z:-3},{x:0,z:-5+3*Math.sin(.44*t)}];
    for(let i=0;i<4;i++){
      const p=swimmers[i]=swimStep(swimmers[i],i,t,dt,occupied,!frame);
      assert.ok(Math.abs(p.x)<=7.87&&p.z>=-8.92&&p.z<=.94);
      for(const q of occupied)assert.ok(gap(p,q)>=(i===3?1.619:1.239));
      occupied.push(p);
    }
  }
});

test('Rooftop guests settle at an occupied stop and resume once it clears',()=>{
  for(const hz of [20,30,60,120]){
    const dt=1/hz,guest={x:.92,z:4},goal={x:1,z:4};
    let p={x:-2,z:4},previous;
    for(let i=0;i<hz*6;i++){
      const dx=goal.x-p.x,dz=goal.z-p.z;
      const step=Math.min(1,1.92*dt/(Math.hypot(dx,dz)||1));
      const wait=i<hz*4;
      const q=steer({x:p.x+step*dx,z:p.z+step*dz},p,wait?[guest]:[],1.16,dt,null,goal);
      if(wait)assert.ok(gap(guest,q)>1.159);
      if(wait&&i>=hz*2){
        previous??=p;
        assert.ok(gap(previous,q)<.001,'should wait without changing sides');
      }
      p=q;
    }
    assert.ok(gap(p,goal)<.001);
  }
});

test('Small position corrections leave a stopped bear looking at its target',()=>{
  for(const hz of [20,30,60,120]){
    const dt=1/hz;
    for(const side of [1,-1]){
      assert.equal(walkYaw(0,side*.12*dt,0,dt,0),0);
      assert.equal(sampleYaw(0,side*.01,0,dt,0,0,.04),0);
      assert.ok(Math.abs(sampleYaw(0,0,-2*dt,dt,0,2,.2))<=9*dt);
    }
    // A real reversal must complete. Never lock the bear into its old yaw.
    let yaw=0;
    for(let i=0;i<hz;i++)yaw=sampleYaw(yaw,0,-2*dt,dt,0,2,.2);
    assert.ok(Math.cos(yaw)<-.99);
  }
});
