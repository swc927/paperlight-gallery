import {MathUtils} from 'three';
import {clearSpace} from './crowd.js';
import {arcadeSight,bayFor,salons} from './arcade-plan.js';
import {exchange,guardRadios} from './guard-radio.js';
import {makeDoorman} from './doormen.js';
import {obscuresEntrance,obscuresPlayer} from './gallery-guests.js';

const {sin,cos,PI,atan2}=Math;
const {clamp,smoothstep,damp}=MathUtils;
const radius=6.08,arc=PI/4,walk=4.7,ramp=.62,rest=3.1,leg=walk+rest;
const gap2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;

// Each salon gets a regular patrol. A second officer covers the VVIP
// approach in Sakura Court, keeping a fixed lead over the first.
export function assignments(rooms){
  return [...rooms,rooms[0]].map((room,i)=>({
    room,id:i+1,dir:room.i%2?-1:1,offset:i===rooms.length?3*leg:room.i*2.73
  }));
}

// A room clock is enough to reconstruct the patrol at any time, including
// after a map jump. Integrate a trapezoidal speed curve for planted feet.
export function circuit(unit,time){
  const {room,dir,offset}=unit,t=time+offset,n=Math.floor(t/leg),u=t-n*leg;
  const s=Math.max(0,u-rest),end=walk-s;
  const travelled=s<ramp?s*s/(2*ramp):end<ramp?walk-ramp-end*end/(2*ramp):s-ramp/2;
  const distance=(n+travelled/(walk-ramp))*arc*radius;
  const angle=dir*distance/radius,dx=sin(angle),dz=cos(angle);
  // Curve inside the carpet. Leave the gate, spawn and camera lane clear.
  const r=room.i===0?radius-1.05*smoothstep(dz,.74,1):radius;
  const turn=smoothstep(u,0,.83)*(1-smoothstep(u,rest-.84,rest));
  const swivel=(n%2?1:-1)*turn;
  return {x:room.x+r*dx,z:room.z+r*dz,r,dx,dz,distance,
    yaw:angle+dir*(PI/2+swivel*1.08),look:dir*.27*swivel,
    speed:arc*radius*Math.min(1,s/ramp,end/ramp)/(walk-ramp)};
}

// Pick a clear lane between the central lounge and the wall readers.
// The guard yields. Player controls and other bears' paths stay untouched.
// Test the closest approach between each lane and each moving body over
// the next second, including the approach to a prop demonstration.
const clearance=1.16,horizon=1.12,inner=3.9,outer=8.32;
const lanes=[0,-.55,.55,-1.1,1.1,-1.65,1.65,-2.15,2.15,2.65].map(x=>[x,0]);
const sidesteps=lanes.concat([[-1.1,.88],[-1.1,-.88],[0,1.6],[0,-1.6],[.7,1.35],[.7,-1.35],
  [-.65,1.35],[-.65,-1.35],[0,2.1],[0,-2.1]]);
export function passingLane(p,players,readers=[],ahead=p,unit={}){
  const traffic=readers?.length?players.concat(readers):players;
  const lane0=unit.lane??0;
  const facing=unit.yaw==null?0:sin(unit.yaw)*p.dx+cos(unit.yaw)*p.dz;
  let playersNear=0,fast=false;
  for(const q of traffic)if(q.player&&gap2(q,p)<24){
    if(gap2(q,p)<9)playersNear++;
    if(q.vx*q.vx+q.vz*q.vz>2.6)fast=true;
  }
  const pairs=playersNear>=2,current=unit.shift??0;
  let best=Infinity,choice=0,side=0;
  for(const [lane,lateral] of fast||pairs?sidesteps:lanes){
    if(p.r+lane<inner||p.r+lane>outer||ahead.r+lane<inner||ahead.r+lane>outer)continue;
    const x=p.x+p.dx*lane+p.dz*lateral,z=p.z+p.dz*lane-p.dx*lateral;
    const vx=ahead.x+ahead.dx*lane+ahead.dz*lateral-x,vz=ahead.z+ahead.dz*lane-ahead.dx*lateral-z;
    let cost=.6*lane*lane+.65*(lane-lane0)**2+.72*lateral*lateral+.5*(lateral-current)**2;
    // Leave the outside path open for groups entering together. Avoid
    // switching shoulders halfway through passing a moving player.
    if(pairs)cost+=lane>0?6*lane*lane:1.3*(lane+1)**2;
    if(current*lateral<-.03)cost+=5;
    if(!pairs&&unit.yaw!=null&&Math.abs(lane)>Math.abs(lane0)+.1)cost+=2.5*(1-Math.sign(lane-lane0)*facing);
    for(const q of traffic){
      const dx=x-q.x,dz=z-q.z,ux=vx-(q.vx??0)*horizon,uz=vz-(q.vz??0)*horizon;
      const a=clamp(-(dx*ux+dz*uz)/(ux*ux+uz*uz||1),0,1);
      cost+=36*Math.max(0,1.245**2-(dx+ux*a)**2-(dz+uz*a)**2);
    }
    if(cost<best){best=cost;choice=lane;side=lateral}
    if(!cost)break;
  }
  unit.toSide=side;
  return choice;
}

