// The Promenade. Each 16 m room has its own light, architecture and skyline.
// All architectural artwork is drawn locally. Only the 48 prints need images.
import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {blossom,plant,crane} from './decor.js';
import {halls,stride,workSpot,islands,length,halfWidth} from './plan.js';

const PI=Math.PI, TAU=2*PI, v=(...a)=>new T.Vector3(...a);
const themes=[
  // structure, trim, light, plaster, ambient, stone, sky, horizon, skyline
  ['#502031','#c03223','#ffddb1','#ffe1b3','#a14c34','#9b5640','#de4238','#ffdc86','#5c2834'],
  ['#172e53','#266c99','#aafaff','#d1f9ff','#4a7cbb','#395c89','#4079ca','#fbf2c0','#314789'],
  ['#0e1028','#852080','#66ffff','#462170','#151329','#281641','#241264','#fa4788','#120f33'],
  ['#64294f','#e97a8f','#fff3d5','#ffe8e9','#be6a89','#c07086','#d08abd','#fff2b4','#883563'],
  ['#161521','#535063','#fffdeb','#faf8e6','#69687a','#64616c','#b9bbce','#fffbe8','#343343'],
  ['#5d3b53','#d78758','#fff3ac','#ffefcb','#ca8874','#bf805a','#49c7d3','#fff1ba','#9171a2']
].map(([dark,accent,light,plaster,low,stone,sky,horizon,ink],i)=>({
  dark,accent,light,plaster,low,stone,sky,horizon,ink,
  metal:['#ffc075','#f9d478','#ff409a','#ffcf8e','#dcd9cc','#9bf5e8'][i]
}));
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function paint(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  draw(el.getContext('2d'),w,h);
  const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function fill(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
function oval(c,color,x,y,r,h=r,theta=0){
  c.beginPath();c.ellipse(x,y,r,h,theta,0,TAU);c.fillStyle=color;c.fill();
}
function grad(c,y,h,...stops){
  const g=c.createLinearGradient(0,y,0,y+h);
  stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));
  return g;
}
function glow(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  fill(c,g,-1,-1,2,2);c.restore();
}
function poly(c,col,...points){
  c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fillStyle=col;c.fill();
}
function star(c,x,y,s,col){
  poly(c,col,x,y-s,x+s*.2,y-s*.2,x+s*.68,y,x+s*.2,y+s*.2,x,y+s,x-s*.2,y+s*.2,x-s*.68,y,x-s*.2,y-s*.2);
}
function label(c,text,x,y,font,col,limit){
  c.textAlign='center';c.textBaseline='middle';c.font=font;c.fillStyle=col;
  c.fillText(text,x,y,limit);
}
function number(i){return String(i+1).padStart(2,'0')}

