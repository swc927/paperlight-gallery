import test from 'node:test';
import assert from 'node:assert/strict';
import {areaKey,readRequest,readStage,sharedStage} from '../src/shared-stage.js';
import {roomTracks} from '../src/room-tracks.js';
import {bayEntry,salons} from '../src/arcade-plan.js';

const bears=Array.from({length:90},(_,i)=>({number:String(i+100),traits:{Accessories:'CASH'}}));
const second=salons.length+1;
function room(){
  const rows=[0,0,1].map((key,bear)=>({id:bear?'guest'+bear:'host',bear,wing:7,
    ...bayEntry(key),y:0,speed:0,view:0,welcomes:false}));
  rows[1].x-=1.5;
  const stage=sharedStage(bears);
  function tick(n=1){for(let i=0;i<n;i++)stage.advance(rows,.05)}
  function packet(i=0){
    const p=JSON.parse(JSON.stringify(stage.packet(rows[i])));
    assert.ok(readStage(p,bears,areaKey(rows[i])));
    return p;
  }
  tick();
  return {rows,tick,packet,call:(i,id)=>stage.request(rows[i]?.id,{op:'call',id},rows),
    show:bear=>stage.request('host',{op:'show',part:'glasses',bear},rows)};
}

test('A shared radio tap selects one nearby guard or doorman and expires for both friends',()=>{
  const {rows,tick,packet,call}=room();
  assert.deepEqual(packet().guards.map(g=>g[0]),[1,second]);
  assert.deepEqual(packet(2).guards.map(g=>g[0]),[2]);
  for(const id of [-3,0,1.5,'1',second+1,null])assert.equal(readRequest({op:'call',id},bears.length),undefined);
  assert.deepEqual(readRequest({op:'call',id:-2,age:2000},bears.length),{op:'call',id:-2});
  call(5,1);call(0,2);call(2,-1);
  rows[0].y=3;call(0,1);rows[0].y=0;
  rows[0].round={game:'seek'};call(0,1);rows[0].round=null;
  rows[1].z=-20;call(1,-2);rows[1].z=bayEntry(0).z;
  assert.deepEqual(packet().calls,[]);
  call(0,1);call(0,-1);call(1,-2);
  tick(10);call(1,second);
  assert.deepEqual(packet().calls,[[1,500],[-2,500]]);
  assert.deepEqual(packet(),packet(1));
  assert.deepEqual(packet(2).calls,[]);
  tick(54);call(1,second);
  assert.deepEqual(packet().calls,[[second,0],[-2,3200]]);
  tick(132);
  assert.deepEqual(packet().calls,[]);
  assert.deepEqual(packet(),packet(1));
});

test('Guard, visitor and radio packets reject invalid identities, areas, ranges and duplicates',()=>{
  const {packet}=room(),p=packet(),[g]=p.guards,[v]=p.people;
  const reject=patch=>assert.equal(readStage({...p,...patch},bears,p.key),undefined,JSON.stringify(patch));
  for(const buffer of [-1,251,1.5])reject({buffer});
  for(const calls of [[[0,0]],[[2,0]],[[1,-1]],[[1,6501]],[[-1,0],[-2,0]],[[1,1],[second,2]],[[1]]])reject({calls});
  reject({guards:[g,g]});reject({guards:[g.slice(1)]});reject({people:[v,v]});
  for(const [i,n] of [[0,-2],[0,2],[1,1000],[2,0],[3,316],[4,401],[5,-1],[6,100],[7,101],[8,-1],[8,1.5]]){
    const bad=g.slice();bad[i]=n;reject({guards:[bad]});
  }
  for(const [i,n] of [[0,bears.length],[1,NaN],[2,15000],[3,-321],[4,301],[5,4],[6,-1],[6,2**42],[7,321],[8,-321],[9,'1']]){
    const bad=v.slice();bad[i]=n;reject({people:[bad]});
  }
  reject({people:[v.slice(0,9)]});
  reject({acts:[{from:v[0],to:0,kind:'cards',v:0,age:20}]});
  assert.equal(readStage({...packet(2),guards:[g]},bears,1),undefined);
});

