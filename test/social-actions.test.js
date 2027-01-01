import test from 'node:test';
import assert from 'node:assert/strict';
import {tools,canPerform,durations,propPose,needsPartner} from '../src/social-actions.js';
import {pose} from '../src/visit-state.js';
import {makeAudience} from '../src/gallery-guests.js';

test('The 17 held items give a matching action, plus a bag and necklace',()=>{
  assert.equal(Object.keys(tools).length,17);
  for(const [Accessories,kind] of Object.entries(tools)){
    const bear={traits:{Accessories}};
    for(const action of Object.keys(durations)){
      assert.equal(canPerform(bear,action),[kind,'bag','necklace','appraise'].includes(action));
    }
    const data={kind,variant:1,target:needsPartner(kind)?7:-1,seq:81};
    assert.deepEqual(propPose({...data,src:'ignored',number:20}),data);
    assert.deepEqual(pose({x:3,z:-1,wing:7,speed:0,yaw:0,action:data}).action,data);
  }
});
test('Actions fail closed for invalid targets, unknown tools and local music slots',()=>{
  const base={kind:'paint',variant:0,target:3,seq:2};
  for(const changes of [{kind:'constructor'},{kind:'__proto__'},{kind:'radio',variant:3},{variant:'0'},{target:-1},
    {target:180},{target:1.5},{seq:NaN},{seq:65536},{kind:'upload'}]){
    assert.equal(propPose({...base,...changes}),null);
  }
});
test('Twelve players stay unique across both spectator rosters, including expanding volumes',()=>{
  for(let count=72;count<=180;count++){
    for(const displays of [count,Math.max(count,180)]){
      const audience=makeAudience(count,displays);
      for(let n=6;n<=12;n++){
        const players=Array.from({length:n},(_,i)=>({bear:(count-1+i)%count}));
        const hall=audience([],players,true),theatre=audience([],players,false);
        assert.ok(hall.every(Number.isInteger));
        const all=[...players.map(p=>p.bear),...hall,...theatre.filter(Number.isInteger)];
        assert.equal(all.length,new Set(all).size);
      }
    }
  }
});