// Lit window murals behind the sculpture courts. Layered silhouettes, cut
// paper mountains, towers, cranes and stars form six different horizons.
function skyline(i){
  const t=themes[i],rnd=random(234+i);
  return paint(1024,896,(c,w,h)=>{
    fill(c,grad(c,0,h,t.sky,t.horizon,t.horizon,t.ink),0,0,w,h);
    const sx=i===2?597:455,sy=i===1?290:355,r=i===1?172:218;
    glow(c,sx,sy,r*2,r*2,t.horizon);
    oval(c,i===2?'#ff9b69':'#fff9d7',sx,sy,r);
    if(i===1)oval(c,'#83b6e6',sx+57,sy-61,r*.90);
    if(i===2)for(let a=0;a<13;a++)fill(c,'#b5327f',sx-r,315+a*22,r*2,3+a*.8);
    for(let j=0;j<260;j++){
      const x=rnd()*w,y=rnd()*480;
      if(i===1||i===2||i===5)star(c,x,y,rnd()**6*11+1,'#fffde6ee');
      else oval(c,'#ffedcb99',x,y,rnd()*3);
    }
    for(let j=0;j<42;j++){
      const x=rnd()*w,y=165+rnd()*420,a=13+rnd()*38;
      if(i===1||i===3||i===5){
        for(let k=0;k<6;k++)oval(c,'#fff9ed6c',x+(k-3)*a*.76,y,a,a*(.78-Math.abs(k-3)*.14));
      }else if(i!==2)fill(c,'#fff3d882',x-100,y,60+rnd()*330,2+rnd()*8);
    }
    for(let k=0;k<4;k++){
      const y=410+k*98,x0=k%2?855:169;
      c.globalAlpha=.22+k*.17;
      const line=[];
      for(let x=0;x<=w+20;x+=16){
        const d=(x-x0)/210;
        line.push(x,y+100-143*Math.exp(-d*d)+27*Math.sin(x*.013+k)+21*rnd());
      }
      poly(c,t.ink,0,h,...line,w,h);
    }
    c.globalAlpha=1;
    if(i===0||i===4){
      // Five-storey pagoda with swept eaves, suspended bells and a finial.
      c.save();c.translate(723,305);c.fillStyle=t.ink;
      fill(c,t.ink,-3,-138,6,160);
      for(let k=0;k<9;k++)oval(c,t.ink,0,-95+10*k,3+k*1.6,3.6);
      for(let k=0;k<5;k++){
        const y=k*83,s=96+k*20;
        fill(c,t.ink,-s*.48,y,s*.96,k===4?260:100);
        for(let a=-3;a<=3;a++)fill(c,t.horizon,a*s*.121-4,y+24,s*.079,18);
        c.beginPath();
        c.moveTo(-s,y);c.quadraticCurveTo(-s*.52,y+23,0,y-54);
        c.quadraticCurveTo(s*.52,y+23,s,y);c.lineTo(s*.74,y+25);
        c.lineTo(-s*.74,y+25);c.fillStyle=t.ink;c.fill();
        for(const direction of [-1,1]){
          fill(c,t.ink,direction*s*.89,y+7,2,19);
          oval(c,t.ink,direction*s*.89,y+27,4);
        }
      }
      c.restore();
      for(let k=0;k<13;k++){
        const x=85+rnd()*470,y=185+rnd()*215,s=5+rnd()*12;
        poly(c,t.ink,x-s,y-s*.6,x,y,x+s,y-s*.37,x,y+4);
      }
    }
    if(i===1||i===2){
      for(let k=0;k<3;k++)for(let x=0;x<w;){
        const a=22+rnd()*58,y=600+103*k-(rnd()**2)*(i===1?197:314);
        c.globalAlpha=.46+.24*k;
        fill(c,t.ink,x,y,a,h-y);
        if(i===1){
          poly(c,t.ink,x-6,y+2,x+a*.5,y-a*1.56,x+a+6,y+2);
          fill(c,t.ink,x+a*.5,y-a*1.9,2,a*.84);
          poly(c,t.ink,x+a*.5,y-a*1.9,x+a,y-a*1.73,x+a*.5,y-a*1.67);
        }else{
          fill(c,t.ink,x+a*.3,y-14,a*.55,14);fill(c,t.ink,x+a*.62,y-72,3,72);
          fill(c,t.light,x,y,3,75);
        }
        for(let u=x+7;u<x+a-6;u+=10)for(let b=y+13;b<h;b+=18){
          if(rnd()>.66)fill(c,rnd()>.5?t.horizon:t.light,u,b,5,9);
        }
        x+=a+2;
      }
      c.globalAlpha=1;
    }
    if(i===3||i===5){
      for(let n=0;n<6;n++){
        const x=150+rnd()*720,y=130+rnd()*370,s=24+rnd()*40;
        if(i===5){
          poly(c,t.accent,x-s,y,x+s,y,x+s*.21,y+s*1.6,x-s*.21,y+s*1.6);
          for(const a of [1,.65,.27])oval(c,a===.65?t.horizon:t.accent,x,y,s*a,s*1.11);
          fill(c,t.dark,x-s*.23,y+s*1.73,s*.46,s*.33);
        }else for(let k=0;k<5;k++){
          const a=TAU*k/5;
          oval(c,'#fff8dead',x+s*.6*Math.cos(a),y+s*.6*Math.sin(a),s*.51,s*.37,a);
        }
      }
    }
    for(let k=0;k<70;k++){
      const x=rnd()*w,y=h-58-rnd()*147,s=18+rnd()*24;
      if(i===2)fill(c,t.dark,x,y,s,h-y);
      else if(i===3||i===5)oval(c,t.ink,x,y+75,s*2,s*3);
      else for(let j=0;j<5;j++)poly(c,t.ink,x-s*(.72+j*.13),y+s*j,x,y+s*j-s*2.3,x+s*(.72+j*.13),y+s*j);
    }
    fill(c,grad(c,0,h,t.dark+'a0',t.dark+'00',t.dark+'00',t.dark+'cc'),0,0,w,h);
  });
}
function signMap(i,returnDoor=false){
  const t=themes[i];
  return paint(1024,200,(c,w,h)=>{
    fill(c,grad(c,0,h,t.dark,t.ink,t.dark),0,0,w,h);
    c.strokeStyle=t.metal;c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);
    c.lineWidth=1;c.strokeRect(13,13,w-26,h-26);
    for(const x of [32,w-32])for(const y of [32,h-32])star(c,x,y,12,t.metal);
    c.shadowColor=t.accent;c.shadowBlur=4;
    if(returnDoor){
      label(c,'P H A N T A B E A R',w/2,53,'700 29px Nunito, sans-serif',t.metal,752);
      label(c,'Return to lobby',w/2,121,'84px Display, Georgia',t.light,820);
    }else{
      label(c,number(i),144,106,'112px Display, Georgia',t.metal,185);
      fill(c,t.metal,264,41,2,118);star(c,265,100,18,t.metal);
      label(c,halls[i],620,106,i===2?'900 81px Nunito, sans-serif':'93px Display, Georgia',t.light,632);
    }
  });
}
// The low-frequency plaster is shared by the two sides. Only the narrow
// strips with the actual captions require high-resolution textures.
function wallMap(bay){
  const t=themes[bay];
  return paint(1280,640,(c,w,h)=>{
    fill(c,grad(c,0,h,t.dark,t.low,t.plaster,t.plaster,t.low),0,0,w,h);
    const s=w/16;
    for(let k=0;k<4;k++){
      const x=(2.30+3.8*k)*s,y=h-2.4*s;
      glow(c,x,3.7*s,2.72*s,3.6*s,t.light+'bc');
      glow(c,x,3.2*s,1.25*s,1.8*s,t.light);
      c.save();c.shadowColor=t.dark;c.shadowOffsetY=6;
      for(const blur of [29,6]){
        c.shadowBlur=blur;
        fill(c,t.dark,x-s*1.61,y-s*1.61,s*3.22,s*3.22);
      }
      c.shadowBlur=3;c.shadowOffsetY=2;
      fill(c,t.dark,x-1.04*s,h-.717*s,s*2.08,s*.29);
      c.restore();
      for(let a=0;a<7;a++){
        const px=x+(a-3)*s*.45;
        fill(c,t.metal+'88',px-.65,113,1.3,76+(3-Math.abs(a-3))*10.6);
        star(c,px,193+(3-Math.abs(a-3))*10.6,3.74,t.light);
      }
    }
    fill(c,grad(c,0,h,t.dark+'ad',t.dark+'00',t.dark+'00',t.dark+'00',t.dark+'55'),0,0,w,h);
  });
}
function tags(bay,side,works){
  const t=themes[bay];
  return paint(3072,84,(c,w,h)=>{
    const s=w/16;
    for(let k=0;k<4;k++){
      const i=8*bay+(side===1?4:0)+(side===1?3-k:k),x=(2.3+3.8*k)*s;
      fill(c,t.dark,x-1.07*s,11,s*2.14,62);
      c.strokeStyle=t.metal;c.lineWidth=1.8;c.strokeRect(x-1.047*s,15,s*2.094,54);
      label(c,number(i),x-.827*s,43,'700 34px Nunito, sans-serif',t.metal,64);
      label(c,works[i].title,x+.184*s,43,'700 27px Nunito, sans-serif','#fff6e4',s*1.56);
    }
  });
}
// One texture atlas for the six different stone and terrazzo finishes.
// Inlay dimensions and shadows use the same plan as the collision test.
function stone(){
  const rnd=random(4943);
  return paint(1536,3072,c=>{
    for(let i=0;i<6;i++){
      const t=themes[i],w=768,h=512,s=32;
      c.save();c.translate(w*(i%2),h*Math.floor(i/2)*2);c.scale(1,2);
      c.beginPath();c.rect(0,0,w,h);c.clip();
      fill(c,t.stone,0,0,w,h);
      fill(c,t.dark+'55',0,0,w,h);
      for(let j=0;j<16;j++)for(let k=0;k<24;k++){
        fill(c,rnd()<.48?'#fff2d70c':'#28183d10',k*s,j*s,s,s);
        fill(c,t.dark+'48',k*s,j*s,s,.6);fill(c,t.dark+'48',k*s,j*s,.6,s);
      }
      for(let a=0;a<5300;a++){
        const x=rnd()*w,y=rnd()*h;
        fill(c,a%2?'#fff0da25':'#25132826',x,y,.3+rnd()*.98,.28+rnd()*.53);
      }
      for(const side of [-1,1]){
        const x=w/2+side*s*4.00;
        fill(c,t.dark,x-.17*s,0,.34*s,h);
        for(const a of [-.20,-.115,.115,.20])fill(c,t.metal,x+a*s-.54,0,1.10,h);
        for(let j=0;j<24;j++)star(c,x,h*(j+.5)/24,j%3===0?7:3.4,t.metal);
        for(let k=0;k<4;k++)glow(c,w/2+side*10.8*s,(2.30+3.8*k)*s,2.35*s,1.93*s,t.light+'68');
        for(const z of [2.4,13.6])glow(c,w/2+side*7.35*s,z*s,2.4*s,2.3*s,t.dark+'ed');
        for(const z of [0,16]){
          glow(c,w/2+side*8*s,z*s,6.1*s,1.88*s,t.dark+'ff');
          for(const a of [4.82,7.3,11.8])glow(c,w/2+side*a*s,z*s,1.23*s,1.18*s,'#150a2cda');
        }
      }
      c.save();c.translate(w/2,h/2);
      const sides=[8,24,6,32,48,12][i];
      for(const d of [2.78,2.87,3.11,3.19]){
        c.beginPath();
        for(let n=0;n<sides;n++)c.lineTo(Math.cos(n*TAU/sides)*d*s,Math.sin(n*TAU/sides)*d*s);
        c.closePath();c.lineWidth=d===3.11?1.4:.72;c.strokeStyle=t.metal;c.stroke();
      }
      for(let n=0;n<48;n++){
        c.rotate(TAU/48);star(c,0,-3*s,n%6===0?13:3,t.metal);
      }
      c.restore();
      // Slanting pools of light and louvred shadows from the glazed vault.
      c.save();c.translate(w/2,h/2);c.transform(1,-.13,.30,1,0,0);
      glow(c,0,-15,8*s,9*s,t.light+'aa');
      for(let k=-3;k<=3;k++){
        const x=k*2.1*s;
        const g=grad(c,-h/2,h,t.light+'00',t.light+'56',t.light+'00');
        fill(c,g,x+1.8,-h/2,2.1*s-3.6,h);
      }
      for(const y of [-3.8*s,0,3.8*s])fill(c,t.ink+'30',-6.4*s,y,s*14.7,4);
      c.restore();
      for(const n of [-1,1]){
        for(const z of [2.4,13.6]){
          const x=w/2+n*7.35*s,y=z*s;
          glow(c,x,y+16,1.51*s,1.92*s,'#251338c9');
          glow(c,x,y,1.41*s,1.37*s,'#160b24f5');
        }
      }
      for(const side of [0,w])glow(c,side,h/2,1.45*s,h,t.dark+'cc');
      c.restore();
    }
  });
}

