import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {waterDepth,waterActor,dryActor,splash,poolTarget} from '../src/swimming.js';
import {poolRoster,lane} from '../src/pool-company.js';

test('Deck bounds and shelf match the full 18 by 12 metre surface',()=>{
  for(const [x,z] of [[9,0],[-9,-4],[0,2],[0,-10],[0,5]])assert.equal(waterDepth({x,z}),0);
  assert.equal(waterDepth({x:0,z:-4}),1);
  const middle=waterDepth({x:8.575,z:0});
  assert(Math.abs(middle-.5)<.001);
  assert.equal(waterDepth(poolTarget(new Vector3(0,0,5.1),false)),1);
  for(let i=-9;i<=9;i+=.1){
    const exit=poolTarget(new Vector3(i,0,-4),true);
    assert(waterDepth(exit)>0);
    assert.equal(waterDepth(exit.next),0);
    for(const lamp of [-8.36,-4.16,4.16,8.36])assert(Math.abs(exit.next.x-lamp)>.64);
  }
});
test('One entry splash, buoyancy, splash cooldown and dry exit across frame rates',()=>{
  for(const fps of [24,30,60,120]){
    const root=new Group();
    root.userData.bearNumber='258';
    let hits=0;
    for(let j=0;j<=fps*3;j++){
      root.position.z=3-j/fps*1.6;
      const s=waterActor(root,1.6,j/fps,1/fps);
      if(s)hits+=s.impact;
    }
    assert.equal(hits,1);assert(root.position.y<-.72&&root.position.y>-.93);
    assert(splash(root,4));assert.equal(waterActor(root,0,4,1/fps).impact,1);
    assert(!splash(root,4.4));assert.equal(waterActor(root,0,4.4,1/fps).impact,0);
    root.position.x=9.1;waterActor(root,1,5,1/fps);
    assert.equal(root.position.y,0);assert(!root.userData.swimming);assert(!splash(root,6));
    root.position.x=0;waterActor(root,0,7,1/fps);dryActor(root);
    assert(!root.userData.swim);assert.equal(root.position.y,0);
  }
});
test('All pool routes stay inside the water and deck guests have distinct identities',()=>{
  for(let i=0;i<4;i++)for(let t=0;t<120;t+=.13){
    const p=lane(i,t);assert.equal(waterDepth(p),1);
    assert(Number.isFinite(p.yaw));assert(p.speed>0&&p.speed<3);
  }
  for(let n=0;n<93;n++){
    const members=Array.from({length:6},(_,i)=>(n+i)%93);
    const ids=poolRoster(93,members);
    assert.equal(new Set([...members,...ids]).size,13);
    assert.deepEqual(ids,poolRoster(93,members.reverse()));
  }
});
