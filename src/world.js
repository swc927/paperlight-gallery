export const names = ['Rin', 'Kai', 'Yuna', 'Haru', 'Sora', 'Rei'];
export const roles = ['Illustrator', 'Field recordist', 'Night sky painter', 'Sculptor', 'Photographer', 'Ink artist'];
export const titles = ['A Star in Spring','The Sound of Blue','Moth to Moon','Paper Flight','Sunlight on Film','A Thread of Red'];
export const colours = ['#ef6777','#3876bf','#8962bf','#c47239','#269c95','#b64457'];
export const H = 5.7, X = 5.25, Z = 6.35, cut = 3.25;
const d = Math.SQRT1_2;
export const planes = [[1,0,X],[-1,0,X],[0,1,Z],[0,-1,Z]];
for (const x of [-d,d]) for(const z of [-d,d]) planes.push([x,z,(X+Z-cut)*d]);
export const pots = [[-1.60,-5.51,.45],[1.62,-5.60,.34],[-4.65,2.82,.31],[4.65,2.82,.31],[1.78,5.78,.28],[-1.78,5.78,.28]];
export const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
// Intersect a circle with all half planes, then slide around the planters.
export function constrain(p, r = .32, obstacles = pots) {
  for(let pass=0;pass<4;pass++){
    for(const [x,z,radius] of obstacles){
      const dx=p.x-x, dz=p.z-z, len=Math.hypot(dx,dz);
      if(len<radius+r){
        p.x=x+(len?dx/len:(x>0?-1:1))*(radius+r);
        p.z=z+(len?dz/len:0)*(radius+r);
      }
    }
    for(const [x,z,b] of planes){
      const a=Math.max(0,p.x*x+p.z*z-b+r);
      p.x-=a*x;
      p.z-=a*z;
    }
  }
  // Behind a pot in a narrow corner there may be no space along that normal.
  for (const [x,z,radius] of obstacles) {
    if(Math.hypot(p.x-x,p.z-z)<r+radius-.001) {
      const k=1-(r+radius)/Math.hypot(x,z);
      p.x=x*k;
      p.z=z*k;
    }
  }
  return p;
}
// Clip the orbit boom along its ray so the near plane stays inside the building.
export function boom(p, x, z, target){
  for(const [u,v,b] of planes){
    const q=x*u+z*v;
    if(q>1e-5) target=Math.min(target,(b-.18-u*p.x-v*p.z)/q);
  }
  for(const [a,b,r] of pots) {
    const t=x*(a-p.x)+z*(b-p.z);
    const h=(r+.15)**2-((a-p.x)**2+(b-p.z)**2-t*t);
    if(h>0&&t>0)target=Math.min(target,t-Math.sqrt(h));
  }
  return Math.max(.1,target);
}
export const start = {x:0,z:1.65};
// The five free slots belong to the non-player cast. Re-pair between exchanges.
export const stations = [[-2.60,-1.38],[-1.39,-1.69],[1.43,-.69],[2.66,-.95],[.59,-4.35]];
export const byPortrait = [[-2.27,-3.4],[2.27,-3.4],[-3.8,-1.55],[-2.48,3.92],[2.48,3.92],[3.8,-1.55]];
export function socialPlan(player, round){
  const ids = names.map((_, i)=>i).filter(i=>i!==player);
  const seat = [0,1,2,3,4].map(j=>ids[(j+round)%5]);
  if(Math.floor(round/5)%2) [seat[1],seat[2]]=[seat[2],seat[1]];
  return seat;
}