// Collect indexed primitives by bay so hundreds of solid details stay in
// two draws. Emissive trims use a separate unlit batch.
function batch(parent){
  const xyz=[],rgb=[],normals=[],tri=[];
  const mat=new T.Matrix4(),norm=new T.Matrix3(),q=v(),n=v(),color=new T.Color();
  const rotation=new T.Quaternion(),angles=new T.Euler(),shape=new T.BoxGeometry();
  function add(g,c,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    const start=xyz.length/3,att=g.attributes;
    color.set(c);rotation.setFromEuler(angles.set(rx,ry,rz));
    mat.compose(v(x,y,z),rotation,v(sx,sy,sz));norm.getNormalMatrix(mat);
    for(let i=0;i<att.position.count;i++){
      q.fromBufferAttribute(att.position,i).applyMatrix4(mat);
      n.fromBufferAttribute(att.normal,i).applyNormalMatrix(norm);
      xyz.push(q.x,q.y,q.z);rgb.push(color.r,color.g,color.b);normals.push(n.x,n.y,n.z);
    }
    if(g.index)for(let k=0;k<g.index.count;k++)tri.push(start+g.index.array[k]);
    else for(let k=0;k<att.position.count;k++)tri.push(start+k);
  }
  function box(c,x,y,z,w,h,d,a=0){add(shape,c,x,y,z,0,0,a,w,h,d)}
  function rod(c,x,y,z,r,h,m=24){add(new T.CylinderGeometry(r,r,h,m),c,x,y,z)}
  function arc(c,x,y,z,rx,ry,w,d,steps=36,from=0,to=PI){
    for(let j=0;j<steps;j++){
      const a=from+(to-from)*j/steps,b=from+(to-from)*(j+1)/steps;
      const l=rx*(Math.cos(b)-Math.cos(a)),h=ry*(Math.sin(b)-Math.sin(a));
      box(c,x+rx*Math.cos(a)+l*.5,y+ry*Math.sin(a)+h*.5,z,Math.hypot(l,h)+.012,w,d,Math.atan2(h,l));
    }
  }
  function finish(lit){
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',xyz],['normal',normals],['color',rgb]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
    g.setIndex(tri);
    const m=lit?new T.MeshPhongMaterial({vertexColors:true,specular:0x211825,shininess:31}):new T.MeshBasicMaterial({vertexColors:true});
    parent.add(new T.Mesh(g,m));
  }
  return {add,box,rod,arc,finish};
}
function panel(parent,map,x,y,z,w,h,angle=0){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  mesh.position.set(x,y,z);mesh.rotation.y=angle;parent.add(mesh);return mesh;
}
function printWall(group,b,e,bay,side,works,maps,frames,wall){
  const t=themes[bay],z0=-bay*stride;
  panel(group,wall,side*12,4,z0-8,16,8,-side*PI/2);
  const captions=panel(group,tags(bay,side,works),side*11.943,.572,z0-8,16,.438,-side*PI/2);
  captions.material.alphaTest=.5;
  for(const h of [.13,.26,5.2,5.39,6.82,7.4]){
    const x=side*(h<.5?11.90:11.77);
    b.box(t.dark,x,h,z0-8,h<.5?.15:.51,.18,16);
    e.box(h===5.39?t.light:t.metal,side*(h<.5?11.81:11.50),h+.06,z0-8,.045,.041,16);
  }
  for(let k=0;k<4;k++){
    const i=bay*8+(side===1?4:0)+k;
    const {x,y,z}=workSpot(i);
    const a=-side*PI/2;
    for(const [size,d,c] of [[3.28,.07,t.dark],[3.21,.12,t.metal],[3.16,.161,t.dark],[3.09,.19,bay===2?t.low:'#ffedcd']]){
      b.box(c,side*(11.98-d*.5),y,z,d,size,size);
    }
    for(const sign of [-1,1]){
      e.box(t.metal,side*11.769,y+sign*1.493,z,.02,.027,3.009);
      e.box(t.metal,side*11.769,y,z+sign*1.493,.02,3.009,.027);
      b.box(t.dark,side*11.64,4.68,z+sign*.49,.74,.052,.054);
    }
    b.box(t.dark,side*11.26,4.67,z,.153,.16,1.62);
    e.box(t.light,side*11.264,4.574,z,.147,.039,1.57);
    const mesh=panel(group,maps[i],x,y,z,2.948,2.948,a);
    glass(mesh.material);mesh.userData={i};frames.push({mesh,i,point:v(x,y,z),normal:v(-side,0,0)});
  }
  for(let j=0;j<5;j++){
    const z=z0-.4-j*3.8;
    b.box(t.dark,side*11.897,3.96,z,.201,7.92,.175);
    e.box(j%2?t.metal:t.light,side*11.78,3.98,z,.046,7.23,.028);
  }
}

