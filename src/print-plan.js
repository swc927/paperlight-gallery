import {traitLabels} from './language.js';
import {clamp} from './world.js';

// The stage and the rear installation project past the two end walls.
export function salonConstrain(p,r=.32){
  p.x=clamp(p.x,r-6.52,6.52-r);
  p.z=clamp(p.z,r-8.4,9.60-r);
  return p;
}
export function salonBoom(p,x,z,d){
  if(Math.abs(x)>.00001)d=Math.min(d,(Math.sign(x)*6.55-p.x)/x);
  if(Math.abs(z)>.00001)d=Math.min(d,((z>0?9.58:-8.35)-p.z)/z);
  return Math.max(.1,d);
}
export const batch=12;
export function printPage(total,page){
  const start=Math.min(batch*page,Math.max(0,total-batch));
  return Array.from({length:batch},(_,k)=>(k+start)%total);
}
export function planWall(n){
  const cols=n===90?15:Math.ceil(Math.sqrt(n*1.7)),rows=Math.ceil(n/cols);
  const step=Math.min(10.62/cols,6.25/rows);
  const slots=Array.from({length:n},(_,i)=>{
    const row=Math.floor(i/cols),col=i%cols;
    const count=Math.min(cols,n-row*cols);
    return {row,col,x:((count-1)/2-col)*step,y:4.02+((rows-1)/2-row)*step};
  });
  return {slots,rows,cols,step};
}
export function matches(item,filter){
  const parts=[item.title,item.number,...Object.values(item.traits),traitLabels(item.traits)].join(' ').toLowerCase();
  return filter.trim().toLowerCase().split(/\s+/).every(word=>parts.includes(word));
}
