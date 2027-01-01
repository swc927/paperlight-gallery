// Optional salon-only gesture. A signed centisecond offset conveys both the
// selection and its progress, so even a late arrival sees the current bite.
export const serviceSeconds=4.2;
export const served=kind=>kind==='champagne'||kind==='macaron';
export const validServing=n=>Number.isInteger(n)&&n!==0&&Math.abs(n)<=serviceSeconds*100;
export function serving(kind,age){
  if(!served(kind)||!(age>=0&&age<serviceSeconds))return 0;
  return (kind==='champagne'?1:-1)*(1+Math.floor(age*100));
}
export function serveBear(root,n){
  const u=root.userData;
  if(validServing(n)){
    u.pose=n>0?'champagne':'macaron';
    u.serveAge=(Math.abs(n)-1)*.01;
  }else if(served(u.pose)){
    u.pose='';delete u.serveAge;
  }
}
