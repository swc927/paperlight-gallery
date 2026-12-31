import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Texture} from 'three';
import {infinityWater} from '../src/roof-water.js';
import {precipitation,terraceMaterial} from '../src/roof-weather.js';

test('Wet deck shares one pool mirror and skyline even with the pool behind the camera',()=>{
  const scene=new Scene(),city=new Texture(),water=infinityWater(scene,city,false);
  const floor=terraceMaterial(new Texture(),water.uniforms);
  const pool=scene.getObjectByName('Infinity pool');
  assert.equal(floor.uniforms.town.value,city);
  assert.equal(floor.uniforms.tDiffuse.value,pool.getRenderTarget().texture);
  assert.equal(floor.uniforms.textureMatrix.value,pool.material.uniforms.textureMatrix.value);
  assert.ok(pool.renderOrder<0);
  for(const [rain,day] of [[true,false],[true,true],[false,true],[false,false]]){
    water.weather(rain,day);
    assert.equal(pool.frustumCulled,!rain);
    assert.equal(floor.uniforms.raining.value,Number(rain));
    assert.equal(floor.uniforms.daylight.value,Number(day));
    assert.equal(scene.children.filter(o=>o.isReflector).length,1);
  }
  floor.dispose();water.dispose();
});

test('Precipitation uses a fixed instance buffer and the same impact grid as wet surfaces',()=>{
  for(const mobile of [false,true]){
    const scene=new Scene(),water=infinityWater(scene,new Texture(),mobile);
    const sky=precipitation(scene,mobile,water.uniforms);
    const {geometry,material,userData,visible}=sky.field;
    const drops=geometry.attributes.drop;
    assert.equal(visible,false);
    assert.equal(userData.skipWater,true);
    assert.equal(material.uniforms.time,water.uniforms.time);
    assert.equal(material.uniforms.lattice,water.uniforms.lattice);
    for(const reduced of [false,true,false]){
      sky.step(reduced);
      assert.equal(geometry.attributes.drop,drops);
      assert.equal(geometry.instanceCount,water.uniforms.lattice.value**2);
      assert.equal(geometry.instanceCount,mobile||reduced?1600:4096);
      assert.ok(geometry.instanceCount<=drops.count);
    }
    geometry.dispose();material.dispose();water.dispose();
  }
});
