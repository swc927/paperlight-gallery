import {clamp} from './world.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const sections=15,visible=8,span=10.8;
const limit=p=>{
  p.x=clamp(p.x,-5.98,5.98);
  p.z=clamp(p.z,-161.24,-.76);
};

// One reader per wall for each group of three pictures. Read the middle
// picture from a different distance on the way back. No return-leg jumps.
function itinerary(frames,section,side){
  return [0,1,2,1].map((offset,j)=>{
    const frame=45*side+3*section+offset,point=frames[frame].point;
    const seed=section*4.7+side*2.3+j*1.92;
    const depth=2.66+.67*Math.sin(seed);
    return {frame,point,x:point.x-Math.sign(point.x)*depth,z:point.z+.54*Math.cos(seed*1.7)};
  });
}

// Ease into and out of each stride, with a constant pace between the ramps.
function stride(t,length){
  const ramp=.38;
  if(t<=0)return 0;
  if(t>=length)return 1;
  const d=length-ramp;
  if(t<ramp)return t*t/(2*ramp*d);
  if(t>length-ramp)return 1-(length-t)**2/(2*ramp*d);
  return (t-ramp/2)/d;
}

// Keep a passing side until clear of the nearest person. A player arriving
// from the aisle should make the reader step along the wall, not through it.
function steer(s,p,player,friends,dt){
  const q=s.goal;
  let near=player;
  for(const f of friends)if(distance(q,f)<distance(q,near))near=f;
  if(distance(q,near)>2.1)s.axis=null;
  else{
    if(!s.axis){
      const axis=s.axis=Math.abs(p.x-near.x)>Math.abs(p.z-near.z)?'z':'x';
      s.sign=Math.sign(p[axis]-near[axis])||1;
      if(axis==='x'&&Math.abs(near.x)>4.6)s.sign=-Math.sign(near.x);
      if(axis==='z'&&near.z>-2.1)s.sign=-1;
      if(axis==='z'&&near.z< -159.9)s.sign=1;
    }
    const axis=s.axis,along=axis==='x'?'z':'x';
    const room=1.29*(1-smooth(Math.abs(q[along]-near[along])/2.1));
    if(Math.abs(q[axis]-near[axis])<room)q[axis]=near[axis]+room*s.sign;
  }
  const k=Math.min(1,dt*1.92/(distance(p,q)||1e-9));
  p.x+=(q.x-p.x)*k;p.z+=(q.z-p.z)*k;
  limit(p);
}

// Resolve a direct collision after steering. Only spectators can be moved.
function separate(a,b,both=false){
  const dx=a.x-b.x,dz=a.z-b.z,r=both?1.36:1.15;
  if(dx*dx+dz*dz>=r*r-1e-7)return false;
  const d=Math.hypot(dx,dz),k=(r-d)*(both?.5:1);
  const x=d?dx/d:-Math.sign(a.x)||1,z=d?dz/d:0;
  a.x+=x*k;a.z+=z*k;
  if(both){b.x-=x*k;b.z-=z*k;limit(b)}
  const beforeX=a.x,beforeZ=a.z;
  limit(a);
  if(!both&&(a.x!==beforeX||a.z!==beforeZ)){
    const axis=a.x!==beforeX?'z':'x',other=axis==='x'?'z':'x';
    const reach=Math.sqrt(Math.max(0,r*r-(a[other]-b[other])**2));
    const side=Math.sign(a[axis]-b[axis])||1;
    a[axis]=b[axis]+side*reach;limit(a);
    if(distance(a,b)<r-.001){a[axis]=b[axis]-side*reach;limit(a)}
  }
  return true;
}

export function makeArcadeRoutes(frames){
  const paths=Array.from({length:sections*2},(_,i)=>itinerary(frames,i>>1,i%2));
  const readers=Array.from({length:visible*2},(_,i)=>({
    pair:i>>1,side:i%2,visit:{},goal:{},before:{},
    period:9.12+.21*(i*7%11),pace:1.04+.045*(i*5%7),
    offset:(1.78+i*1.493)%4
  }));
  let previousPlayer,time=0;
  function update(dt,actors,player,friends=[]){
    const user=actors[player].root.position;
    // Wrap just the pair at the far edge. A boundary lies 43.2 m from
    // each section centre, so both stops are beyond the 36 m fog cutoff.
    const first=clamp(Math.round(-user.z/span-visible/2),0,sections-visible);
    for(const s of readers){
      const section=s.pair+(s.pair<first?visible:0);
      const route=paths[section*2+s.side];
      const leg=time/s.period+s.offset,j=Math.floor(leg)%4;
      const from=route[j],to=route[(j+1)%4];
      const t=(leg%1)*s.period-.64,length=distance(from,to)/s.pace+.38;
      const u=stride(t,length);
      const q=s.goal,p=s.p=actors[s.id].root.position;
      s.before.x=p.x;s.before.z=p.z;
      q.x=from.x+(to.x-from.x)*u+.21*Math.sin(Math.PI*u)*(s.side?1:-1);
      q.z=from.z+(to.z-from.z)*u;
      s.stop=u<.5?from:to;
      s.heading=facing(from,to);
      s.attention=1-smooth((t+.64)/.81)+smooth((t-length+.17)/.81);
      s.placed=s.section!==section;
      s.section=section;
      if(s.placed){s.axis=null;p.x=q.x;p.z=q.z}
      else if(dt)steer(s,p,user,friends,dt);
      p.y=0;
    }
    for(let pass=0;pass<18;pass++){
      let changed=false;
      for(let i=0;i<readers.length;i++){
        const {p}=readers[i];
        for(let j=0;j<i;j++)if(separate(p,readers[j].p,true))changed=true;
        for(const f of friends)if(separate(p,f))changed=true;
        if(separate(p,user))changed=true;
      }
      if(!changed)break;
    }
    for(const [i,s] of readers.entries()){
      const {p,visit,stop,attention,before}=s,actor=actors[s.id],rotation=actor.root.rotation;
      const moved=distance(p,before);
      actor.speed=dt&&!s.placed&&moved>1e-6?Math.min(2.4,moved/dt):0;
      const travel=actor.speed?facing(before,p):s.heading,look=facing(p,stop.point);
      const yaw=look+(1-attention)*delta(look,travel);
      rotation.y=s.placed?yaw:rotation.y+clamp(delta(rotation.y,yaw),-5*dt,5*dt);
      visit.frame=stop.frame;
      visit.phase=actor.speed?'walk':attention===1&&Math.abs(delta(rotation.y,look))<.01?'view':'turn';
      visit.tilt=attention*Math.atan2(stop.point.y-actor.height+.3,distance(p,stop.point));
      visit.lookX=attention*(.115*Math.sin(.89*time+2.7*i)+.05*Math.cos(1.4*time+i));
      visit.lookY=clamp(.78*visit.tilt+.045*attention*Math.sin(1.2*time+i),-.2,.34);
      actor.visit=visit;
    }
  }
  return {
    count:readers.length,
    place(actors,player){
      for(const [k,s] of readers.entries()){
        if(previousPlayer===undefined)s.id=k<player?k:k+1;
        else if(s.id===player)s.id=previousPlayer;
      }
      previousPlayer=player;
      actors[player].visit=null;
      update(0,actors,player);
    },
    step(dt,actors,player,friends){
      if(!dt)return;
      time+=dt;
      update(dt,actors,player,friends);
    }
  };
}
