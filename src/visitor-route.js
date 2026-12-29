import {planWall,salonConstrain} from './print-plan.js';
import {clamp} from './world.js';

const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const turn=(a,b,t)=>a+t*Math.atan2(Math.sin(b-a),Math.cos(b-a));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Each visitor has their own run of bays. Leave the centre of each print
// free for the player, and use the same frame centres after every rehang.
function itineraries(frames,count){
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

export function makeVisitorRoutes(frames,printCount=90){
  const paths=itineraries(frames,printCount);
  const delays=[9.45,3.45,12.45,6.45,.45],period=15;
  const people=paths.map(()=>({visit:{}}));
  let time=0,previousPlayer;
  function update(dt,actors,player,initial){
    const user=actors[player].root.position;
    for(let k=0;k<paths.length;k++){
      const {id,visit}=people[k],actor=actors[id],{position:p,rotation}=actor.root;
      const route=paths[k],leg=Math.max(0,Math.floor((time-delays[k])/period));
      const from=route[leg%route.length],to=route[(leg+1)%route.length];
      const age=time-delays[k]-period*leg,t=age-pivot+overlap;
      const duration=gap(from,to)/(1.35+.04*(k%3))+ramp;
      const u=progress(t,duration),leave=ease(age/pivot),arrive=ease((t-duration+overlap)/pivot);
      const next={x:from.x+(to.x-from.x)*u,z:from.z+(to.z-from.z)*u};
      if(!initial)avoid(next,p,user,dt,people[k]);
      const distance=gap(p,next);
      actor.speed=dt&&distance>1e-8?Math.min(1.82,distance/dt):0;
      const stop=u<.5?from:to,attention=1-leave+arrive;
      const travel=distance>1e-8&&!initial?angle(p,next):angle(from,to);
      const heading=turn(angle(next,stop.point),travel,1-attention);
      const delta=turn(rotation.y,heading,1)-rotation.y;
      rotation.y=initial?heading:rotation.y+clamp(delta,-5*dt,5*dt);
      p.x=next.x;p.y=0;p.z=next.z;
      visit.phase=actor.speed>0?'walk':attention===1?'view':'turn';
      visit.frame=stop.frame;
      visit.tilt=attention*Math.atan2(stop.point.y-actor.height+.3,gap(p,stop.point));
      visit.lookX=.075*attention*Math.sin(1.25*time+2.4*k);
      visit.lookY=clamp(.78*visit.tilt,-.2,.34);
      actor.visit=visit;
    }
  }
  return {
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
    step(dt,actors,player){
      time+=dt;
      update(dt,actors,player,false);
    }
  };
}
