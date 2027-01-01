import assert from 'node:assert/strict';
import test from 'node:test';
import {areaKey,readRequest,readStage,sharedStage} from '../src/shared-stage.js';
import {bayEntry} from '../src/arcade-plan.js';
import {poolRoster} from '../src/pool-company.js';
import {showDuration} from '../src/show-kinds.js';

const props=['BOOMBOX','CASH','HAMBURGER','JOKER CARD','PAINTBRUSH','MICROPHONE'];
const bears=Array.from({length:90},(_,i)=>({number:String(100+i),traits:{Accessories:props[i%props.length]}}));
function room(n=2){
  const rows=Array.from({length:n},(_,bear)=>({id:bear?'guest'+bear:'host',bear,wing:7,
    welcomes:true,view:0,speed:0,pose:'',x:-20.74-bear*.73,z:-5.35}));
  const stage=sharedStage(bears);
  function packet(row=rows[0]){
    const raw=JSON.parse(JSON.stringify(stage.packet(row)));
    assert.ok(readStage(raw,bears,areaKey(row)),'host produced an invalid snapshot for '+areaKey(row));
    return raw;
  }
  function tick(steps=1){
    for(let i=0;i<steps;i++)stage.advance(rows,.14);
    return packet();
  }
  function until(condition){
    for(let i=0;i<300;i++){
      const p=tick();
      if(condition(p))return p;
    }
    assert.fail('Timed out waiting for '+condition);
  }
  const request=(index,input)=>stage.request(rows[index].id,input,rows);
  return {rows,tick,packet,request,until};
}
test('Both friends see the same walkers, partner exchange, invitation and accepted trick',()=>{
  const {rows,packet,tick,until,request}=room();
  const start=tick();
  const pair=until(p=>p.acts.length);
  assert.deepEqual(pair,packet(rows[1]));
  assert.notDeepEqual(pair.people,start.people);
  const ids=pair.people.map(([id])=>id),a=pair.acts[0];
  assert.ok(ids.includes(a.from)&&ids.includes(a.to));
  const reply=until(p=>p.acts.some(act=>act.from===a.to&&act.to===a.from));
  assert.deepEqual(reply,packet(rows[1]));
  const {offer}=until(p=>p.offer);
  const answer={op:'answer',seq:offer.seq,yes:true};
  request(1-offer.to,answer);
  request(offer.to,{...answer,seq:offer.seq+1});
  assert.deepEqual(packet().offer,offer);
  request(offer.to,answer);
  const played=tick();
  assert.ok(!played.offer);
  assert.deepEqual(played,packet(rows[1]));
  assert.ok(played.acts.some(a=>a.from===offer.i&&a.to===offer.to&&a.kind===offer.kind&&a.v===offer.variant));
  const next=until(p=>p.offer);
  assert.notEqual(next.offer.to,offer.to);
  request(offer.to,answer);
  assert.deepEqual(packet().offer,next.offer);
});

test('Movement, activity, opt-out, travel and a game round stop pending offers',()=>{
  for(const why of ['move','manual','watch','travel','round']){
    const {rows,tick,until,request}=room();
    const {offer}=until(p=>p.offer);
    const person=rows[offer.to];
    if(why==='move')person.speed=1.7;
    if(why==='manual')person.action={kind:'bag'};
    if(why==='watch')person.welcomes=false;
    if(why==='travel')Object.assign(person,bayEntry(1));
    if(why==='round')rows[0].round={game:'seek'};
    const after=tick();
    assert.ok(!after.offer,why);
    if(why==='round')assert.deepEqual(after.acts,[]);
    request(offer.to,{op:'answer',seq:offer.seq,yes:true});
    assert.ok(tick().acts.every(a=>a.to!==person.bear));
  }
});

test('An opted-out player still sees a friend’s invitation, and a decline does not start the act',()=>{
  const {rows,tick,packet,until,request}=room();
  rows[0].welcomes=false;
  const p=until(p=>p.offer);
  assert.equal(p.offer.to,1);
  assert.deepEqual(p,packet(rows[1]));
  request(1,{op:'answer',seq:p.offer.seq,yes:false});
  assert.ok(!packet().offer);
  rows[1].welcomes=false;
  for(let j=0;j<120;j++){
    const q=tick();
    assert.ok(!q.offer&&q.acts.every(a=>a.to!==0&&a.to!==1));
  }
});

test('A tap shows the selected detail on both screens, expires and cannot cross area boundaries',()=>{
  const {rows,tick,packet,request}=room(3);
  Object.assign(rows[2],bayEntry(1));
  const [bear]=tick().people[0];
  const show={op:'show',part:'glasses',bear};
  request(0,{...show,bear:0});request(0,{...show,bear:2});
  assert.deepEqual(packet().shows,[]);
  request(0,show);request(0,{...show,part:'hat'});
  assert.deepEqual(packet().shows,[{bear,part:'glasses',age:0}]);
  assert.deepEqual(packet(rows[1]).shows,packet().shows);
  assert.deepEqual(packet(rows[2]).shows,[]);
  request(1,{...show,bear:0,part:'shoes'});
  const active=tick().shows;
  assert.equal(active.length,2);assert.equal(active[1].bear,0);
  assert.equal(active[0].age,140);
  assert.deepEqual(tick(Math.ceil(showDuration/.14)).shows,[]);
  request(1,show);
  rows[1].bear=bear;
  const recast=tick();
  assert.ok(!recast.shows.length&&!recast.people.some(([n])=>n===bear));
});

