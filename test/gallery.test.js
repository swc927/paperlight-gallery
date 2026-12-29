import test from 'node:test';
import assert from 'node:assert/strict';
import {constrain,planes,boom,pots,stations,socialPlan,names,byPortrait} from '../src/world.js';
import {chats,reactions,scenes} from '../src/script.js';
test('Every pair gets two ambient conversations, all perspectives and all answers',()=>{
  for(let i=0;i<6;i++) {
    for(let j=i+1;j<6;j++){
      const lines=chats.filter(([a,b])=>a===i&&b===j);
      assert.equal(lines.length,2);
      for(const row of lines) assert.ok(row.length===6&&row.slice(2).every(t=>t.length>0&&t.length<=48));
    }
    assert.ok(scenes[i].open.includes('{name}'));
    assert.equal(scenes[i].choices.length,3);
    assert.ok(scenes[i].choices.every(c=>c.reply&&c.end&&c.label));
    assert.equal(new Set(reactions[i]).size,6);
  }
});
test('All players can hear all ten other duets',()=>{
  names.forEach((_,player)=>{
    const pairs=new Set();
    for(let r=0;r<10;r++){
      const seats=socialPlan(player,r);
      assert.ok(!seats.includes(player));
      for(const j of [0,2])pairs.add(seats.slice(j,j+2).sort().join());
    }
    assert.equal(pairs.size,10);
  });
});
test('Collision, stations and full camera orbits',()=>{
  for(const [x,z] of stations.concat(byPortrait)) assert.deepEqual(constrain({x,z}),{x,z});
  for(let x=-7;x<=7;x+=.35) for(let z=-8;z<=8;z+=.35){
    const p=constrain({x,z});
    for (const [a,b,c] of planes) assert.ok(p.x*a+p.z*b<=c-.319);
    for (const [a,b,c] of pots) assert.ok(Math.hypot(p.x-a,p.z-b)>=c+.30);
    for(let k=0;k<32;k++){
      const u=Math.sin(k*.2),v=Math.cos(k*.2);
      const t=boom(p,u,v,4);
      for(const [a,b,c] of planes)assert.ok((p.x+t*u)*a+(p.z+t*v)*b<=c-.16);
    }
  }
});
test('All active characters have an introduction and an idle partner for every round',()=>{
  for(let player=0;player<names.length;player++) {
    for(let r=0;r<20;r++){
      const seats=socialPlan(player,r);
      assert.equal(new Set(seats).size,5);
      for(const k of [0,2]){
        const lines=chats.filter(([a,b])=>[seats[k],seats[k+1]].includes(a)&&[seats[k],seats[k+1]].includes(b));
        assert.ok(lines[Math.floor(r/10)]);
      }
    }
  }
});
