import {bendForVisit} from './crowd.js';
import {turnForVisit,walkYaw} from './walk-direction.js';
import {planWall,salonConstrain} from './print-plan.js';
import {clamp} from './world.js';

const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const turn=(a,b,t)=>a+t*Math.atan2(Math.sin(b-a),Math.cos(b-a));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Each visitor has their own run of bays. Leave the centre of each print
// free for the player, and use the same frame centres after every rehang.
function itineraries(frames,count,full){
  const {slots}=planWall(count);
  function side(i,offset,depth){
    const {point,normal}=frames[i];
    return {frame:i,point,x:point.x+normal.x*depth,z:point.z+normal.z*depth+offset};
  }
  function rear(sign){
    // Pick an actual tile on a low row, even when the last row is short.
    const score=p=>Math.hypot(p.x-sign*3.3,p.y-2.1);
    const tile=slots.reduce((a,b)=>score(a)<score(b)?a:b);
    return {frame:'wall',point:{x:tile.x,y:tile.y,z:9.78},x:sign*3.94,z:6.07};
  }
  if(full){
    // Four close readers, three longer views and one rear-wall visitor
    // on each side. Stagger the stops across lanes and keep the aisle open.
    function half(right){
      const sign=right?1:-1,base=right?6:0;
      const read=(i,z,x)=>side(base+i,z-frames[base+i].point.z,Math.abs(frames[base+i].point.x)-x);
      function tile(x,target,y,z){
        const score=p=>Math.hypot(p.x-target*sign,p.y-y);
        const work=slots.reduce((a,b)=>score(a)<score(b)?a:b);
        return {frame:'wall',point:{x:work.x,y:work.y,z:9.78},x:x*sign,z};
      }
      return [
        [read(4,-5.12,4.85),read(5,-7.22,5.14)],
        [read(3,-.96,5.12),read(3,-3.26,4.94)],
        [read(2,1.01,5.07),read(1,3.55,4.81)],
        [read(0,7.38,5.12),read(1,5.35,4.92)],
        [read(5,-6.96,2.51),read(4,-3.59,2.16),read(5,-6.38,2.9),read(3,-3.44,2.39)],
        [read(2,1.48,2.95),read(3,-1.64,2.32),read(2,1.61,2.26),read(3,-1.71,2.83)],
        [read(1,3.42,2.54),tile(2.79,3.52,3.6,5.69),read(2,3.56,2.32),read(0,5.78,2.86)],
        [tile(3.34,3.6,2.7,8.1),tile(2.33,1.6,2.35,8.46)]
      ];
    }
    const l=half(false),r=half(true);
    // Keep the five swappable actors in their familiar opening positions.
    return [l[0],l[1],l[3],r[0],r[2],l[2],r[1],r[3],
      l[4],r[4],l[5],r[5],l[6],r[6],l[7],r[7]];
  }
  return [
    [side(4,-.62,1.85),side(5,.37,2.02)],
    [side(3,-.54,1.76),side(2,-.69,2.06)],
    [side(1,-.75,2.03),rear(-1),side(0,-.57,1.74),side(1,-.46,1.89),side(0,-.73,2.01)],
    [side(10,-.43,2.01),side(11,.42,1.73),side(10,-.65,1.91),side(9,-.62,1.75)],
    [side(8,-.57,1.79),side(7,-.7,1.96),side(6,-.75,1.87),rear(1),side(7,-.58,1.77)]
  ];
}

// Accelerate and brake over a fraction of a stride. Between them distance
// advances linearly, so the rig's foot contact follows the measured speed.
const ramp=.36,pivot=.94,overlap=.2;
function progress(t,duration){
  if(t<=0)return 0;
  if(t>=duration)return 1;
  const scale=duration-ramp;
  if(t<ramp)return t*t/(2*ramp*scale);
  if(t>duration-ramp)return 1-(duration-t)**2/(2*ramp*scale);
  return (t-ramp/2)/scale;
}

