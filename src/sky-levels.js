import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {salons,bayFor} from './arcade-plan.js';
import {has,mark} from './collectors.js';

export const bridgeZ=-33;
export function bridgeLimit(p,pad=.32){
  const a=Math.max(0,Math.min(22,p.x));
  const r=(a<1.5?2.15:a>20.7?1.54:1.2)-pad;
  const d=Math.hypot(p.x-a,p.z+33);
  if(d>r){p.x=a+(p.x-a)*r/d;p.z=-33+(p.z+33)*r/d}
  return p;
}
export function stairs(s,p){
  const t=Math.max(0,Math.min(1,s)),a=t*4.21;
  p.set(22+2.24*Math.sin(a),3.3*t,-33+2.24*Math.cos(a));
}
export const clues=[
  'Under the blossoms, look behind the curved seat.',
  'Ink Studio · Look near the south wall.',
  'Sunroom · Check the western corner.',
  'Library · Follow the outer edge of the stairs.',
  'Lotus Garden · Trail the koi to the east.',
  'Clay Studio · Search the north side.',
  'Tea Room · Look past the counter.',
  'Blue Atelier · Follow the blue light east.',
  'Moon Garden · Look back towards the entrance.'
];
const goldAt=[[-1.9,-3.55],[3.6,8.8],[-7.9,5.1],[4.1,-1.1],[4.85,1.9],[-3.3,-8.65],[4.7,-2.3],[8.35,-2.65],[-3.8,7.7]];
export function miniTreasures(scene){
  const pieces=[];
  function orb(x,y,z,w,h=w,d=w){
    pieces.push(new T.SphereGeometry(1,16,12).scale(w,h,d).translate(x,y,z));
  }
  orb(0,.42,0,.245,.21,.204);orb(0,.15,0,.18,.215,.15);orb(0,.37,.18,.11,.085,.075);
  for(const sign of [-1,1]){
    orb(.19*sign,.565,0,.09);orb(.18*sign,.2,0,.056,.142,.064);orb(.1*sign,-.023,.047,.085,.065,.111);
  }
  const geometry=mergeGeometries(pieces);
  const metal=new T.MeshStandardMaterial({color:0xffc02c,emissive:0x995100,metalness:.38,roughness:.21});
  const enamel=new T.MeshBasicMaterial({color:0x4a1c15});
  const star=new T.Shape();
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,r=j%2?.031:.069;
    star[j?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  const eyes=mergeGeometries([-.1,.1].map(x=>new T.ShapeGeometry(star).translate(x,.46,.2)));
  const ring=new T.TorusGeometry(.36,.013,6,32);
  const halo=new T.MeshBasicMaterial({color:0xffed90});
  const finds=goldAt.map(([dx,dz],i)=>{
    const m=new T.Mesh(geometry,metal);m.add(new T.Mesh(eyes,enamel),new T.Mesh(ring,halo));
    m.children[1].position.y=.31;
    const r=salons[i];
    m.position.set(r.x+dx,.72,r.z+dz);
    m.name='Gold discovery '+(i+1);m.visible=false;
    scene.add(m);return m;
  });
  return {
    finds,
    step(t,p,on){
      const index=bayFor(p);
      for(const [i,m] of finds.entries()){
        m.visible=on&&index===i&&!has('gold'+i);
        if(m.visible){m.position.y=.72+.078*Math.sin(t*2);m.rotation.y=t*1.45}
      }
    },
    take(i){if(!finds[i]?.visible)return false;mark('gold'+i);finds[i].visible=false;return true}
  };
}
export function lightCycle(scene,key,sky,u){
  const moments=[
    [0xfff4d8,0xeeffff,0xfff3dc,1.75,1.72,0xffffff],
    [0xffc381,0xffebdb,0xffdcc1,2.04,1.38,0xffe4cb],
    [0xa4bafa,0xb1c1ff,0x4a426c,1.23,1.03,0x8891c5]
  ];
  let mode=1,prev=-1;
  const tint=new T.Color(),sun=new T.Color(),ambient=new T.Color(),mist=new T.Color();
  const pool=new T.PointLight(0xffc780,0,4,1.55);
  scene.add(pool);
  const motes=new Float32Array(210*3);
  for(let k=0;k<motes.length;k++)motes[k]=Math.sin(k*7.19)*Math.cos(k*36.74)*(k%3===1?3.3:10);
  const dustGeo=new T.BufferGeometry();
  dustGeo.setAttribute('position',new T.BufferAttribute(motes,3));
  const dust=new T.Points(dustGeo,new T.PointsMaterial({size:.024,opacity:.48,color:0xffefb5,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(dust);
  const finishes=new Map();
  scene.traverse(o=>{
    const m=o.material;
    if(m?.isMeshBasicMaterial&&m.color&&!m.transparent&&!m.name&&!finishes.has(m))finishes.set(m,m.color.clone());
  });
  function step(t,dt,camera,target,low,frames){
    mode=target;
    const [a,b,c,k,h,f]=moments[mode],mix=prev<0?1:1-Math.exp(-dt*3.5);
    if(prev!==mode){
      tint.set(f);sun.set(a);ambient.set(b);mist.set(c);
      for(const [m,base] of finishes)m.color.copy(base).multiply(tint);
      prev=mode;
    }
    key.color.lerp(sun,mix);sky.color.lerp(ambient,mix);scene.fog.color.lerp(mist,mix);
    key.position.set(-5+Math.sin(t*.036)*3,mode===1?4:8,3+Math.cos(t*.032)*2);
    key.intensity+=(k+.045*Math.cos(t*.22)-key.intensity)*mix;
    sky.intensity+=(h+.035*Math.sin(t*.27)-sky.intensity)*mix;
    u.dayTint.value.lerp(tint,mix);u.clock.value=t;
    if(!camera)return;
    const room=salons[bayFor(camera.position)];
    dust.visible=!low;dust.position.set(room.x,3.3+.15*Math.sin(t*.23),room.z);dust.rotation.y=t*.039;
    let min=33,near;
    for(const f of frames||[]){
      const d=f.point.distanceToSquared(camera.position);
      if(d<min){min=d;near=f}
    }
    if(near)pool.position.copy(near.point).addScaledVector(near.normal,.55);
    pool.intensity+=((near?(mode===2?5.2:3.3):0)-pool.intensity)*mix;
  }
  return step;
}
export function runway(scene){
  const carpet=new T.Mesh(new T.BoxGeometry(2.8,.024,8),new T.MeshStandardMaterial({color:0x8a1742,roughness:.73}));
  carpet.position.set(0,.023,7);
  const bulbs=[];
  for(const side of [-1,1]){
    const strip=new T.Mesh(new T.BoxGeometry(.046,.05,8),new T.MeshBasicMaterial({color:0xffde9c}));
    strip.position.x=side*1.33;carpet.add(strip);
    for(let j=0;j<17;j++)bulbs.push(new T.SphereGeometry(.053,8,5).translate(1.42*side,.04,j*.49-3.9));
  }
  carpet.add(new T.Mesh(mergeGeometries(bulbs),new T.MeshBasicMaterial({color:0xfff2bb})));
  scene.add(carpet);carpet.visible=false;return carpet;
}
