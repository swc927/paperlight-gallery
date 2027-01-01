// Work in floor coordinates. A walker owns its next position, never the
// other person's pose. This also works with read-only network samples.
export function bendStep(p,from,obstacles,space,dt){
  const dx=p.x-from.x,dz=p.z-from.z,len=Math.hypot(dx,dz);
  if(dt>0&&len>1e-6&&len<.65){
    const x=dx/len,z=dz/len;
    // Look a fraction of a second ahead. A direct meeting sends both
    // walkers to their own right. Otherwise keep the nearer passing side.
    let turn=0,strength=0;
    const reach=Math.min(1.22,.32*len/dt);
    for(const q of obstacles){
      if(q===p||q===from)continue;
      // Both walkers can advance in the same frame. Allow a little extra
      // turning room at low frame rates before enforcing the hard limit.
      const u=q.x-from.x,v=q.z-from.z,r=(q.space??space)+Math.min(.04,len*.2);
      const ahead=u*x+v*z,across=v*x-u*z;
      if(ahead<=0||ahead>r+reach||Math.abs(across)>=r)continue;
      const d=Math.hypot(u,v);
      const weight=Math.min(1,(r+reach-d)/reach);
      if(weight<=strength)continue;
      const correction=Math.asin(Math.min(1,r/d))-Math.atan2(Math.abs(across),ahead);
      if(correction<=0)continue;
      strength=weight;
      turn=(across>1e-5?-1:1)*correction*weight;
    }
    if(turn){
      const a=Math.cos(turn),b=Math.sin(turn);
      p.x=from.x+dx*a-dz*b;p.z=from.z+dz*a+dx*b;
    }
  }
  return len;
}

// Save tangent steering for an open pass. Beside two bodies the nearest
// shoulder can change every frame. At an occupied stop there is no way
// through. In both cases let the separation pass settle the last step.
export function bendForVisit(p,from,goal,dt,walkers,space,players,clearance){
  if(!dt||p.x===from.x&&p.z===from.z)return;
  let near;
  for(let i=0;i<(players?2:1);i++){
    const bodies=i?players:walkers,r=i?clearance:space;
    for(const q of bodies){
      if(q===p||q===from)continue;
      if((from.x-q.x)**2+(from.z-q.z)**2>(r+.65)**2)continue;
      if(near||(goal.x-q.x)**2+(goal.z-q.z)**2<(r+.04)**2)return;
      near=bodies;
    }
  }
  if(near)bendStep(p,from,near,near===players?clearance:space,dt);
}

export function steer(p,from,obstacles,space,dt,constrain,goal){
  let len;
  if(goal){
    len=Math.hypot(p.x-from.x,p.z-from.z);
    bendForVisit(p,from,goal,dt,obstacles,space);
  }else len=bendStep(p,from,obstacles,space,dt);
  clearSpace(p,obstacles,space,constrain);
  // In a bottleneck it is better to wait one step than jump over a
  // neighbour. Only wait if the old spot is still free.
  if(len<.65&&(p.x-from.x)**2+(p.z-from.z)**2>(len+.006)**2&&
    obstacles.every(q=>(from.x-q.x)**2+(from.z-q.z)**2>=(q.space??space)**2-1e-7)){
    p.x=from.x;p.z=from.z;
  }
  return p;
}

// Re-check after interpolation or a wall slide. Return immediately in
// clear space. Extra passes are needed only in a cluster or a tight corner.
export function clearSpace(p,obstacles,space,constrain){
  if(constrain)constrain(p);
  for(let pass=0;pass<5;pass++){
    let hit=null;
    for(const q of obstacles){
      const dx=p.x-q.x,dz=p.z-q.z,r=q.space??space;
      if(dx*dx+dz*dz>=r*r-1e-7)continue;
      const d=Math.hypot(dx,dz);
      p.x=q.x+(d?dx*r/d:r);
      p.z=q.z+(d?dz*r/d:0);
      if(constrain)constrain(p);
      hit=q;
    }
    if(!hit)break;
    if(pass===4&&obstacles.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<(q.space??space)**2-1e-7)){
      // At the wall, radial separation can send us straight back into
      // the same neighbour. Try short arcs either side, nearest first.
      const a=Math.atan2(p.z-hit.z,p.x-hit.x),r=hit.space??space;
      const candidate={x:0,z:0};
      for(let i=1;i<=32;i++){
        const angle=a+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/16;
        candidate.x=hit.x+r*Math.cos(angle);candidate.z=hit.z+r*Math.sin(angle);
        if(constrain)constrain(candidate);
        if(obstacles.every(q=>(candidate.x-q.x)**2+(candidate.z-q.z)**2>=(q.space??space)**2-1e-7)){
          p.x=candidate.x;p.z=candidate.z;break;
        }
      }
    }
  }
  return p;
}