test('VVIP and rooftop snapshots stay separate, including all four swimming phases',()=>{
  const {rows,tick,packet,show}=room();
  Object.assign(rows[0],{privateSalon:true,x:22,z:-54,salon:{x:0,z:2.7}});
  Object.assign(rows[1],{wing:8,x:0,z:4.3});tick();
  const salon=packet(),roof=packet(1),hall=packet(2);
  assert.equal(salon.key,-3);assert.equal(roof.key,-2);
  assert.equal(salon.people.length,4);assert.equal(roof.swim.length,4);
  show(rows[1].bear);show(89);
  assert.deepEqual(packet().shows,[]);
  const reader=salon.people[0][0];
  show(reader);
  assert.deepEqual(packet().shows,[{bear:reader,part:'glasses',age:0}]);
  assert.ok(roof.swim.every(q=>q.length===7&&q[6]>=0));
  const invalid=(p,patch)=>assert.equal(readStage({...p,...patch},bears,p.key),undefined);
  invalid(salon,{swim:roof.swim});invalid(salon,{guards:hall.guards});
  invalid(salon,{calls:[[-1,0]]});invalid(roof,{calls:[[1,0]]});
  const v=salon.people[0].slice();v[2]=516;invalid(salon,{people:[v]});
  invalid(roof,{swim:roof.swim.slice(0,3)});
  for(const [i,n] of [[0,roof.people[0][0]],[0,roof.swim[1][0]],[1,791],[2,-896],[3,316],[4,301],[5,1],[6,-1]]){
    const swim=structuredClone(roof.swim);swim[0][i]=n;invalid(roof,{swim});
  }
  const playback=roomTracks(),[id]=roof.swim[0];
  playback.add({...roof,buffer:100},0);
  tick(4);
  const next=packet(1);
  playback.add({...next,buffer:100},.2);playback.draw(.2);
  const phase=playback.swimmer(id).stride;
  assert.ok(phase>roof.swim[0][6]/100&&phase<next.swim[0][6]/100);
  playback.add(packet(),.25);playback.draw(.25);
  assert.equal(playback.swimmer(id),null);
  assert.ok(playback.actor(salon.people[0][0]));
});

test('A reader and guard cross the angle seam, pause on the last sample and resume without rewind',()=>{
  const tracks=roomTracks();
  const frame=(time,n)=>({key:0,time,buffer:100,sky:0,shows:[],acts:[],
    people:[[7,-2200+40*n,-1100,n?-313:313,100+40*n,n,60*n,20*n,-30*n,50*n]],
    guards:[[1,-2000,-1200+30*n,n?313:-313,60*n,40*n,30*n,-40*n,80*n]]});
  const a=frame(1000,0),b=frame(1200,1);
  tracks.add(a,10);tracks.add(b,10.2);
  assert.equal(tracks.draw(10.2),a);
  const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y);
  const g=tracks.patrol(1),v=tracks.actor(7);
  close(g.z,-11.85);close(g.yaw,-Math.PI);close(g.pivot,.15);
  close(g.gaze,-.2);close(g.attention,.4);close(g.stride,.2);
  close(v.x,-21.8);close(v.yaw,Math.PI);close(v.speed,1.2);close(v.stride,.3);
  close(v.lookX,.1);close(v.lookY,-.15);close(v.tilt,.25);assert.equal(v.flag,0);
  tracks.draw(10.16);close(tracks.time,1.1);
  assert.equal(tracks.draw(15),b);close(tracks.time,1.2);close(tracks.actor(7).x,-21.6);
  assert.equal(tracks.actor(7).flag,1);
  const next=frame(6200,0);
  tracks.add(next,15.2);assert.equal(tracks.draw(15.2),next);close(tracks.time,6.2);
  tracks.clear();assert.equal(tracks.time,0);
  assert.equal(tracks.actor(7),null);assert.equal(tracks.patrol(1),null);assert.equal(tracks.draw(22),undefined);
});

