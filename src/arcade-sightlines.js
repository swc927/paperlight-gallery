// Visible rooms form narrow sightlines through the arches. Keep a wider
// opening than the actual 4.8 m so small mouldings never pop in at an edge.
// The floor's reflected camera shares the eye's XZ position.
import {salons,bayFor} from './arcade-plan.js';

export function visibleSalons(eye){
  if(!eye)return -1;
  let visible=0;
  function visit(i,centre,radius,path){
    visible|=1<<i;
    for(const {door,x,z,nx,nz,neighbor} of salons[i].walls){
      if(!door||(path&(1<<neighbor)))continue;
      const d=(eye.x-x)*nx+(eye.z-z)*nz;
      if(d<0)continue;
      const along=(x-eye.x)*nz-(z-eye.z)*nx;
      const a=Math.atan2(-nz,-nx)-centre;
      const offset=Math.atan2(Math.sin(a),Math.cos(a));
      const lo=Math.max(-radius,offset+Math.atan2(along-2.73,d));
      const hi=Math.min(radius,offset+Math.atan2(along+2.73,d));
      if(lo<=hi)visit(neighbor,centre+(lo+hi)*.5,(hi-lo)*.5,path|(1<<neighbor));
    }
  }
  const i=bayFor(eye);
  visit(i,0,Math.PI*2,1<<i);
  return visible;
}
