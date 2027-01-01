import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {arcadeConstrain} from '../src/arcade-plan.js';
import {deckSeats} from '../src/pool-company.js';
import {poolTarget} from '../src/swimming.js';
import {walkTarget,playerStep} from '../src/walk-traffic.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const frameRates=[20,30,60,120];
const friends=[-.64,.64].map(z=>Object.freeze({x:-22,z:-5+z}));
const open=p=>p;

// Advance along the same waypoint chain. Count alternating steps even
// when the character ends each pair of frames at exactly the same point.
function follow(p,tap,traffic,limit,fps,manual=false){
  let lastX=0,lastZ=0,reversals=0;
  const dt=1/fps;
  for(let i=0;i<fps*7;i++){
    if(!manual){
      tap=walkTarget(p,tap,traffic,dt,limit);
      if(!tap)break;
      if(gap(p,tap)<.13){
        tap=tap.next;
        if(!tap)break;
        lastX=lastZ=0; // A waypoint change has one stationary frame.
        continue;
      }
    }else if(p.x> -19)break;
    const before=p.clone();
    const dx=manual?1:tap.x-p.x,dz=manual?0:tap.z-p.z;
    const step=dt*2.08/Math.hypot(dx,dz);
    p.x+=dx*step;p.z+=dz*step;
    playerStep(p,before,traffic,dt,limit,manual);
    assert.ok(gap(p,before)<=dt*2.08+.006);
    for(const q of traffic)assert.ok(gap(q,p)>=1.179);
    const x=p.x-before.x,z=p.z-before.z;
    if(x*lastX+z*lastZ< -1e-5)reversals++;
    lastX=x;lastZ=z;
  }
  assert.ok(!tap,'tap-to-walk kept trying after seven seconds');
  assert.equal(reversals,0,'step flipped direction');
  return p;
}

test('Tap and held input both pass a narrow pair without swapping sides at any frame rate',()=>{
  for(const fps of frameRates){
    const goal=new Vector3(-19,0,-5),start=new Vector3(-25,0,-5);
    const end=follow(start.clone(),goal.clone(),friends,arcadeConstrain,fps);
    assert.ok(gap(end,goal)<.13);
    assert.ok(follow(start.clone(),null,friends,arcadeConstrain,fps,true).x>=goal.x);
  }
});

test('A tap beside the occupied rooftop seat stops at a clear point',()=>{
  for(const fps of frameRates){
    const tap=new Vector3(-4.86,0,3.15),requested=tap.clone();
    const end=follow(new Vector3(0,0,5.1),tap,deckSeats,open,fps);
    assert.ok(gap(end,requested)<.4);
  }
});

test('Blocked aisles settle without shaking and held input still works after the gap clears',()=>{
  const narrow=p=>{p.z=Math.max(-5.85,Math.min(-4.15,p.z))};
  for(const fps of frameRates){
    const start=new Vector3(-25,0,-5),goal=new Vector3(-19,0,-5);
    const p=follow(start,goal,friends,narrow,fps);
    assert.ok(p.x> -25&&p.x< -22);
    assert.ok(follow(p,null,[],narrow,fps,true).x>=goal.x);
    const wall=q=>{q.x=Math.min(q.x,-23)};
    assert.equal(follow(new Vector3(-25,0,-5),goal.clone(),[],wall,fps).x,-23);
  }
});

test('A detour preserves the original waypoint chain and the pool exit still reaches dry land',()=>{
  for(const fps of frameRates){
    const goal=new Vector3(-19,0,-5);
    goal.next=new Vector3(-18,0,-3);
    assert.ok(gap(follow(new Vector3(-25,0,-5),goal,friends,arcadeConstrain,fps),goal.next)<.13);
    const start=new Vector3(0,0,-2.4),stairs=poolTarget(start,true);
    assert.ok(gap(follow(start,stairs,deckSeats,open,fps),stairs.next)<.13);
  }
});
