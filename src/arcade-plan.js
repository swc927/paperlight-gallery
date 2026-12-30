// The frontmost brass rail is inside the wall. Bound both camera and avatars.
export const arcadeWidth=6.32,arcadeLength=162,bays=9;
const span=arcadeLength/bays;
const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
export const bayFor=z=>bound(Math.floor(-z/span),0,bays-1);
export function bayEntry(index){
  return -4.65-span*((index+bays)%bays);
}
export function arcadeConstrain(p,r=.32){
  p.x=bound(p.x,r-arcadeWidth,arcadeWidth-r);
  p.z=bound(p.z,r-arcadeLength+.28,-.28-r);
  return p;
}
export function arcadeBoom(p,x,z,d){
  if(Math.abs(x)>.00001)d=Math.min(d,(Math.sign(x)*arcadeWidth-p.x)/x);
  if(Math.abs(z)>.00001)d=Math.min(d,((z>0?-.28:.28-arcadeLength)-p.z)/z);
  return Math.max(.1,d);
}
