import {turnForVisit,walkYaw} from './walk-direction.js';
import {isSeated} from './lounge-life.js';
// One lightweight simulation per occupied floor runs in the hosting browser.
// It uses the same walking and wardrobe rules as solo, with no WebGL objects.
import {visitorPlay} from './visitor-play.js';
import {makeAudience} from './gallery-guests.js';
import {poolRoster} from './pool-company.js';
import {makeVisitorRoutes} from './visitor-route.js';
import {makeArcadeRoutes} from './arcade-routes.js';
import {salons,bayFor,placements,salonReadersFor} from './arcade-plan.js';
import {showKinds,showDuration} from './show-kinds.js';
import {canPerform,durations} from './social-actions.js';

export const skies=['clear','rain','snow'];
export const areaKey=r=>r.privateSalon?-3:r.wing===8?-2:r.wing===6?-1:r.wing===7?bayFor(r):-4;
const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
const pack=n=>Math.round(n*100);
const proxy=(i,bears,x=0,z=0)=>({height:1.7,id:i,speed:0,root:{id:i,position:{x,y:0,z},
  rotation:{y:0},visible:i!=null,userData:{collection:true,bearNumber:bears[i]?.number}}});
const prints=Array.from({length:12},(_,i)=>{
  const sign=i<6?-1:1;
  return {i,point:{x:sign*6.7,y:2.06,z:7.5-i%6*3},normal:{x:-sign,z:0}};
});
export function deckPlayers(count,players){
  const reserved=players.map(p=>p.bear);
  const taken=new Set([...reserved,...poolRoster(count,reserved)]);
  return [15,35,54,17,8,22,23,25,32,38,40,41,42,43,44,45,46,47,48,49,50,51].filter(n=>!taken.has(n)).slice(0,3);
}

function walkers(ids,bears,routes,start){
  const anchor=proxy(null,bears,start.x,start.z);
  const actors=[anchor,...ids.map(id=>proxy(id,bears))];
  routes.place(actors,0);
  return {people:actors.slice(1),step(dt,rows){
    if(!rows.length)return;
    anchor.root.position={...rows[0]};
    routes.step(dt,actors,0,rows.slice(1));
  }};
}
function onDeck(ids,bears){
  const home=[[-4.55,5.3],[4.8,4.1],[2.8,7.32]];
  const people=ids.map((i,k)=>proxy(i,bears,...home[k]));
  return {people,step(dt,rows){
    for(const [j,g] of people.entries()){
      const [x,z]=home[j],goal=g.encounter,p=g.root.position;
      const dx=(goal?.x??x)-p.x,dz=(goal?.x!=null?goal.z:z)-p.z;
      const ox=p.x,oz=p.z,d=Math.hypot(dx,dz);
      const pivot=turnForVisit(g,dx,dz,dt);
      const t=pivot!=null?0:Math.min(1,dt*1.92/(d||1));
      p.x+=dx*t;p.z+=dz*t;
      for(const other of [...rows,...people.slice(0,j).map(b=>b.root.position)]){
        const u=p.x-other.x,v=p.z-other.z,r=Math.hypot(u,v);
        if(r<1.16){p.x+=(r?u/r:1)*(1.16-r);p.z+=(r?v/r:0)*(1.16-r)}
      }
      p.z=Math.max(3.25,Math.min(8.5,p.z));
      const target=goal?.look;
      const yaw=target?Math.atan2(target.x-p.x,target.z-p.z):
        d>.1?Math.atan2(dx,dz):-Math.sign(x)*.8;
      const delta=yaw-g.root.rotation.y;
      const idle=pivot??(g.root.rotation.y+Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*5));
      g.speed=dt?Math.min(2.4,Math.hypot(p.x-ox,p.z-oz)/dt):0;
      g.root.rotation.y=walkYaw(g.root.rotation.y,p.x-ox,p.z-oz,dt,idle);
    }
  }};
}

// Reject unexpected fields by reconstructing only the small operations allowed.
export function readRequest(m,count){
  if(!m||typeof m!=='object')return;
  if(m.op==='sky'&&skies.includes(m.weather)&&typeof m.day==='boolean')return {op:m.op,weather:m.weather,day:m.day};
  if(m.op==='show'&&integer(m.bear,count)&&showKinds.includes(m.part))return {op:m.op,bear:m.bear,part:m.part};
  if(m.op==='answer'&&integer(m.seq,65536)&&typeof m.yes==='boolean')return {op:m.op,seq:m.seq,yes:m.yes};
}