// Correct the destination, then check the actual step after the turn and
// speed limits. Keep both positions inside the clear ring around the sofas.
function constrain(p,room){
  const dx=p.x-room.x,dz=p.z-room.z,d=dx*dx+dz*dz;
  if(d<inner**2||d>outer**2){
    const a=(d<inner**2?inner:outer)/(Math.sqrt(d)||1);
    p.x=room.x+dx*a;p.z=room.z+dz*a;
  }
}

// The circuit describes the destination and the stationary lookout angle.
// Follow the actual displacement around readers, even during a lookout stop.
function approach(unit,p,lane,clock,dt,traffic){
  // The first room sample replaces local time. Keep the walking phase
  // through nearby corrections, including when both clocks are at rest.
  const fresh=unit.last==null||(Math.abs(clock-unit.last)>.3&&
    gap2(p,circuit(unit,unit.last))>1.5**2);
  unit.last=clock;
  if(fresh){
    unit.lane=lane;unit.shift=unit.toSide;
    unit.stride=p.distance;
  }else{
    unit.shift+=clamp(damp(unit.shift,unit.toSide,5,dt)-unit.shift,-1.59*dt,1.59*dt);
    unit.lane+=clamp(damp(unit.lane,lane,5,dt)-unit.lane,-1.59*dt,1.59*dt);
  }
  p.x+=unit.lane*p.dx+unit.shift*p.dz;p.z+=unit.lane*p.dz-unit.shift*p.dx;
  unit.limit??=q=>constrain(q,unit.room);
  clearSpace(p,traffic,1.21,unit.limit);
  if(!fresh){
    const dx=p.x-unit.x,dz=p.z-unit.z,d=Math.hypot(dx,dz);
    // Ignore the final centimetres of lane settling at a stop so they
    // don't interrupt the scan. At walking speed use even tiny frame steps.
    const travel=d>.018||(p.speed>.01&&d>1e-7);
    const a=(travel?atan2(dx,dz):p.yaw)-unit.yaw;
    const delta=atan2(sin(a),cos(a)),turn=clamp(delta,-3.9*dt,3.9*dt);
    p.yaw=unit.yaw+turn;
    // Turn on the spot first. Release the stride over the last 20 degrees.
    const aligned=1-smoothstep(Math.abs(delta-turn),.06,.35);
    const moved=travel?Math.min(d,1.82*dt)*aligned:0;
    const k=moved/(d||1);
    p.x=unit.x+dx*k;p.z=unit.z+dz*k;
    clearSpace(p,traffic,clearance,unit.limit);
    const actual=Math.hypot(p.x-unit.x,p.z-unit.z);
    p.speed=dt>0?actual/dt:0;
    // Each boot sweeps an arc 18 cm from the centre during a pivot.
    const pivot=.181*Math.abs(turn)*(1-smoothstep(p.speed,0,.44));
    p.pivot=dt>0?pivot/dt:0;
    unit.stride+=actual+pivot;
  }
  unit.x=p.x;unit.z=p.z;unit.yaw=p.yaw;
}

// The two Sakura officers start three legs apart. Pair their radios by
// room, changing who calls first on each third stop.
export function patrolRadio(unit,clock){
  const t=clock+unit.offset,cycle=Math.floor(t/(3*leg));
  return exchange(t-cycle*3*leg-.05,Boolean((cycle+unit.room.i)%2));
}