test('A shorter visitor row holds optional animation values until the next sample',()=>{
  const {packet,tick}=room(),tracks=roomTracks();
  const full=packet();tick(4);
  const short=packet(),[id]=full.people[0];
  short.people=short.people.map(q=>q.slice(0,6));
  assert.ok(readStage(short,bears,0));
  tracks.add({...full,buffer:100},0);
  tracks.add({...short,buffer:100},.2);
  tracks.draw(.2);
  const p=tracks.actor(id);
  assert.deepEqual([p.stride,p.lookX,p.lookY,p.tilt],full.people[0].slice(6).map(n=>n/100));
  tracks.draw(.31);
  assert.equal(tracks.actor(id).stride,null);
});

test('Two clocks render the same patrol, readers and tap during a crowded crossing',()=>{
  const {tick,call,rows,packet}=room();
  const host=roomTracks(),mobile=roomTracks(),lag=.037;
  for(let i=0;i<180;i++){
    const t=i*.05;
    rows[1].x=salons[0].x+Math.sin(t)*2;
    if(i===54)call(0,1);
    tick();
    const snapshot=packet();
    host.add(snapshot,t);mobile.add(structuredClone(snapshot),400+t+lag,lag);
    // The host renders extra frames. The mobile clock starts much later.
    host.draw(t+1/60);host.draw(t+2/60);
    const a=host.draw(t+lag),b=mobile.draw(400+t+lag);
    assert.deepEqual(a.calls,b.calls);
    if(i===65)assert.equal(a.calls[0][0],1);
    assert.ok(Math.abs(host.time-mobile.time)<1e-7);
    for(const [kind,records] of [['patrol',a.guards],['actor',a.people]]){
      for(const [id] of records){
        const p=host[kind](id),q=mobile[kind](id);
        for(const field of ['x','z','speed','yaw','stride'])assert.ok(Math.abs(p[field]-q[field])<1e-7);
      }
    }
  }
});

test('Open arches mirror the same cast and patrols without relaying private invitations',()=>{
  const {packet,tick,call}=room();
  call(2,2);
  tick(14);
  const main=packet(),near=packet(2);
  const view=main.arches.find(v=>v.key===near.key);
  for(const field of ['people','guards','calls','acts','shows','time','sky']){
    assert.deepEqual(view[field],near[field],field);
  }
  assert.deepEqual(view.calls,[[2,700]]);
  assert.ok(!('offer' in view)&&!('arches' in view));
  for(const arches of [[view,view],[{...view,time:view.time+1}],[{...view,arches:[]}],
    [{...view,offer:{}}],[{...view,key:-3}],[{...view,people:main.people}]]){
    assert.equal(readStage({...main,arches},bears,main.key),undefined);
  }
});

test('The seated Tea Room visitor blocks only its stool as the route clock advances',()=>{
  const {rows,tick,packet}=room(),tea=salons.find(s=>s.name==='Tea Room');
  Object.assign(rows[2],bayEntry(tea.i));
  for(const steps of [1,100,300]){
    tick(steps);
    assert.deepEqual(packet(2).people.at(-1).slice(1,6),[tea.x*100,Math.round((tea.z+1.86)*100),314,0,0]);
  }
});

test('A late pair of positions cannot shove a shared officer across the group in one tick',()=>{
  const {tick,packet,rows}=room();
  tick(8);
  let prev=packet().guards[0];
  for(let i=0;i<60;i++){
    if(!i){
      rows[0].x=prev[1]/100-.59;rows[1].x=prev[1]/100+.59;
      rows[0].z=rows[1].z=prev[2]/100+.03;
    }
    tick();
    const next=packet().guards[0];
    assert.ok(Math.hypot(next[1]-prev[1],next[2]-prev[2])<=20.5);
    prev=next;
  }
  for(const r of rows.slice(0,2))assert.ok(Math.hypot(r.x-prev[1]/100,r.z-prev[2]/100)>1.03);
});