function endWall(group,b,e,i,far,scape,name,door){
  const t=themes[i],s=far?1:-1,z0=-(i+(far?1:0))*stride;
  const z=d=>z0+d*s, angle=far?0:PI;
  const lobby=i===0&&!far,last=i===5&&far;
  for(const side of [-1,1]){
    const x=side*8.28;
    b.box(t.dark,x,4.21,z(.041),7.45,8.42,.078);
    const window=panel(group,scape,x,3.59,z(.11),6.48,5.73,angle);
    if(side*s>0){
      const uv=window.geometry.getAttribute('uv');
      for(let k=0;k<uv.count;k++)uv.setX(k,1-uv.getX(k));
    }
    for(const [y,h,col] of [[.29,.55,t.accent],[.66,.18,t.dark],[6.55,.18,t.dark],[6.78,.24,t.accent],[7.28,.74,t.ink]]){
      b.box(col,x,y,z(.135),7.43,h,.171);
      e.box(t.metal,x,y+h/2,z(.231),7.43,.036,.04);
    }
    for(const a of [-1,1]){
      b.box(t.dark,x+a*3.30,3.6,z(.19),.22,6.1,.23);
      e.box(t.light,x+a*3.20,3.6,z(.23),.045,5.76,.025);
    }
    for(const u of [-1,1]){
      const a=x+u*2.75;
      b.box(t.dark,a,3.6,z(.173),.055,5.75,.07);
      e.box(t.metal,a,3.6,z(.217),.015,5.75,.018);
    }
    for(const h of [.87,1.19,5.96,6.28])b.box(t.dark,x,h,z(.19),6.48,.069,.12);
    const jamb=side*4.95;
    b.box(t.dark,jamb,3.66,z(.143),.69,7.32,.28);
    for(let j=-1;j<=1;j++){
      const a=jamb+j*.222;
      b.rod(t.accent,a,3.24,z(.27),.13,6.48,16);
      e.box(j?t.metal:t.light,a,3.24,z(.399),j?.027:.059,6.36,.022);
    }
    for(const h of [.12,.41,.59,4.24,4.52,4.66,5.22,5.56,6.34]){
      b.box(t.dark,jamb,h,z(.217),.78,.128,.425);
      e.box(t.metal,jamb,h+.063,z(.23),.785,.032,.409);
    }
    for(const a of [-1,1]){
      b.box(t.dark,jamb+a*.277,5.15,z(.12),1.56,.22,.20,-a*.87);
      e.box(t.metal,jamb+a*.27,5.23,z(.232),1.56,.046,.024,-a*.87);
    }
  }
  b.box(t.dark,0,7.71,z(.101),10.04,1.55,.19);
  const steps=i===2?6:36;
  // The two faces share a deep arch and form a continuous soffit.
  for(let j=0;j<steps;j++){
    const x=4.67*Math.cos(PI*(j+.5)/steps),y=4.96+1.97*Math.sin(PI*(j+.5)/steps);
    const w=4.67*(Math.cos(PI*j/steps)-Math.cos(PI*(j+1)/steps));
    b.box(t.ink,x,(y+7.38)*.5,z(.067),w+.042,7.38-y,.13);
  }
  b.arc(t.accent,0,4.96,z(.168),4.69,2.04,.33,.29,steps);
  e.arc(t.light,0,4.96,z(.303),4.54,1.878,.05,.067,steps);
  e.arc(t.metal,0,4.96,z(.329),4.81,2.178,.04,.057,steps);
  b.box(t.dark,0,7.39,z(.294),11.4,.26,.243);
  e.box(t.light,0,7.26,z(.427),11.3,.055,.04);
  for(const sign of [-1,1]){
    b.rod(t.dark,sign*2.28,6.58,z(.198),.039,1.84,10);
    e.rod(t.metal,sign*2.28,6.58,z(.219),.013,1.84,8);
  }
  const sign=door||name;
  sign.minFilter=T.LinearFilter;
  sign.anisotropy=1;
  b.box(t.dark,0,5.74,z(.194),5.87,1.16,.12);
  panel(group,sign,0,5.74,z(.262),5.82,1.134,angle);
  if(lobby||last){
    b.box(t.dark,0,3.6,z(.031),9.34,7.2,.079);
    panel(group,scape,0,3.54,z(.101),9.26,7.07,angle);
    if(lobby){
      b.box(t.dark,0,2.19,z(.21),5.12,4.38,.166);
      for(const n of [-1,1]){
        const x=n*1.13;
        b.box(t.accent,x,1.99,z(.31),2.24,3.98,.058);
        for(const a of [-1,1])e.box(t.metal,x+1.04*a,2.01,z(.355),.037,3.89,.028);
        for(let k=0;k<4;k++)for(let j=0;j<6;j++)
          e.box(t.light,x+(1.5-k)*.498,1.03+j*.475,z(.367),.45,.41,.017);
        b.rod(t.dark,n*.163,1.55,z(.422),.041,.75);
        e.box(t.light,n*2.47,2.15,z(.26),.076,4.28,.08);
      }
      e.box(t.light,0,4.24,z(.31),4.99,.086,.096);
    }
    if(last){
      b.arc(t.dark,0,2.86,z(.21),2.62,2.62,.22,.256,48,0,TAU);
      e.arc(t.light,0,2.86,z(.358),2.59,2.59,.063,.045,48,0,TAU);
    }
  }
}