// The stream never carries media, transform names, URLs or user text. Poses
// are compact integer centimetres. Reject out-of-scene positions and repeats.
export function readStage(packet,bears,key){
  if(!packet||packet.key!==key||!integer(packet.sky,6)||!integer(packet.time,2**42)||
    !Array.isArray(packet.people)||packet.people.length>16||!Array.isArray(packet.acts)||packet.acts.length>2||
    !Array.isArray(packet.shows)||packet.shows.length>4)return;
  const ids=new Set(),count=bears.length;
  for(const p of packet.people){
    if(!Array.isArray(p)||p.length!==6||!p.every(Number.isSafeInteger))return;
    const [id,x,z,yaw,speed,flag]=p;
    if(!integer(id,count)||ids.has(id)||Math.abs(x)>3400||Math.abs(z)>14000||Math.abs(yaw)>320||
      !integer(speed,301)||!integer(flag,4))return;
    const center=salons[key];
    if(center?Math.hypot(x-center.x*100,z-center.z*100)>865:
      key===-1?Math.abs(x)>660||Math.abs(z)>980:key!==-2||Math.abs(x)>1450||z<280||z>980)return;
    ids.add(id);
  }
  for(const a of packet.acts){
    if(!a||!ids.has(a.from)||!integer(a.to,count)||a.to===a.from||typeof a.kind!=='string'||
       !Object.hasOwn(durations,a.kind)||!canPerform(bears[a.from],a.kind)||!integer(a.v,a.kind==='radio'?3:4)||
       !integer(a.age,durations[a.kind]*1000+1))return;
  }
  for(const s of packet.shows)if(!s||!integer(s.bear,count)||!showKinds.includes(s.part)||!integer(s.age,showDuration*1000+1))return;
  const o=packet.offer;
  if(o&&(typeof o.kind!=='string'||!integer(o.seq,65536)||!integer(o.to,count)||!ids.has(o.i)||!canPerform(bears[o.i],o.kind)||
    !Object.hasOwn(durations,o.kind)||!integer(o.variant,o.kind==='radio'?3:4)||!integer(o.left,8100)))return;
  return packet;
}
export function sharedStage(bears,{sky=0,time=0}={}){
  const total=bears.length,tea=bears.findIndex(b=>b.traits?.Accessories==='TEAPOT');
  const roster=makeAudience(total,placements.length,tea);
  const sizes=salonReadersFor(placements.length,total);
  const scenes=new Map(),shows=new Map(),limits=new Map();
  let signature='',hall,theatre,roof,seq=0;
  function setup(rows){
    const key=rows.map(r=>r.bear).sort((a,b)=>a-b).join('/');
    if(key===signature)return;
    signature=key;scenes.clear();shows.clear();
    hall=theatre=roof=null;
  }
  function zone(key){
    let s=scenes.get(key);
    if(s)return s;
    const center=salons[key];
    let people;
    if(center){
      const i=sizes.slice(0,key).reduce((a,b)=>a+b,0);
      people=hall.people.slice(i,i+sizes[key]);
      if(center.name==='Tea Room')people.at(-1).seated=true;
    }else if(key===-1)people=theatre.people.slice(5).filter(g=>g.id!=null);
    else people=roof.people;
    s={people,last:null,invite:null,focus:null};
    const invites={mode:'lively',show(o){
      s.invite={...o,to:s.focus.bear,seq:seq=(seq+1)&65535,left:8000};
    },tick(f){if(s.invite)s.invite.left=Math.round(f*8000)},hide(){s.invite=null}};
    s.play=visitorPlay({bears,invites,tune:()=>{},shared:true});
    scenes.set(key,s);
    return s;
  }
  function request(sender,input,rows){
    const m=readRequest(input,total),r=rows.find(p=>p.id===sender);
    if(!m||!r)return;
    const key=areaKey(r),s=scenes.get(key);
    if(m.op==='answer'){
      if(!s?.invite||s.invite.seq!==m.seq||s.invite.to!==r.bear||!r.welcomes)return;
      if(m.yes)s.play.accept();else{s.play.decline();s.focus=null}
      s.invite=null;return;
    }
    const token=r.bear+':'+m.op;
    if((limits.get(token)??-1)>time)return;
    if(m.op==='sky'){sky=skies.indexOf(m.weather)+(m.day?3:0);return}
    if(m.bear===r.bear||rows[0].round)return;
    const npc=s?.people.find(p=>p.id===m.bear);
    const player=rows.find(p=>p.bear===m.bear&&areaKey(p)===key);
    const pool=key===-2&&poolRoster(total,rows.map(p=>p.bear)).includes(m.bear);
    if(!npc&&!player&&!pool&&key!==-3)return;
    const p=npc?.root.position||player;
    if(p&&Math.hypot(r.x-p.x,r.z-p.z)>22)return;
    limits.set(token,time+.5);
    const list=(shows.get(key)||[]).filter(q=>q.bear!==m.bear);
    list.push({bear:m.bear,part:m.part,start:time});
    shows.set(key,list.slice(-4));
  }
  function advance(rows,dt){
    time+=dt;setup(rows);
    const group=new Map();
    for(const r of rows){
      const key=areaKey(r);
      if(!group.has(key))group.set(key,[]);
      group.get(key).push(r);
    }
    for(const [key,s] of scenes)if(!group.has(key)){s.play.clear();scenes.delete(key)}
    const halls=rows.filter(p=>p.wing===7&&!p.privateSalon);
    if(halls.length)hall??=walkers(roster([],rows,true),bears,makeArcadeRoutes(placements,total),halls[0]);
    if(group.has(-1))theatre??=walkers([null,null,null,null,null,...roster([],rows,false)],bears,makeVisitorRoutes(prints,total,true),group.get(-1)[0]);
    if(group.has(-2))roof??=onDeck(deckPlayers(total,rows),bears);
    for(const [key,peers] of group){
      if(key< -2)continue;
      const s=zone(key);
      if(rows[0].round){s.play.clear();s.focus=null;continue}
      // Don't let a swimmer or someone beyond the poolside walkable strip
      // monopolise the cast. Prefer a seated guest on the first turn only.
      const nearby=key===-2?peers.filter(p=>Math.abs(p.x)<=8.5&&p.z>=1.8&&p.z<=10):peers;
      const ideal=nearby.filter(p=>p.welcomes&&!p.action&&p.speed<.12);
      const active=s.focus&&ideal.find(p=>p.id===s.focus.id&&p.bear===s.focus.bear);
      if(s.focus&&(!active||(!s.play.visiting&&time-s.focus.since>12))){s.play.cancelVisit();s.focus=null}
      if(!s.focus&&ideal.length){
        const me=(!s.last&&ideal.find(p=>isSeated(p.pose)))||ideal[(ideal.findIndex(p=>p.id===s.last)+1)%ideal.length];
        s.focus={id:me.id,bear:me.bear,since:time};s.last=me.id;
      }
      const row=nearby.find(p=>p.id===s.focus?.id)||nearby[0]||peers[0];
      const p=s.player??=proxy(row.bear,bears).root;
      p.id=row.bear;p.position.x=row.x;p.position.z=row.z;
      const was=s.play.visiting;
      const center=salons[key];
      s.play.step({dt,area:center||(key===-2?'deck':'theatre'),center,player:p,cast:[],guests:s.people,
        yaw:row.view??0,aspect:1.3,first:key===-2,seated:isSeated(row.pose)?p.position:null,canInvite:!!s.focus,moving:false});
      if(was&&!s.play.visiting)s.focus=null;
    }
    hall?.step(dt,halls);theatre?.step(dt,group.get(-1)||[]);if(group.has(-2))roof.step(dt,group.get(-2));
  }
  function packet(r){
    const key=areaKey(r),s=scenes.get(key);
    const out={key,sky,time:Math.round(time*1000),people:[],acts:[],shows:[]};
    for(const item of shows.get(key)||[]){
      const age=Math.round((time-item.start)*1000);
      if(age<showDuration*1000)out.shows.push({bear:item.bear,part:item.part,age});
    }
    if(!s)return out;
    for(const {root,id,encounter,speed} of s.people){
      const {position:p,rotation:y}=root;
      out.people.push([id,pack(p.x),pack(p.z),pack(Math.atan2(Math.sin(y.y),Math.cos(y.y))),
        pack(speed),encounter?.skate?3:encounter?.pose==='wave'?2:encounter?1:0]);
    }
    out.offer=s.invite;
    for(const {source,target,kind,age,variant} of s.play.actions)
      out.acts.push({from:source.id,to:target.id,kind,age:Math.round(age*1000),v:variant});
    return out;
  }
  return {advance,packet,request};
}
