import {clearSpace,steer} from './crowd.js';

const playerSpace=1.18;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// When two neighbours close a gap, approach the outside shoulder of the
// pair. Steering around each one in turn would keep swapping shoulders.
function bypass(p,x,z,length,traffic,limit,space){
  if(!traffic||traffic.length<2)return;
  let left,right;
  for(const q of traffic){
    const dx=q.x-p.x,dz=q.z-p.z,along=dx*x+dz*z,side=dz*x-dx*z;
    // Keep the opposite neighbour in view until we clear its partner.
    if(along<=0||along>Math.min(2.75,length)||Math.abs(side)>=2*space)continue;
    if(side<0){if(!left||along<left.along)left={q,side,along}}
    else if(!right||along<right.along)right={q,side,along};
  }
  if(!left||!right||gap(left.q,right.q)>=2*space)return;
  // Prefer the shorter detour. Probe the other side if a wall, sofa or
  // third bear occupies that spot.
  for(const flank of (right.side<=-left.side?[right,left]:[left,right])){
    const offset=(flank===right?1:-1)*(space+.24);
    const q={x:flank.q.x-z*offset,z:flank.q.z+x*offset};
    limit(q);
    if((q.x-p.x)*x+(q.z-p.z)*z>0&&traffic.every(other=>gap(other,q)>space+.04))return q;
  }
  // Both sides are closed. Wait just outside the gap.
  if(Math.min(left.along,right.along)<space+.48)return null;
}

// Keep a chosen detour for this tap. The original waypoint (including a
// possible next step up the pool stairs) remains at the end of the detour.
export function walkTarget(p,goal,traffic,dt,limit){
  if(traffic?.some(q=>gap(q,goal)<playerSpace)){
    clearSpace(goal,traffic,playerSpace+.06,limit);
  }
  const d=gap(p,goal);
  if(d<.13)return goal;
  if(!goal.bypass&&traffic?.length>1){
    const q=bypass(p,(goal.x-p.x)/d,(goal.z-p.z)/d,d,traffic,limit,playerSpace);
    if(q===null)return null;
    if(q){
      goal.bypass=true;goal.best=null;
      return Object.assign(goal.clone(),q,{bypass:true,next:goal});
    }
  }
  // An aisle may be closed on both sides. Stop instead of repeatedly
  // attempting the same blocked walk. Count time, not animation frames.
  if(goal.best==null||d<goal.best-.04){goal.best=d;goal.wait=0}
  else if((goal.wait+=dt)>.72)return null;
  return goal;
}

export function playerStep(p,from,traffic,dt,limit,manual,space=playerSpace){
  if(manual&&traffic.length>1){
    const dx=p.x-from.x,dz=p.z-from.z,d=Math.hypot(dx,dz);
    const q=d&&bypass(from,dx/d,dz/d,Infinity,traffic,limit,space);
    if(q===null){p.x=from.x;p.z=from.z}
    else if(q){
      const scale=d/gap(q,from);
      p.x=from.x+(q.x-from.x)*scale;p.z=from.z+(q.z-from.z)*scale;
    }
  }
  return steer(p,from,traffic,space,dt,limit);
}
