// Sakura Court's south wall. Local +Z looks down the carpet toward the tree.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {entranceRadio} from './guard-radio.js';
import {makeDoorman} from './doormen.js';
import {salons} from './arcade-plan.js';

const {PI,sin,cos}=Math;
const sides=[-1,1],gold=0xe9b360,light=0xffedb5,ink=0x311727;
export const threshold={x:salons[0].x,y:1.74,z:-.33};
const post=1.96,depth=1.12;
export function clearGuards(p,r=.32){
  if(p.z< -2.5||Math.abs(p.x-threshold.x)>3.5)return p;
  for(const side of sides){
    const x=threshold.x+side*post,dx=p.x-x,dz=p.z+depth,h=Math.hypot(dx,dz);
    if(h<.49+r){
      p.x=x+(h?dx/h:0)*(.49+r);
      p.z=Math.min(-.34-r,-depth+(h?dz/h:-1)*(.49+r));
      if(p.z> -depth)p.x=x+Math.sign(dx||side)*Math.max(Math.abs(p.x-x),Math.sqrt(Math.max(0,(.49+r)**2-(p.z+depth)**2)));
    }
  }
  return p;
}
function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.anisotropy=6;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map});
}
function border(c,w,h,inset,color,line=3){
  c.strokeStyle=color;c.lineWidth=line;c.strokeRect(inset,inset,w-inset*2,h-inset*2);
}
function diamond(c,x,y,r,h,color){
  c.beginPath();c.moveTo(x,y-h);c.lineTo(x+r,y);c.lineTo(x,y+h);c.lineTo(x-r,y);c.closePath();
  c.fillStyle=color;c.fill();
}
function marquetry(c,w,h){
  const g=c.createLinearGradient(0,0,w,0);
  ['#240f22','#53192b','#331226','#6b2331','#381227'].forEach((v,i)=>g.addColorStop(i/4,v));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<w;i+=6){c.fillStyle='#f0a47512';c.fillRect(i,0,2,h)}
  border(c,w,h,12,'#e4b360',6);border(c,w,h,24,'#d19257',2);
  c.save();c.translate(w/2,h/2);
  for(const side of sides){
    c.scale(1,side);
    for(let i=-6;i<=6;i++){
      c.strokeStyle=i%2?'#f7c985':'#a9603c';c.lineWidth=3;
      c.beginPath();c.moveTo(0,35);c.lineTo(i*34,425-Math.abs(i)*26);c.lineTo(i*34,531);c.stroke();
      diamond(c,i*34,428-Math.abs(i)*26,8,18,'#fbe1a5');
    }
  }
  c.restore();diamond(c,w/2,h/2,150,247,'#be8241');diamond(c,w/2,h/2,143,235,'#2e1726');
  diamond(c,w/2,h/2,68,106,'#f1bf7a');diamond(c,w/2,h/2,58,92,'#5d2226');
  diamond(c,w/2,h/2,13,34,'#fff1c9');
}
function nameplate(c,w,h){
  c.fillStyle='#221523';c.fillRect(0,0,w,h);
  border(c,w,h,9,'#d59954',5);border(c,w,h,17,'#e7b57b',2);
  for(const s of sides){
    for(let i=0;i<6;i++)diamond(c,w/2+s*(391+26*i),h/2,10,70-10*i,'#e8ab5b');
  }
  c.textAlign='center';c.font='158px Display';c.fillStyle='#ffefb3';
  c.shadowColor='#ee792d';c.shadowBlur=22;c.fillText('V V I P',w/2,157);
  c.shadowBlur=0;c.font='800 41px Nunito';c.fillStyle='#fdd597';c.fillText('C O L L E C T O R S ’    S A L O N',w/2,232);
}
function runner(c,w,h){
  c.fillStyle='#7a142d';c.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=16)for(let y=0;y<h;y+=20)
    diamond(c,x,y,6,8,(x/16+y/20)%2?'#942d39':'#791731');
  for(let i=0;i<4;i++)border(c,w,h,5+i*8,i===1?'#4c1125':'#dc9954',i===2?7:2);
  for(let x=46;x<w;x+=20)for(const y of [44,h-44])diamond(c,x,y,7,9,'#e7ab6d');
  for(let y=63;y<h-48;y+=20)for(const x of [44,w-44])diamond(c,x,y,7,9,'#e7ab6d');
  for(let i=0;i<3;i++){
    const y=140+i*60;
    for(const s of sides){
      c.beginPath();c.moveTo(w/2,y);c.lineTo(w/2+s*51,y+43);c.lineTo(w/2,y+22);c.fillStyle='#e7a864';c.fill();
    }
  }
}
// A glowing silk screen stays behind both sliding leaves. Ribbed folds and
// the glint at the far end are visible only while the guards admit visitors.
function silk(c,w,h){
  const g=c.createRadialGradient(w/2,h*.60,9,w/2,h*.6,h*.67);
  ['#fff8c8','#f9bd62','#943831','#3c1227'].forEach((col,i)=>g.addColorStop(i/3,col));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<w;i++){
    const edge=Math.pow(Math.abs(i/w-.5)*2,2);
    c.fillStyle='rgba(44,7,32,'+(edge*(.43+.33*sin(i*.071)))+')';c.fillRect(i,0,1,h);
  }
  for(let i=0;i<95;i++)diamond(c,w/2+.47*w*sin(i*78),h*.5+.49*h*cos(i*13),1+i%5,5+i%12,'#fff5d68f');
}
export function velvetDoor(scene,radios){
  const root=new T.Group();
  root.name='VVIP · Sakura Court';root.position.x=threshold.x;root.rotation.y=PI;scene.add(root);
  const batches=new Map();
  function add(g,color,x,y,z,roll=0){
    g.rotateZ(roll);g.translate(x,y,z);
    if(!batches.has(color))batches.set(color,[]);
    batches.get(color).push(g);
  }
  const block=(color,x,y,z,w,h,d,roll)=>add(new T.BoxGeometry(w,h,d),color,x,y,z,roll);
  const plane=(parent,m,x,y,z,w,h)=>{
    const part=new T.Mesh(new T.PlaneGeometry(w,h),m);part.position.set(x,y,z);parent.add(part);return part;
  };
  const carpet=plane(root,texture(512,896,runner),0,.011,2.45,2.47,4.9);carpet.rotation.x=-PI/2;
  const enamel=texture(512,1280,marquetry);
  plane(root,texture(768,960,silk),0,1.77,.115,2.86,3.54);
  const leaves=[],guards=[];
  block(ink,0,3.64,.156,4.73,.28,.29);
  block(ink,0,4.2,.155,4.42,1.04,.29);
  plane(root,texture(1152,288,nameplate),0,4.2,.316,4.37,1.04);
  for(const s of sides){
    const leaf=new T.Group();root.add(leaf);leaves.push(leaf);
    plane(leaf,enamel,0,1.76,.152,1.42,3.52);
    const handle=new T.Mesh(new T.CylinderGeometry(.028,.028,.81,14),new T.MeshPhongMaterial({color:gold,specular:0xffffff}));
    handle.position.set(-s*.575,1.61,.226);leaf.add(handle);
    block(ink,s*1.86,1.8,.239,.96,3.62,.132);
    block(gold,s*1.39,1.8,.302,.065,3.62,.057);
    block(light,s*1.43,1.8,.31,.021,3.62,.03);
    for(let i=0;i<9;i++)block(i%2?gold:0xa96b3b,s*(1.52+.09*i),1.8,.314,.025,3.46,.031);
    for(const y of [.15,3.44])block(gold,s*1.86,y,.265,.96,.144,.204);
    block(light,s*1.91,2.885,.385,.112,.694,.105);
    for(const y of [2.514,3.25])block(gold,s*1.91,y,.385,.158,.125,.16,PI/4);
    const guard=makeDoorman(s);
    guard.root.position.set(s*post,0,depth);guard.root.rotation.y=-s*.145;root.add(guard.root);guard.root.userData.handset=-1-guards.length;guards.push(guard);
  }
  for(const y of [3.58,3.688,4.756])block(gold,0,y,.272,4.74,.061,.214);
  for(let i=-9;i<=9;i++){
    const a=i*.142,len=1.21-.021*Math.abs(i);
    block(i%2?light:gold,sin(a)*.63,4.8+cos(a)*.56,.14,.056,len,.11,-a);
  }
  for(const [color,parts] of batches){
    const geo=mergeGeometries(parts),mat=color===light?new T.MeshBasicMaterial({color}):
      new T.MeshPhongMaterial({color,specular:0xffedc9,shininess:39});
    root.add(new T.Mesh(geo,mat));
  }
  const smooth=T.MathUtils.smoothstep,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let open=0;
  return {step(time,dt,camera,player,clock=time,shared){
    root.visible=Math.hypot(camera.x-threshold.x,camera.z)<25;
    if(!root.visible)return;
    let distance=Math.hypot(player.x-threshold.x,player.z);
    if(shared?.roster){
      distance=Infinity;
      for(const r of shared.roster)if(r.wing===7&&!r.privateSalon&&!(r.y>1.5))
        distance=Math.min(distance,Math.hypot(r.x-threshold.x,r.z));
    }
    const target=1-smooth(distance,1.76,4.25);
    open=reduced?target:T.MathUtils.damp(open,target,6,dt);
    for(let i=0;i<2;i++){
      leaves[i].position.x=sides[i]*(.708+open*.92);
      const radio=radios.sample(guards[i].root,'entrance',time,entranceRadio(clock,i),shared);
      guards[i].step(clock,open,null,radio);
    }
  }};
}
