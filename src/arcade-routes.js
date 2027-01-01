import {bendStep} from './crowd.js';
import {turnForVisit,walkYaw} from './walk-direction.js';
import {salons,placements,readersFor,salonReadersFor,arcadeConstrain,bayFor} from './arcade-plan.js';
import {clamp} from './world.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const inner=4.1,outer=8.5;

// Follow the physical hanging, including any filled corners, independent of
// catalogue order. The second ring walks the other way past the lounge.
function tour(room,frames,perRoom,count){
  const direction=room.i%2?-1:1;
  const stops=frames.filter(box=>box.room===room.i)
    .map(({i,point})=>({frame:i,point,angle:facing(room,point)}))
    .sort((a,b)=>direction*(a.angle-b.angle));
  const people=Array.from({length:count},(_,k)=>{
    const innerLane=k>=perRoom;
    const seed=room.i*12+k,pace=(innerLane?.85:1.04)+.049*((seed*5)%8);
    // Enough separation for a pause at the closer pairs of pictures.
    const route=(innerLane?stops.slice().reverse():stops).map((stop,j)=>({
      ...stop,angle:stop.angle+.03*Math.sin(2.7*j+seed),
      radius:(innerLane?5.12:7.43)+(innerLane?.16:.42)*Math.cos(1.8*j+seed*3.5)
    }));
    for(const [j,a] of route.entries()){
      const b=route[(j+1)%route.length];
      a.arc=delta(a.angle,b.angle);
      a.dr=b.radius-a.radius;
      a.bow=(innerLane?.11:.28)*Math.sin(seed*3.1+2.3*j);
      a.duration=.38+Math.hypot(a.arc*(a.radius+b.radius)/2,a.dr)/pace;
    }
    const phase=innerLane?(k-perRoom+.4)/(count-perRoom):k/perRoom;
    return {route,seed,offset:phase*route.length+room.i*.763+.11*Math.sin(seed*2.16),
      before:{},goal:{},visit:{}};
  });
  return {room,people,nearby:[],walkers:[],period:18.5+.48*(room.i*4%7)};
}

// Smooth acceleration and braking, with a steady pace in the middle.
function stride(t,length){
  const ramp=.38;
  if(t<=0)return 0;
  if(t>=length)return 1;
  const d=length-ramp;
  if(t<ramp)return t*t/(2*ramp*d);
  if(t>length-ramp)return 1-(length-t)**2/(2*ramp*d);
  return (t-ramp/2)/d;
}

function aim(s,group,time){
  const {room,period}=group,{route,seed,goal}=s;
  const leg=time/period+s.offset+.028*Math.sin(time*.175+seed);
  const j=Math.floor(leg)%route.length,a=route[j],b=route[(j+1)%route.length];
  const t=(leg%1)*period-.66,u=stride(t,a.duration);
  const theta=a.angle+u*a.arc,r=a.radius+u*a.dr+a.bow*Math.sin(Math.PI*u);
  const x=Math.sin(theta),z=Math.cos(theta);
  goal.x=room.x+x*r;goal.z=room.z+z*r;
  s.heading=theta+Math.atan2(r*a.arc,a.dr+Math.PI*a.bow*Math.cos(Math.PI*u));
  s.stop=u<.5?a:b;
  s.attention=1-smooth((t+.66)/.83)+smooth((t-a.duration+.17)/.83);

  // Bow around people watching a print. Pick the inner lane unless they
  // stand closer to the lounge, in which case leave room on the outside.
  for(const other of group.nearby){
    const dx=other.x-goal.x,dz=other.z-goal.z;
    if(dx*dx+dz*dz>5.29)continue;
    const across=x*dx+z*dz,along=z*dx-x*dz;
    const width=1.45*(1-smooth(Math.abs(along)/2.3));
    if(Math.abs(across)>=width)continue;
    const shift=across+(distance(other,room)<6.75?width:-width);
    goal.x+=x*shift;goal.z+=z*shift;
  }
}

// Even when crowded, leave the upholstered island and every doorway clear.
// When pressed against the edge, sidestep to the nearest point on the ring
// that still clears the player, instead of crossing a wall or moving them.
function limit(p,room,other,space){
  const dx=p.x-room.x,dz=p.z-room.z,r2=dx*dx+dz*dz;
  if(r2>=inner*inner&&r2<=outer*outer)return;
  const r=r2<inner*inner?inner:outer;
  if(other){
    const d=distance(room,other),x=(other.x-room.x)/d,z=(other.z-room.z)/d;
    const along=(r*r+d*d-space*space)/(2*d);
    const side=(dx*z-dz*x<0?-1:1)*Math.sqrt(Math.max(0,r*r-along*along));
    p.x=room.x+x*along+z*side;p.z=room.z+z*along-x*side;
  }else{
    const k=r/Math.sqrt(r2);
    p.x=room.x+k*dx;p.z=room.z+k*dz;
  }
  arcadeConstrain(p,.5);
}

