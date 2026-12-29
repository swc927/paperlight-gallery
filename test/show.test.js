import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {lightCue,lighting,shot,showClock,views} from '../src/show.js';

test('Auto light cues make a continuous 54 second cycle with bounded RGB weights',()=>{
  for(let i=0;i<=5400;i++){
    const t=i*.01,a=lightCue(t),b=lightCue(t+54);
    assert.ok(a.rose>=0&&a.blue>=0&&a.rose+a.blue<=1.000001);
    assert.ok(a.power>=.44-1e-6&&a.power<=1.000001);
    for(const name of ['rose','blue'])assert.ok(Math.abs(a[name]-b[name])<1e-9);
  }
  assert.equal(lighting.length,4);
  assert.equal(lightCue(0,2).blue,1);assert.equal(lightCue(0,3).rose,1);
});

test('Reduced motion starts still, accepts a palette change and resumes without fast-forwarding',()=>{
  const clock=showClock(true);
  const start={...clock.step(0)};
  assert.deepEqual(clock.step(1000),start);
  clock.lighting(3);assert.equal(clock.step(1).rose,1);
  assert.equal(clock.time,0);
  clock.move(true);clock.lighting(2);
  const first=clock.step(1000);
  assert.ok(first.rose>0&&first.blue>0);
  assert.ok(clock.time<=.1);
  for(let i=0;i<220;i++)clock.step(.016);
  assert.ok(clock.step(0).blue>.999);
  clock.move(false);
  const end={...clock.step(0)},t=clock.time;
  assert.deepEqual(clock.step(10),end);assert.equal(clock.time,t);
});

test('Camera tracks stay inside the room with clear sightlines to the stage sign and keys',()=>{
  for(const aspect of [390/844,3/4,1,16/10,16/9,844/390]){
    const cam=new PerspectiveCamera(50,aspect,.034,145);
    for(let k=0;k<views.length;k++)for(let i=0;i<=60;i++){
      const {eye,focus,fov}=shot(k,i/60,aspect);
      assert.ok(Math.abs(eye[0])<5.95&&eye[1]>1&&eye[1]<9&&eye[2]>-8.1&&eye[2]<9.7);
      assert.ok(fov>20&&fov<100);
      cam.fov=fov;cam.position.set(...eye);cam.lookAt(...focus);
      cam.updateProjectionMatrix();cam.updateMatrixWorld();
      const middle=new Vector3(...focus).project(cam);
      assert.ok(Math.hypot(middle.x,middle.y)<1e-5&&Math.abs(middle.z)<1);
      const targets=k===0?[[-3.56,9.32,-8.63],[3.56,9.32,-8.63],[0,.64,-9]]:
        k===1?[[-1.78,1.9,-11.18],[.53,1.9,-9.99]]:[];
      for(const pos of targets){
        const p=new Vector3(...pos).project(cam);
        assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<1.001,
          [views[k],aspect,i,p.x,p.y].join(' '));
      }
    }
  }
});