// Bow around a player lingering on a route. Keep the same passing side
// through the encounter, then ease back to the original path.
function avoid(p,prev,player,dt,person){
  // Step across the direction of approach. In particular a player coming
  // straight from the aisle should never push a waiting visitor into the wall.
  if(gap(p,player)>=2)person.pass=null;
  else{
    person.pass??=Math.abs(p.x-player.x)>Math.abs(p.z-player.z)?'z':'x';
    const axis=person.pass,along=axis==='x'?'z':'x';
    const width=1.08*(1-ease(Math.abs(p[along]-player[along])/2));
    if(Math.abs(p[axis]-player[axis])<width){
      let side=Math.sign(prev[axis]-player[axis])||1;
      if(axis==='x'&&Math.abs(player.x)>4.92)side=-Math.sign(player.x);
      if(axis==='z'&&player.z< -6.8)side=1;
      p[axis]=player[axis]+side*width;
    }
  }
  const distance=gap(prev,p);
  if(distance>dt*1.82){
    const k=1.82*dt/distance;
    p.x=prev.x+(p.x-prev.x)*k;
    p.z=prev.z+(p.z-prev.z)*k;
  }
  const d=gap(p,player);
  if(d<1){
    // The player may also run directly into a visitor.
    p.x=player.x+(d?(p.x-player.x)/d:-Math.sign(p.x));
    p.z=player.z+(d?(p.z-player.z)/d:0);
  }
  salonConstrain(p,.5);
}

// A passing player can push two readers into the same space. Resolve
// neighbours together after steering. Never displace a real player.
function clearSpace(people,user,friends,dt){
  function separate(a,b,space,movable){
    const dx=a.x-b.x,dz=a.z-b.z;
    if(dx*dx+dz*dz>=space*space)return false;
    const d=Math.hypot(dx,dz),shift=(space-d)*(movable ? .5 : 1);
    const x=d?dx/d:-Math.sign(a.x)||1,z=d?dz/d:0;
    a.x+=x*shift;a.z+=z*shift;
    if(movable){b.x-=x*shift;b.z-=z*shift}
    else{
      // When the player closes the gap to a wall, sidestep along it.
      const tx=a.x,tz=a.z;
      salonConstrain(a,.5);
      if(a.x!==tx||a.z!==tz){
        const along=a.x!==tx?'z':'x',across=along==='x'?'z':'x';
        const reach=Math.sqrt(Math.max(0,space*space-(a[across]-b[across])**2));
        const side=Math.sign(a[along]-b[along])||1;
        a[along]=b[along]+side*reach;
        salonConstrain(a,.5);
        if(gap(a,b)<space-.001)a[along]=b[along]-side*reach;
      }
    }
    return true;
  }
  for(let pass=0;pass<8;pass++){
    let changed=false;
    for(let i=0;i<people.length;i++){
      const a=people[i].actor.root.position;
      for(let j=0;j<i;j++){
        if(separate(a,people[j].actor.root.position,1.28,true))changed=true;
      }
      for(const friend of friends)if(separate(a,friend,1.12,false))changed=true;
      if(separate(a,user,1.12,false))changed=true;
      salonConstrain(a,.5);
    }
    if(!changed)break;
  }
  for(const {actor,visit,before,idle} of people){
    // A later neighbour can move this reader on the last solver pass.
    salonConstrain(actor.root.position,.5);
    const d=gap(actor.root.position,before);
    actor.speed=dt&&d>1e-6?Math.min(2.4,d/dt):0;
    const {position:p,rotation}=actor.root;
    if(dt)rotation.y=walkYaw(rotation.y,p.x-before.x,p.z-before.z,dt,idle);
    if(actor.speed)visit.phase='walk';
    else if(visit.phase==='view'&&Math.abs(turn(rotation.y,angle(p,visit.target),1)-rotation.y)>.01)visit.phase='turn';
  }
}

