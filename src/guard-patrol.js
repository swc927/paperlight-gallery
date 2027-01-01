import {MathUtils} from 'three';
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
export function passingLane(p,players,readers){
  let best=Infinity,shift=0;
  for(const lane of [0,-.55,.55,-1.1,1.1,-1.65,1.65,-2.15]){
    if(p.r+lane<3.9)continue;
    const x=p.x+p.dx*lane,z=p.z+p.dz*lane;
    let cost=lane*lane;
    for(const q of players)cost+=50*Math.max(0,1.52-(x-q.x)**2-(z-q.z)**2);
    for(const q of readers)cost+=10*Math.max(0,1.16-(x-q.x)**2-(z-q.z)**2);
    if(cost<best){best=cost;shift=lane}
    if(!cost)break;
  }
  return shift;
}

// The circuit describes the destination and the stationary lookout angle.
// Follow the actual displacement around readers, even during a lookout stop.
function approach(unit,p,lane,clock,dt){
  const fresh=unit.last==null||Math.abs(clock-unit.last)>.3;
  unit.last=clock;
  if(fresh){
    unit.lane=lane;
    unit.stride=p.distance;
  }else{
    unit.lane+=clamp(damp(unit.lane,lane,5,dt)-unit.lane,-1.34*dt,1.34*dt);
  }
  p.x+=unit.lane*p.dx;p.z+=unit.lane*p.dz;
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
    p.speed=dt>0?moved/dt:0;
    // Each boot sweeps an arc 18 cm from the centre during a pivot.
    const pivot=.181*Math.abs(turn)*(1-smoothstep(p.speed,0,.44));
    p.pivot=dt>0?pivot/dt:0;
    unit.stride+=moved+pivot;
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
  function hide(){
    for(const unit of team)if(unit.guard)unit.guard.root.visible=false;
  }
  function step(time,dt,camera,player,guests,shared,low,door=null){
    hide();
    const online=shared?.roster;
    const target=online?shared.time:time;
    if(target!=null&&(clock==null||Math.abs(clock-target)>.6))clock=target;
    else{
      clock=(clock??time)+dt;
      if(target!=null)clock=damp(clock,target,4,dt);
    }
    const players=online?.filter(p=>p.wing===wing&&!p.privateSalon&&p.y<1)??[];
    if(!players.length)players.push(player);
    const readers=[];
    for(const g of guests??[])if(!g.seated&&(online||g.rig?.root.visible))readers.push(g.root.position);
    const here=bayFor(player),near=[];
    for(const unit of team){
      const home=unit.room.i===here;
      if(!home&&gap2(unit.room,camera)>26**2)continue;
      const p=circuit(unit,clock);
      if(!home&&(gap2(p,camera)>18**2||!arcadeSight(camera,p)))continue;
      approach(unit,p,passingLane(p,players,readers),clock,dt);
      if(obscuresEntrance(p,camera,door)||gap2(camera,p)<.86**2||obscuresPlayer(p,camera,player)||gap2(player,p)<.66**2)continue;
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
