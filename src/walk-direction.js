// The noses and toes point along local +Z. Use the shortest turn even
// when a heading crosses the -pi / +pi boundary.
const arc=a=>Math.atan2(Math.sin(a),Math.cos(a));
const limit=(n,r)=>Math.max(-r,Math.min(r,n));

// Visitors can wait for a pivot before stepping towards a new destination.
// This is separate from viewing a painting or greeting a companion.
export function pivotFirst(yaw,dx,dz,dt){
  if(!dt||dx*dx+dz*dz<1e-10)return null;
  const error=arc(Math.atan2(dx,dz)-yaw);
  return Math.abs(error)>1?yaw+limit(error,dt*6.8):null;
}

// Follow actual displacement after walls, neighbours and network smoothing.
// A sudden correction can demand a bigger turn than the normal easing rate.
// Keep the step in front of the body without forcing a long spin.
export function walkYaw(yaw,dx,dz,dt,atRest){
  if(!dt)return yaw;
  if(dx*dx+dz*dz<=(dt*.035)**2)return atRest;
  const error=arc(Math.atan2(dx,dz)-yaw);
  return yaw+error-limit(error*Math.exp(-dt*16),1);
}

// Pivot once on leaving or rejoining the regular route. Reissuing a pivot
// for every collision correction can make two neighbours turn in a loop.
export function turnForVisit(actor,dx,dz,dt){
  if(!dt)return null;
  const goal=actor.encounter?.x!=null?actor.encounter:null;
  if(!actor.pivoting&&(actor.walkGoal??null)===goal)return null;
  actor.walkGoal=goal;
  const yaw=pivotFirst(actor.root.rotation.y,dx,dz,dt);
  actor.pivoting=yaw!=null;
  return yaw;
}
