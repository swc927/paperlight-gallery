// All seats, tables and bar counters stay in their original drawing batches.
// Test the pointer against the small interaction volumes in this salon only.
import {Vector3} from 'three';

export const isSeated=pose=>pose==='sit'||pose==='sitCoffee'||pose==='sitTea';

const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
export function freeSeat(seats,site,origin,friends,wing,after=null){
  // The centre café stool is reserved even if its reader is culled.
  const available=s=>s.room===site&&!s.reserved&&!friends.some(f=>
    f.wing===wing&&!f.privateSalon&&isSeated(f.pose)&&distance2(s.eye,f)<.82**2);
  if(after){
    const start=seats.indexOf(after);
    for(let i=1;i<seats.length;i++){
      const next=seats[(start+i)%seats.length];
      if(available(next))return next;
    }
    return;
  }
  let chosen,closest=Infinity;
  for(const seat of seats){
    if(!available(seat))continue;
    const d=distance2(origin,seat.eye);
    if(d<closest){closest=d;chosen=seat}
  }
  return chosen;
}

// Project the ray into an ellipsoid aligned with each seat. Stop at the
// nearest plausible hit, and never accept a tap through an artwork.
const offset=new Vector3(),direction=new Vector3();
export function furnitureHit(ray,room,site,limit=Infinity){
  let hit;
  function check(item){
    if(item.room!==site)return;
    const {eye,yaw,width,height,depth,level}=item;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    const local=(out,x,y,z)=>out.set((c*x-s*z)/width,y/height,(s*x+c*z)/depth);
    local(offset,ray.origin.x-eye.x,ray.origin.y-level,ray.origin.z-eye.z);
    local(direction,ray.direction.x,ray.direction.y,ray.direction.z);
    const a=direction.lengthSq(),b=direction.dot(offset);
    const d=b*b-a*(offset.lengthSq()-1);
    if(d<0)return;
    const t=(-b-Math.sqrt(d))/a;
    if(t>0&&t<limit){limit=t;hit=item}
  }
  for(const s of room.seats)check(s);
  for(const s of room.service)check(s);
  return hit;
}
