// A shared, tileable material sample. R is directional pile, G is interlaced
// yarn. B and A encode the slope and coverage of water beads. Mips integrate
// these small features at oblique angles, without geometry on individual fibres.
import * as T from 'three';

export function clothAndWater(){
  const n=256,rgba=new Uint8ClampedArray(4*n*n);
  let seed=1793;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const at=(x,y)=>(((y&255)<<8)+(x&255))*4;
  const {sin,cos,PI}=Math;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=at(x,y),u=PI*x/128,v=PI*y/128;
    rgba[k]=121+44*(rand()-.5)+15*cos(23*u+6*v+2*sin(3*u+v));
    const warp=cos(32*u+.16*sin(v*7)),weft=cos(32*v+.12*sin(u*6));
    const top=(((x+2)>>3)+((y+2)>>3))&1;
    rgba[k+1]=126+(top?warp:weft)*54+(top?weft:warp)*31+28*sin(16*(u-v))+32*(rand()-.5);
    rgba[k+2]=128;
  }
  // The nap curves in small tufts. A light tip sits beside a shaded groove.
  for(let i=0;i<11600;i++){
    const x=rand()*n,y=rand()*n,drift=.19+.22*sin(.074*x+.049*y)+.18*(rand()-.5);
    const len=4+rand()*11,b=rand()*100-44;
    for(let j=0;j<len;j++){
      const w=sin(j*PI/len)*b,k=at(x+j*drift,y+j);
      rgba[k]+=w;
      rgba[at(x+j*drift+1,y+j)]-=w*.48;
    }
  }
  for(let i=0;i<245;i++){
    const x=rand()*n,y=rand()*n,w=1.2+4.6*rand()**3,h=w*(1+.46*rand());
    for(let j=Math.floor(y-h);j<=y+h;j++)for(let k=Math.floor(x-w);k<=x+w;k++){
      const dx=(k-x)/w,dy=(j-y)/h,d=dx*dx+dy*dy;
      if(d>=1)continue;
      const q=at(k,j);
      rgba[q+2]=128+110*(.53*dx-.84*dy);
      rgba[q+3]=255*Math.min(1,(1-d)*4);
    }
  }
  const t=new T.DataTexture(new Uint8Array(rgba.buffer),n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.userData.keep=true;t.needsUpdate=true;
  return t;
}
