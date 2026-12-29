import test from 'node:test';
import assert from 'node:assert/strict';
import {guides} from '../src/drawing-guides.js';
import {pointOn} from '../src/drawing-paths.js';
import {names} from '../src/world.js';
import {worksMeta} from '../src/catalog.js';

test('Every painting and individual graphite crop has its own construction plan',()=>{
  assert.equal(guides.length,names.length*2+worksMeta.length);
  assert.equal(new Set(guides.map(g=>g.tip)).size,guides.length);
  assert.equal(new Set(guides.map(g=>JSON.stringify(g.lines))).size,guides.length);
  const percent=v=>Number.isFinite(v)&&v>=0&&v<=100;
  for(const [index,guide] of guides.entries()){
    assert.ok(guide.lines.length>0);
    assert.ok(guide.tip.length>=25&&guide.tip.length<=100,index);
    for(const line of guide.lines){
      assert.ok(line.length>=4&&line.length%2===0&&line.every(percent),index);
    }
    for(const [x,y,w,h,angle] of guide.heads){
      assert.ok([x,y,w,h].every(percent)&&w>0&&h>0&&Number.isFinite(angle),index);
    }
    for(const eye of guide.eyes)assert.ok(eye.length===2&&eye.every(percent),index);
  }
});

test('Pencil and visible mark use the distance along a path, even through bends and repeated points',()=>{
  const stroke={points:[[5,5],[5,8],[5,8],[12,8]],lengths:[0,3,3,10],len:10};
  for(const [t,x,y] of [[0,5,5],[.15,5,6.5],[.3,5,8],[.5,7,8],[1,12,8]]){
    const point=pointOn(stroke,t);
    assert.deepEqual([point.x,point.y],[x,y]);
  }
});