function separate(a,b,room,both=false){
  const dx=a.x-b.x,dz=a.z-b.z,space=both?1.37:1.18;
  if(dx*dx+dz*dz>=space*space-1e-7)return false;
  const d=Math.hypot(dx,dz),step=(space-d)*(both?.5:1);
  const x=d?dx/d:1,z=d?dz/d:0;
  a.x+=x*step;a.z+=z*step;
  if(both){
    b.x-=x*step;b.z-=z*step;
    limit(a,room);limit(b,room);
  }else limit(a,room,b,space);
  return true;
}

function move(group,actors,time,dt,initial){
  const {room,people,nearby,walkers}=group;
  // Only the occupied salon needs to steer around unscheduled crossings.
  // One short list per room, shared with the headless host simulation.
  if(nearby.length)for(let i=0;i<people.length;i++)walkers[i]=actors[people[i].id].root.position;
  for(const s of people){
    const p=s.p=actors[s.id].root.position,{goal,before}=s;
    before.x=p.x;before.z=p.z;
    aim(s,group,time);
    const dest=actors[s.id].encounter;
    if(dest?.x!=null){goal.x=dest.x;goal.z=dest.z}
    // Cap the return to a route after stepping around a player.
    s.pivot=initial?null:turnForVisit(actors[s.id],goal.x-p.x,goal.z-p.z,dt);
    const k=initial?1:s.pivot!=null?0:Math.min(1,dt*1.95/(distance(p,goal)||1e-9));
    p.x+=(goal.x-p.x)*k;p.y=0;p.z+=(goal.z-p.z)*k;
    if(nearby.length&&!initial&&k){
      bendStep(p,before,walkers,1.37,dt);
      if(dest) bendStep(p,before,nearby,1.18,dt);
    }
    limit(p,room);
  }
  // Up to twelve readers per room. Check at most 66 pairs locally, never every spectator
  // against the entire gallery. Only repeat when a collision actually moved one.
  for(let pass=0;pass<16;pass++){
    let changed=false;
    for(let i=0;i<people.length;i++){
      const p=people[i].p;
      for(let j=0;j<i;j++)if(separate(p,people[j].p,room,true))changed=true;
      for(const q of nearby)if(separate(p,q,room))changed=true;
    }
    if(!changed)break;
  }
  for(const s of people){
    const {p,visit,stop,attention,before,seed}=s,actor=actors[s.id],rotation=actor.root.rotation;
    const moved=distance(p,before);
    actor.speed=dt&&moved>1e-6?Math.min(2.4,moved/dt):0;
    const travel=actor.speed?facing(before,p):s.heading,look=facing(p,stop.point);
    const yaw=actor.encounter?.look?facing(p,actor.encounter.look):look+(1-attention)*delta(look,travel);
    const idle=s.pivot??(rotation.y+clamp(delta(rotation.y,yaw),-5*dt,5*dt));
    rotation.y=initial?yaw:walkYaw(rotation.y,p.x-before.x,p.z-before.z,dt,idle);
    visit.frame=stop.frame;
    visit.target=stop.point;
    visit.phase=actor.speed?'walk':s.pivot==null&&attention===1&&Math.abs(delta(rotation.y,look))<.01?'view':'turn';
    visit.tilt=attention*Math.atan2(stop.point.y-actor.height+.3,distance(p,stop.point));
    visit.lookX=attention*(.115*Math.sin(.89*time+2.7*seed)+.05*Math.cos(1.4*time+seed));
    visit.lookY=clamp(.78*visit.tilt+.045*attention*Math.sin(1.2*time+seed),-.2,.34);
    if(actor.encounter)visit.lookX=visit.lookY=visit.tilt=0;
    actor.visit=visit;
  }
}

export function makeArcadeRoutes(frames=placements,cast=frames.length){
  const perRoom=readersFor(frames.length,cast);
  const counts=salonReadersFor(frames.length,cast);
  const groups=salons.map(room=>tour(room,frames,perRoom,counts[room.i]));
  const readers=groups.flatMap(group=>group.people);
  let previousPlayer,time=0;
  function update(dt,actors,player,initial,friends=[],controlled=-1){
    const user=actors[player].root.position;
    for(const g of groups)g.nearby.length=0;
    if(!(user.y>1.5))groups[bayFor(user)].nearby.push(user);
    for(const f of friends)if(!(f.y>1.5))groups[bayFor(f)].nearby.push(f);
    // Leave the current room to the host while it is streaming positions.
    for(const g of groups)if(g!==groups[controlled])move(g,actors,time,dt,initial);
  }
  return {
    count:readers.length,
    place(actors,player){
      const initial=previousPlayer===undefined;
      for(const [k,s] of readers.entries()){
        if(initial)s.id=k<player?k:k+1;
        else if(s.id===player)s.id=previousPlayer;
      }
      previousPlayer=player;
      actors[player].visit=null;
      update(0,actors,player,initial);
    },
    step(dt,actors,player,friends,controlled){
      if(!dt)return;
      time+=dt;
      update(dt,actors,player,false,friends,controlled);
    }
  };
}