function canopy(group,b,e,i,sky){
  const t=themes[i],z0=-i*stride;
  b.box(t.dark,0,8.13,z0-8,24.18,.19,16.04);
  const glass=panel(group,sky,0,7.966,z0-8,10.02,16);glass.rotation.x=PI/2;
  for(const side of [-1,1]){
    const x=side*7.789;
    b.box(t.accent,x,7.771,z0-8,5.68,.21,16);
    for(let j=0;j<9;j++)b.box(t.dark,side*(5.04+j*.74),7.62,z0-8,.12,.19,16);
    for(const u of [4.95,5.48,9.49,10.05]){
      b.box(t.dark,side*u,7.41,z0-8,.27,.35,16);
      e.box(t.light,side*u,7.21,z0-8,.086,.05,16);
    }
  }
  for(let j=0;j<=4;j++){
    const z=z0-j*4;
    b.box(t.ink,0,7.55,z,24,.34,.27);
    if(j&&j<4){
      b.box(t.metal,0,7.346,z,24,.058,.29);
      for(const s of [-1,1]){
        b.box(t.dark,s*10.64,6.38,z,3.18,.25,.27,s*-.66);
        e.box(t.light,s*10.57,6.25,z,3.11,.042,.19,s*-.66);
      }
    }
    if(j===0)for(const x of [-3.1,-1.05,1.05,3.1]){
      b.box(t.dark,x,7.861,z0-8,.084,.129,16);
    }
  }
  for(let j=0;j<8;j++)b.box(t.dark,0,7.839,z0-1-j*2,10,.122,.081);
}