test('Twelve players in nine halls, theatre and pool receive valid local casts and common weather',()=>{
  const {rows,tick,packet,request}=room(12);
  rows.forEach((r,i)=>Object.assign(r,i<9?bayEntry(i):i===9?{wing:6,x:1.26,z:5.86}:{wing:8,x:i-10,z:5.1}));
  tick();
  const onDeck=packet(rows[10]);
  assert.deepEqual(onDeck,packet(rows[11]));
  const used=rows.map(r=>r.bear);
  const readers=rows.slice(0,10).flatMap(r=>packet(r).people.map(([id])=>id));
  assert.equal(new Set([...used,...readers]).size,used.length+readers.length);
  const pool=poolRoster(bears.length,used);
  assert.ok(onDeck.people.every(([id])=>!used.includes(id)&&!pool.includes(id)));
  request(10,{op:'show',bear:pool[0],part:'hat'});
  assert.equal(packet(rows[11]).shows[0].bear,pool[0]);
  request(1,{op:'sky',day:false,weather:'snow'});
  request(1,{op:'sky',day:true,weather:'snow'});
  for(const p of rows)assert.equal(packet(p).sky,5);
  const active=new Set();
  for(let t=0;t<180;t++){
    tick();
    for(const r of rows){
      const p=packet(r);
      if(p.acts.length)active.add(p.key);
    }
  }
  assert.equal(active.size,11);
  request(0,{op:'sky',day:false,weather:'rain'});
  assert.equal(packet(rows[10]).sky,1);
});

test('Reject malformed participant requests and mixed-area or inconsistent stage state',()=>{
  const {tick,until}=room();
  const count=bears.length;
  const valid={op:'show',part:'prop',bear:4};
  assert.deepEqual(readRequest({...valid,extra:'ignored'},count),valid);
  for(const m of [null,{...valid,bear:count},{...valid,part:'missing'},{op:'answer',seq:-1,yes:true},
    {op:'answer',seq:2,yes:1},{op:'sky',day:0,weather:'clear'},{op:'sky',day:false,weather:'fog'}])
    assert.ok(!readRequest(m,count));
  const p=tick(),[first]=p.people;
  assert.ok(!readStage(p,bears,1));
  for(const patch of [{sky:6},{time:NaN},{people:[first,first]},{people:[[first[0],0,0,0,0,0]]},
    {shows:[{part:'prop',bear:1,age:1e6}]},{shows:[{part:'unknown',bear:1,age:0}]}])
    assert.ok(!readStage({...p,...patch},bears,p.key));
  const play=until(q=>q.acts.length);
  assert.ok(!readStage({...play,acts:[{...play.acts[0],kind:'tea'}]},bears,p.key));
  const {offer}=until(q=>q.offer);
  assert.ok(!readStage({...p,offer:{...offer,left:10000}},bears,p.key));
});

test('The host on a distant poolside cannot block a guest on the main deck',()=>{
  const {rows,until}=room();
  Object.assign(rows[0],{wing:8,x:12,z:-6});
  Object.assign(rows[1],{wing:8,x:-1.25,z:6.25});
  assert.ok(until(p=>p.acts.length).acts[0]);
  assert.equal(until(p=>p.offer).offer.to,1);
});

test('Visitors walk face-first on the approach to a trick and the return to their art',()=>{
  for(const [wing,x,z] of [[7,-20.74,-5.35],[6,0,4.5],[8,0,7]]){
    const {rows}=room();
    rows.forEach((p,i)=>Object.assign(p,{wing,x:x-.73*i,z}));
    const stage=sharedStage(bears),last=new Map(),engaged=new Set();
    let distance=0,social=0,returning=0;
    for(let i=0;i<600;i++){
      stage.advance(rows,.1);
      const sample=stage.packet(rows[0]);
      for(const [id,x,z,heading,,flag] of sample.people){
        const previous=last.get(id);
        last.set(id,{x,z});
        if(!previous||flag===3)continue;
        const dx=x-previous.x,dz=z-previous.z,length=Math.hypot(dx,dz);
        // Positions are rounded to centimetres in the room data.
        if(length<3||length>42)continue;
        const yaw=heading/100;
        assert.ok(dx*Math.sin(yaw)+dz*Math.cos(yaw)>0,'Reverse stride in wing '+wing+' at tick '+i);
        distance+=length;
        if(flag){social+=length;engaged.add(id)}
        else if(engaged.delete(id))returning++;
      }
    }
    assert.ok(distance>2000&&social>100,'Visitors must still travel and play');
    assert.ok(returning>0,'Visitors must resume their routes');
  }
});
