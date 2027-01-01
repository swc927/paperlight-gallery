// A stop is a viewing position, not a teleport. The ordinary walking controller
// follows the same paths and collision rules as a tap on the gallery floor.
import {salons,placements,arcadePath,arcadeSight,bayFor} from './arcade-plan.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const vantage=({point:p,normal:n},offset=0)=>({
  x:p.x+4.35*n.x+offset*n.z,z:p.z+4.35*n.z-offset*n.x
});

// The hanging follows each octagon in order. Enter its loop near the visitor
// and choose a direction that leaves the last stop closer to the next arch.
export function tourOrder(from,rooms=salons,frames=placements){
  const start=rooms.reduce((best,r)=>distance(from,r)<distance(from,best)?r:best);
  const route=[];
  let p=from;
  for(let k=0;k<rooms.length;k++){
    const i=(start.i+k)%rooms.length,r=rooms[i],next=rooms[(i+1)%rooms.length];
    const door=r.walls.find(w=>w.neighbor===next.i);
    const works=frames.slice(r.first,r.first+r.count);
    const first=works.reduce((best,f)=>distance(p,vantage(f))<distance(p,vantage(best))?f:best);
    const at=j=>works[(first.i-r.first+j+r.count)%r.count];
    const direction=door&&distance(vantage(at(1)),door)<distance(vantage(at(-1)),door)?-1:1;
    for(let j=0;j<r.count;j++)route.push(at(j*direction));
    p=door||vantage(route.at(-1));
  }
  return route;
}

export function createTour(from){
  const stops=tourOrder(from);
  let index=0,view=0,attempt=0,planned=false;
  return {
    get target(){return stops[index]},
    get number(){return index+1},
    get count(){return stops.length},
    get viewing(){return view>0},
    paused:false,
    // Only plan a new leg on arrival or when traffic stops the existing one.
    step(p,dt,walking){
      if(this.paused||walking||!dt)return;
      const f=this.target;
      if(view>0){
        view-=dt;
        if(view>0)return;
        if(++index===stops.length)return 'done';
        attempt=0;planned=false;
      }else if(distance(p,vantage(f))<(attempt>1?1.95:.55)&&bayFor(p)===f.room&&arcadeSight(p,f.point)){
        view=3.7;
        return;
      }
      // A friend can stand on the preferred spot. Try the two shoulders.
      // Never credit a distant stop or walk through a wall to get there.
      if(planned&&++attempt>5){
        attempt=0;planned=false;this.paused=true;
        return 'blocked';
      }
      const dest=vantage(this.target,[0,1.45,-1.45][attempt%3]);
      planned=true;
      return arcadePath(p,dest);
    }
  };
}