export function createPatrols(scene,wing,radios=guardRadios()){
  const team=assignments(salons);
  let clock;
  const memory=new WeakMap(),bodies=[];
  function hide(){
    for(const unit of team)if(unit.guard)unit.guard.root.visible=false;
  }
  function step(time,dt,camera,player,guests,shared,low,door=null,friends=[]){
    hide();
    const online=shared?.roster;
    const target=online?shared.time:time;
    if(target!=null&&(clock==null||Math.abs(clock-target)>.6))clock=target;
    else{
      clock=(clock??time)+dt;
      if(target!=null)clock=damp(clock,target,4,dt);
    }
    const ground=(player.y??0)<=1.5;
    const players=online?.filter(p=>p.wing===wing&&!p.privateSalon&&p.y<1)??[];
    if(!players.length&&ground)players.push(player);
    bodies.length=0;
    // Reuse each track and smooth the measured speed. Timed room snapshots
    // help choose a lane. The rendered positions define physical clearance.
    function body(key,p,solid=true,isPlayer=true){
      const last=memory.get(key);
      const elapsed=last?clock-last.t:0;
      let vx=0,vz=0;
      if(elapsed>1e-5&&elapsed<.18){
        const f=Math.min(1/elapsed,4/(Math.sqrt(gap2(p,last))||1e-8));
        vx=damp(last.vx,(p.x-last.x)*f,7,elapsed);vz=damp(last.vz,(p.z-last.z)*f,7,elapsed);
      }
      const q=last??{};
      q.x=p.x;q.z=p.z;q.t=clock;q.vx=vx;q.vz=vz;q.space=solid?undefined:0;q.player=isPlayer&&solid;
      if(!last)memory.set(key,q);
      bodies.push(q);
    }
    if(ground)body(player,player);
    for(const q of friends)if(q!==player&&(q.y??0)<=1.5)body(q,q);
    if(!friends.length)for(const q of players)if(q!==player)body(q,q,false);
    for(const g of guests??[]){
      const root=g.rig?.root;
      // Reserve space before mobile finishes building the new visitor.
      if(g.seated||(!root?.visible&&g.bear==null&&!online))continue;
      const p=root?.visible&&root.position||g.root.position;
      if(gap2(p,camera)<30**2)body(g,p,true,false);
    }
    const here=bayFor(player),near=[];
    for(const unit of team){
      const home=unit.room.i===here;
      if(!home&&gap2(unit.room,camera)>26**2)continue;
      const p=circuit(unit,clock);
      if(!home&&(gap2(p,camera)>18**2||!arcadeSight(camera,p)))continue;
      const traffic=bodies.filter(q=>gap2(q,p)<36||gap2(q,unit)<16);
      const lane=passingLane(p,traffic,null,circuit(unit,clock+horizon),unit);
      approach(unit,p,lane,clock,dt,traffic);
      if(obscuresEntrance(p,camera,door)||gap2(camera,p)<.86**2||ground&&(obscuresPlayer(p,camera,player)||gap2(player,p)<.66**2))continue;
      near.push({unit,p,rank:gap2(camera,p)+(home?0:1000)});
    }
    near.sort((a,b)=>a.rank-b.rank);
    let built=false;
    for(const {unit,p} of near.slice(0,low?2:3)){
      if(!unit.guard){
        if(built)continue;
        unit.guard=makeDoorman(unit.id%2?-1:1,unit.id);
        unit.guard.root.userData.patrol=unit.id;
        scene.add(unit.guard.root);built=true;
      }
      let gaze=p.look,attention=0;
      for(const q of players){
        const d=gap2(q,p);
        if(d>=25)continue;
        const a=atan2(q.x-p.x,q.z-p.z)-p.yaw,angle=atan2(sin(a),cos(a));
        const interest=(1-smoothstep(d,4,25))*(1-smoothstep(Math.abs(angle),1,2.1));
        if(interest<=attention)continue;
        attention=interest;gaze=p.look+(clamp(angle,-.95,.95)-p.look)*interest;
      }
      unit.gaze=damp(unit.gaze??gaze,gaze,7,dt);
      const {root,step}=unit.guard;
      root.visible=true;root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;
      const radio=radios.sample(root,unit.room.i,time,patrolRadio(unit,clock));
      step(clock,0,{speed:p.speed,pivot:p.pivot,distance:unit.stride,look:unit.gaze,attention},radio);
    }
  }
  return {step,hide};
}