export function makeVisitorRoutes(frames,printCount=90,full=false){
  const paths=itineraries(frames,printCount,full);
  // Several guests are already in motion when the visitor walks in.
  const delays=full?[4.2,.7,1.85,5.65,2.56,3.12,-1.91,4.73,-1.25,1.06,3.95,-2.6,-1.8,5,-.35,2.12]
    :[9.45,3.45,12.45,6.45,.45];
  const people=paths.map(()=>({visit:{},before:{}}));
  const walkers=[],players=[],goal={};
  let time=0,previousPlayer;
  function update(dt,actors,player,initial,friends=[]){
    const user=actors[player].root.position;
    if(full){
      for(let i=0;i<people.length;i++)walkers[i]=actors[people[i].id].root.position;
      players.length=0;players.push(user,...friends);
    }
    for(let k=0;k<paths.length;k++){
      const {id,visit}=people[k],actor=actors[id],{position:p,rotation}=actor.root;
      if(full){
        people[k].actor=actor;
        people[k].before.x=p.x;people[k].before.z=p.z;
      }
      const period=full?17.5+((k*7)%11)*.45:15;
      const route=paths[k],leg=Math.max(0,Math.floor((time-delays[k])/period));
      const from=route[leg%route.length],to=route[(leg+1)%route.length];
      const age=time-delays[k]-period*leg,t=age-pivot+overlap;
      const pace=full ? .98+.055*((k*3)%7):1.35+.04*(k%3);
      const duration=gap(from,to)/pace+ramp;
      const u=progress(t,duration),leave=ease(age/pivot),arrive=ease((t-duration+overlap)/pivot);
      const next={x:from.x+(to.x-from.x)*u,z:from.z+(to.z-from.z)*u};
      if(full){
        // A soft arc on each crossing gives the viewer a changing angle.
        next.x+=Math.sign(next.x)*.15*Math.sin(Math.PI*u)*(k%2?1:-1);
      }
      const dest=actor.encounter;
      if(dest?.x!=null){next.x=dest.x;next.z=dest.z}
      const preTurn=full&&!initial?turnForVisit(actor,next.x-p.x,next.z-p.z,dt):null;
      if(preTurn!=null){next.x=p.x;next.z=p.z}
      if(!initial){
        goal.x=next.x;goal.z=next.z;
        avoid(next,p,user,dt,people[k]);
        if(full)bendForVisit(next,p,goal,dt,walkers,1.28,players,1.12);
      }
      const distance=gap(p,next);
      actor.speed=dt&&distance>1e-8?Math.min(1.82,distance/dt):0;
      const stop=u<.5?from:to,attention=1-leave+arrive;
      const travel=distance>1e-8&&!initial?angle(p,next):angle(from,to);
      const heading=dest?.look?angle(next,dest.look):turn(angle(next,stop.point),travel,1-attention);
      const delta=turn(rotation.y,heading,1)-rotation.y;
      const idle=preTurn??(rotation.y+clamp(delta,-5*dt,5*dt));
      if(initial)rotation.y=heading;
      else if(full)people[k].idle=idle;
      else rotation.y=idle;
      p.x=next.x;p.y=0;p.z=next.z;
      visit.phase=actor.speed>0?'walk':attention===1?'view':'turn';
      visit.frame=stop.frame;
      visit.target=stop.point;
      visit.tilt=attention*Math.atan2(stop.point.y-actor.height+.3,gap(p,stop.point));
      visit.lookX=.075*attention*Math.sin(1.25*time+2.4*k);
      visit.lookY=clamp(.78*visit.tilt,-.2,.34);
      if(full){
        const scan=Math.sin(.93*time+4.1*k);
        visit.lookX+=.14*attention*scan;
        visit.tilt+=.048*attention*Math.cos(1.38*time+2*k);
      }
      if(dest)visit.lookX=visit.lookY=visit.tilt=0;
      actor.visit=visit;
    }
    if(full&&(dt||initial))clearSpace(people,user,friends,dt);
  }
  return {
    count:paths.length,
    place(actors,player){
      // switchTo exchanges roots. Give the former player precisely the
      // route of their replacement, preserving the other four visitors.
      const initial=previousPlayer===undefined;
      for(let k=0;k<people.length;k++){
        if(initial)people[k].id=k<player?k:k+1;
        else if(people[k].id===player)people[k].id=previousPlayer;
      }
      previousPlayer=player;
      actors[player].visit=null;
      update(0,actors,player,initial);
    },
    step(dt,actors,player,friends){
      time+=dt;
      update(dt,actors,player,false,friends);
    }
  };
}
