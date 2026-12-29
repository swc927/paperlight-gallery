// Metres, +Y up. Enter at Z=0 and walk north toward -Z.
// Shared by the camera boom, walking, the map and the promenade geometry.
export const stride=16, halfWidth=12, length=stride*6, throat=4.55;
export const halls=['Street Spirits','Sky Knights','Neon Circuit','Bloom','Midnight Ink','Little Wonders'];
export const stops=halls.map((_,i)=>({x:0,z:-4.25-i*stride,yaw:0}));
export function bayAt(p){return Math.max(0,Math.min(5,Math.floor(-p.z/stride)))}
export function workSpot(i){
  const bay=Math.floor(i/8),side=i%8<4?-1:1,slot=i%4;
  return {bay,side,slot,x:11.78*side,y:2.4,z:-bay*stride-2.30-3.8*slot};
}
// A pair of sculptures flanks each end wall. The clear spine is 9.10 m.
export const islands=halls.flatMap((_,bay)=>[-1,1].flatMap(side=>[2.4,13.6].map(offset=>({
  x:side*7.35,z:-bay*stride-offset,bay,side,far:offset>8,r:1.14
}))));
const limit=(x,a,b)=>Math.min(b,Math.max(x,a));
// The closed sides of each portal include the projecting feet of its piers.
const edge=11.685,depth=.44;
export function hallConstrain(p,r=.32){
  p.x=limit(p.x,r-edge,edge-r);
  p.z=limit(p.z,-length+depth+r,-depth-r);
  for(let i=1;i<6;i++){
    const dx=throat-r-Math.abs(p.x),dz=Math.abs(p.z+i*stride)-depth-r;
    if(dx<0&&dz<0){
      if(dx>dz)p.x=Math.sign(p.x)*(throat-r);
      else p.z=-i*stride+(p.z+i*stride>0?1:-1)*(depth+r);
    }
  }
  for(const q of islands){
    const x=p.x-q.x,z=p.z-q.z;
    if(Math.abs(x)>r+q.r||Math.abs(z)>r+q.r)continue;
    const d=Math.hypot(x,z);
    if(d<r+q.r){
      p.x=q.x+(r+q.r)*(d?x/d:-q.side);
      p.z=q.z+(r+q.r)*(d?z/d:0);
    }
  }
  return p;
}
export function hallBoom(p,x,z,target){
  const margin=.15;
  if(Math.abs(x)>.000001)target=Math.min(target,((edge-margin)*Math.sign(x)-p.x)/x);
  if(Math.abs(z)>.000001)target=Math.min(target,((z>0?-depth-margin:-length+depth+margin)-p.z)/z);
  for(let i=1;i<6;i++){
    const d=-stride*i-p.z;
    if(Math.abs(d)>target+depth+margin)continue;
    const a=Math.abs(z)>.000001?Math.max(0,d/z-(depth+margin)/Math.abs(z)):0;
    const b=Math.abs(z)>.000001?Math.min(target,d/z+(depth+margin)/Math.abs(z)):target;
    if(b<a||(Math.abs(z)<=.000001&&Math.abs(d)>depth+margin))continue;
    for(const sign of [-1,1]){
      if((p.x+x*a)*sign>=throat-margin)target=Math.min(target,a);
      else if((p.x+x*b)*sign>throat-margin)target=Math.min(target,((throat-margin)*sign-p.x)/x);
    }
  }
  for(const q of islands){
    const u=q.x-p.x,v=q.z-p.z,t=x*u+z*v;
    if(t<=0||t>target+q.r+margin)continue;
    const h=(q.r+margin)**2-(u*u+v*v-t*t);
    if(h>0)target=Math.min(target,t-Math.sqrt(h));
  }
  return Math.max(.1,target);
}