function ornament(group,b,e,i,turns,models){
  const t=themes[i],z0=-stride*i;
  function globe(batch,col,x,y,z,w,h=w,d=w,a=0){
    batch.add(new T.SphereGeometry(1,20,13),col,x,y,z,0,0,a,w,h,d);
  }
  function lantern(x,y,z,scale){
    const s=scale;
    b.rod(t.dark,x,(y+7.64)/2,z,.019*s,7.64-y,8);
    if(i===0){
      globe(b,t.metal,x,y,z,s*.312,s*.43,s*.312);
      for(let k=-4;k<=4;k++){
        const r=Math.sqrt(1-(k/5.23)**2)*.349;
        e.rod(t.light,x,y+k*.082*s,z,(r+.002)*s,.066*s);
      }
      for(let j=-4;j<=4;j++){
        const r=Math.sqrt(1-((j+.5)/5.23)**2)*.356;
        b.rod(j?t.accent:t.dark,x,y+(j+.5)*.082*s,z,(r+.005)*s,.016*s);
      }
      for(const a of [-1,1])b.rod(t.dark,x,y+a*.389*s,z,.189*s,.097*s);
      b.rod(t.metal,x,y-.562*s,z,.034*s,.272*s,8);
      b.rod(t.accent,x,y-.792*s,z,.055*s,.273*s,9);
    }else if(i===3){
      for(let a=0;a<5;a++){
        const theta=a*TAU/5;
        const u=x+s*.298*Math.sin(theta),h=y+s*.298*Math.cos(theta);
        globe(b,t.accent,u,h,z,.251*s,.375*s,.212*s,-theta);
        globe(e,t.light,u,h,z,.19*s,.32*s,.233*s,-theta);
      }
      globe(b,t.metal,x,y,z,.239*s);
      e.rod(t.light,x,y-s*.796,z,.014*s,.53*s);
      globe(e,t.light,x,y-1.08*s,z,.088*s);
    }else if(i===1||i===5){
      b.add(new T.TorusGeometry(.48*s,.024*s,6,32),t.metal,x,y,z);
      e.add(new T.OctahedronGeometry(.274*s),t.light,x,y,z,0,0,0,1,1.78,1);
      globe(e,t.light,x,y-.658*s,z,.057*s);
    }else if(i===2){
      b.box(t.dark,x,y,z,.72*s,.72*s,.46*s,PI/4);
      e.box(t.metal,x,y,z,.617*s,.617*s,.5*s,PI/4);
      b.box(t.ink,x,y,z,.49*s,.49*s,.54*s,PI/4);
      e.box(t.light,x,y,z,.192*s,.192*s,.58*s,PI/4);
    }else{
      const bird=crane(x>0?0xfef8eb:0xe4e5f5);
      bird.scale.setScalar(s);bird.position.set(x,y,z);bird.rotation.y=x;group.add(bird);
    }
  }
  for(const side of [-1,1]){
    for(let k=0;k<5;k++){
      lantern(side*4.99,4.15+Math.cos(k*1.86)*.68,z0-2-k*3,k%2===0?1.22:.92);
      if(k===1||k===3)lantern(side*6.11,5.38,z0-2-k*3,.84);
    }
  }
  for(const p of islands){
    if(p.bay!==i)continue;
    const {x,z,side,far}=p;
    for(const [h,r,y,col] of [[.175,1.14,.09,t.dark],[.08,1.08,.21,t.metal],[.28,.95,.39,t.accent],[.09,1.03,.57,t.dark]]){
      b.rod(col,x,y,z,r,h,i===2?8:48);
    }
    e.rod(t.light,x,.505,z,.965,.035,48);
    if(i===0||i===3||i===4||!far){
      const useCherry=(i===0||i===3)&&far;
      const tree=(useCherry?models.blossom:models.leaf).clone();
      tree.position.set(x,.617,z);tree.scale.setScalar(useCherry?1.23:1.91);
      tree.rotation.y=side*1.03+i+Number(far);
      group.add(tree);
      if(i===4)for(let k=0;k<4;k++){
        const bird=crane(k%2?0x302b42:0xfff6df);
        bird.position.set(x+Math.cos(k*1.9)*.62,3.01+k*.531,z+Math.sin(k*1.9)*.62);
        bird.rotation.y=k*1.67;bird.scale.setScalar(.69);group.add(bird);
        b.rod(t.ink,bird.position.x,(bird.position.y+7.4)*.5,bird.position.z,.004,7.4-bird.position.y,5);
      }
    }else if(i===1||i===2){
      const pivot=new T.Group();group.add(pivot);pivot.position.set(x,2.23,z);
      const o=batch(pivot),l=batch(pivot);
      for(let j=0;j<3;j++)o.add(new T.TorusGeometry(1.21-j*.176,.037,7,i===1?64:6),j%2?t.light:t.metal,0,0,0,j*.96,side*.75*j,PI/4);
      l.add(new T.OctahedronGeometry(.42),t.light,0,0,0,0,0,0,1,2,1);
      for(const a of [-1,1])globe(l,t.metal,0,1.21*a,0,.079);
      o.finish(true);l.finish(false);turns.push([pivot,side]);
      b.rod(t.dark,x,.84,z,.32,.49);e.rod(t.light,x,1.13,z,.21,.097);
    }else{
      const fur=side<0?'#ffc161':'#fff5dc';
      globe(b,fur,x,1.31,z,.787,.848,.663);
      globe(b,'#fff5e8',x,1.26,z+.45,.531,.56,.285);
      globe(b,fur,x,2.19,z,.94,.82,.81);
      for(const s of [-1,1]){
        b.add(new T.ConeGeometry(.367,.747,18),fur,x+s*.567,2.872,z,0,0,-s*.22);
        b.add(new T.ConeGeometry(.193,.49,18),'#f29b8c',x+s*.57,2.84,z+.179,0,0,-s*.22);
        globe(b,t.dark,x+s*.354,2.22,z+.756,.085,.118,.043);
        globe(e,'#fffdfa',x+s*.334,2.27,z+.802,.026);
        globe(b,'#ff998d',x+s*.535,2.078,z+.637,.119,.059,.043);
        globe(b,fur,x+s*.622,1.42,z+.494,.217,.38,.179,s*.79);
        globe(b,fur,x+s*.39,.794,z+.351,.347,.24,.39);
      }
      globe(b,t.dark,x,2.061,z+.807,.083,.049,.05);
      b.rod(t.accent,x,1.657,z,.688,.152,40);globe(b,t.metal,x,1.601,z+.68,.153);
    }
  }
}

// One planar reflection target serves the entire floor. Only the small
// directional shadow map follows the player along the north-south axis.
function mirror(scene,tiles){
  const original=Reflector.ReflectorShader;
  const uniforms={...original.uniforms,stone:{value:null},reflecting:{value:true},shade:{value:null},projection:{value:null}};
  const shader={...original,uniforms,vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 refUV;
    varying vec3 ground;
    void main(){
      ground=(modelMatrix*vec4(position,1.)).xyz;
      refUV=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    uniform sampler2D stone,tDiffuse,shade;
    uniform mat4 projection;
    uniform bool reflecting;
    varying vec4 refUV;
    varying vec3 ground;
    void main(){
      vec2 st=vec2(clamp(ground.x/24.+.5,0.,1.),clamp(-ground.z/16.,0.,5.99999));
      float bay=floor(st.y);
      vec2 local=vec2(st.x,fract(st.y));
      vec2 index=vec2(mod(bay,2.),floor(bay*.5));
      vec2 uv=(index+clamp(local,.002,.998))/vec2(2.,3.);
      vec2 stepUV=st/vec2(2.,-3.);
      vec3 stoneColor=textureGrad(stone,vec2(uv.x,1.-uv.y),dFdx(stepUV),dFdy(stepUV)).rgb;
      vec3 color=stoneColor;
      if(reflecting){
        vec3 ray=cameraPosition-ground;
        float edge=1.-clamp(normalize(ray).y,0.,1.);
        float f=.117+.47*pow(edge,3.7);
        vec2 p=refUV.xy/refUV.w;
        vec3 mirror=texture2D(tDiffuse,p).rgb*.2;
        for(int i=0;i<8;i++){
          float a=float(i)*2.399;
          vec2 d=vec2(cos(a)*.0024,sin(a)*.009)*(.33+.16*float(i));
          mirror+=texture2D(tDiffuse,p+d).rgb*.10;
        }
        vec2 q=(projection*vec4(ground,1.)).xy*.5+.5;
        vec2 b=smoothstep(vec2(.41),vec2(.5),abs(q-.5));
        float shadow=(1.-textureLod(shade,q,1.46).r)*(1.-max(b.x,b.y));
        float distanceFade=smoothstep(19.,68.,length(ray));
        vec3 body=stoneColor*(.88-.62*shadow);
        color=mix(body,mirror,f*(1.-.48*shadow));
        color=mix(color,vec3(.055,.034,.081),distanceFade*.85);
      }
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`};
  const surface=new Reflector(new T.PlaneGeometry(halfWidth*2,length),{
    shader,textureWidth:832,textureHeight:480,multisample:0,clipBias:.001
  });
  const u=surface.material.uniforms;
  u.stone.value=tiles;surface.rotation.x=-PI/2;surface.position.z=-length/2;scene.add(surface);
  const light=new T.OrthographicCamera(-15,15,15,-15,.1,60);
  const crop=v(),sun=v(6,22,-11);
  const pass=new T.Scene();pass.background=new T.Color(0xffffff);
  const rt=new T.WebGLRenderTarget(512,512,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  u.shade.value=rt.texture;
  u.projection.value=new T.Matrix4();
  const pairs=[];
  function setCasters(actors){
    for(const {copy} of pairs){pass.remove(copy);copy.material.dispose()}
    pairs.length=0;
    for(const {root} of actors){
      const m=root.children.find(child=>child.isMesh&&child.geometry.getAttribute('rig')&&child.material.side===T.FrontSide);
      if(!m)continue;
      const {pose,stride}=m.material.uniforms;
      const copy=new T.Mesh(m.geometry,new T.ShaderMaterial({
        vertexShader:m.material.vertexShader,uniforms:{pose,stride},depthTest:false,
        fragmentShader:'void main(){gl_FragColor=vec4(0.,0.,0.,1.);}'
      }));
      copy.matrixAutoUpdate=false;
      pass.add(copy);pairs.push({copy,m,root});
    }
  }
  const draw=surface.onBeforeRender;
  surface.onBeforeRender=function(renderer,world,camera,...rest){
    if(!u.reflecting.value)return;
    const target=renderer.getRenderTarget();
    crop.set(0,0,camera.position.z);light.position.copy(crop).add(sun);
    light.lookAt(crop);light.updateMatrixWorld();
    u.projection.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
    for(const {copy,m,root} of pairs){
      copy.visible=root.visible&&m.visible;
      copy.matrix.copy(m.matrixWorld);copy.matrixWorldNeedsUpdate=true;
    }
    renderer.setRenderTarget(rt);renderer.render(pass,light);renderer.setRenderTarget(target);
    draw.call(this,renderer,world,camera,...rest);
  };
  return {setCasters,setReflections:value=>{u.reflecting.value=value},reflector:surface};
}

// A single point cloud carries the lantern bloom and motes of dust in each
// skylight. Fade beyond two rooms to keep distant sources from washing out.
function air(scene){
  const points=[],colors=[],settings=[],rnd=random(745);
  function place(x,y,z,col,r,a,phase){
    points.push(x,y,z);const color=new T.Color(col);
    colors.push(color.r,color.g,color.b);settings.push(r,a,phase);
  }
  for(const [i,t] of themes.entries()){
    const start=-i*stride;
    for(let k=0;k<130;k++){
      const x=rnd()*18-9,y=rnd()*6.6+.41,z=start-rnd()*15.9;
      place(x,y,z,k%2?t.light:'#fff4b5',rnd()*.035+.016,.76,rnd()*TAU+.01);
    }
    for(const s of [-1,1]){
      if(i!==4)for(let k=0;k<5;k++){
        place(s*4.99,4.15+Math.cos(k*1.86)*.68,start-2-k*3,i===2?t.metal:t.light,k%2?1.85:2.46,.26,0);
        if(k===1||k===3)place(s*6.11,5.38,start-2-k*3,t.light,1.82,.2,0);
      }
      for(let j=0;j<4;j++)place(s*11.13,4.56,start-2.30-3.8*j,t.light,1.49,.15,0);
      if(i===1||i===2)place(s*7.35,2.61,start-13.6,t.light,2.4,.29,0);
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,data] of [['position',points],['hue',colors],['settings',settings]]){
    g.setAttribute(name,new T.Float32BufferAttribute(data,3));
  }
  const time={value:0},scale={value:900};
  const m=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{time,scale},
    vertexShader:`
      attribute vec3 hue,settings;
      varying vec3 col;
      varying float opacity,halo;
      uniform float time,scale;
      void main(){
        vec3 p=position;
        float phase=settings.z;
        col=hue;
        halo=step(phase,.001);
        if(phase>0.){
          p.y=.36+mod(position.y+time*(.054+phase*.017),6.61);
          p.x+=.37*sin(time*.31+phase);
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float d=-eye.z;
        opacity=settings.y*(1.-smoothstep(15.,32.,d))*smoothstep(1.,3.3,d);
        if(phase>0.)opacity*=.64+.36*cos(phase+time*.83);
        else eye.z+=.46;
        gl_PointSize=clamp(scale*settings.x*projectionMatrix[1][1]/max(2.,2.*d),.5,475.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float opacity,halo;
      varying vec3 col;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float a=mix(1.-smoothstep(.19,1.,d),pow(max(0.,1.-d),2.),halo);
        gl_FragColor=vec4(col,a*opacity);
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Points(g,m);
  const size=new T.Vector2();
  cloud.onBeforeRender=renderer=>{scale.value=renderer.getRenderTarget()?.height||renderer.getDrawingBufferSize(size).y};
  scene.add(cloud);
  return time;
}

function glass(material){
  const varying='varying vec3 pos;\n';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pos=(modelMatrix*vec4(position,1.)).xyz;
    `);
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(cameraPosition-pos);
      float fresnel=pow(1.-abs(eye.x),3.);
      vec2 sky=pos.xz+vec2(-eye.x,eye.z)*((pos.y-7.97)/max(.005,-eye.y));
      float light=(1.-smoothstep(4.55,5.15,abs(sky.x)))*smoothstep(.10,.185,-eye.y);
      vec2 panes=abs(fract(sky/vec2(2.08,2.))-.5);
      float grid=smoothstep(.01,.095,min(panes.x,panes.y));
      outgoingLight+=vec3(1.,.849,.74)*(.055*fresnel+(.031+.15*fresnel)*light*grid);
      #include <opaque_fragment>
    `);
  };
}

function vault(i){
  const t=themes[i],rnd=random(232+i);
  return paint(512,512,(c,w,h)=>{
    fill(c,grad(c,0,h,t.sky,t.horizon,t.sky),0,0,w,h);
    glow(c,265,267,225,258,t.light);
    for(let k=0;k<330;k++)star(c,rnd()*w,rnd()*h,rnd()**5*7+1,'#fff6edc9');
  });
}
// Side walls and islands disappear behind a pier long before the central
// aisle leaves the frustum. Reject only objects whose entire box lies
// beyond the sightline through an intervening portal (in plan view).
function portalCull(scene,groups){
  const objects=groups.map(group=>{
    const list=[];
    for(const m of group.children){
      const {min,max}=new T.Box3().setFromObject(m).expandByScalar(m.isGroup ? .25 : .01);
      if(min.x<4.54&&max.x>-4.54)continue;
      list.push({m,min,max});
    }
    return list;
  });
  const previous=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,world,camera,...rest){
    previous.call(this,renderer,world,camera,...rest);
    const x=camera.matrixWorld.elements[12],z=camera.matrixWorld.elements[14];
    for(let i=0;i<groups.length;i++){
      const offset=z+i*stride;
      groups[i].visible=Math.abs(offset+8)<72;
      if(!groups[i].visible)continue;
      const distance=offset>0?offset:-stride-offset;
      for(const {m,min,max} of objects[i]){
        m.visible=true;
        if(distance<.15)continue;
        const sign=min.x>0?1:-1;
        const inside=sign>0?min.x:-max.x;
        const eye=sign*x;
        const depth=Math.max(Math.abs(z-min.z),Math.abs(z-max.z));
        if(depth>distance&&eye+(inside-eye)*distance/depth>4.58)m.visible=false;
      }
    }
  };
}

export async function makePromenade(scene,works){
  const frames=[],turns=[],groups=[],loader=new T.TextureLoader();
  const maps=await Promise.all(works.map(work=>loader.loadAsync(work.url)));
  for(const map of maps){map.colorSpace=T.SRGBColorSpace;map.anisotropy=6}
  const models={blossom:blossom(37),leaf:plant(742)};
  scene.background=new T.Color(0x42344f);
  scene.fog=new T.Fog(0x42344f,13,64);
  for(let i=0;i<6;i++){
    const group=new T.Group();scene.add(group);groups.push(group);
    const b=batch(group),e=batch(group);
    const name=signMap(i),scape=skyline(i),wall=wallMap(i);
    for(const side of [-1,1])printWall(group,b,e,i,side,works,maps,frames,wall);
    for(const far of [true,false])endWall(group,b,e,i,far,scape,name,!far&&!i?signMap(0,true):null);
    canopy(group,b,e,i,vault(i));
    ornament(group,b,e,i,turns,models);
    b.finish(true);e.finish(false);
    if(i===2)await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  const optics=mirror(scene,stone());
  const seconds=air(scene);
  portalCull(scene,groups);
  function step(t){
    seconds.value=t;
    for(const [pivot,sign] of turns){
      pivot.rotation.y=t*.54*sign;pivot.rotation.x=.25*Math.cos(t*.69);
      pivot.position.y=2.61+.141*Math.sin(t*1.77);
    }
  }
  return {frames,step,...optics};
}
