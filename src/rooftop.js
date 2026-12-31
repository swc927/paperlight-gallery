// The rooftop uses its own geometry and projection, with the same zero-height
// walk surface and avatar scale as the gallery. All distant art is procedural.
import * as T from 'three';
import {t} from './language.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {bayPanorama,wrapBay,randomSequence,paint,halo,shade} from './roof-bay.js';
import {precipitation,terraceMaterial} from './roof-weather.js';
import {infinityWater} from './roof-water.js';

const {PI,sin,cos,abs}=Math,half=PI/2,tau=2*PI;
const signs=[-1,1];
const gilt=0xffcf80,brass=0xce8b49,dark=0x181930,opal=0xffe3ae,light=0xfff3cb;
const coral=0xb94954,blue=0x184661,cream=0xe8c5a4,leather=0x50304b;
const between=(x,a,b)=>Math.max(a,Math.min(b,x));
const rest=[-6.45,-2.18];
const palms=signs.flatMap(s=>[[10.25*s,1.23],[10.14*s,-9.21],[13.44*s,5.53],[13.35*s,13.74],[4.5*s,13.36]]);
const lights=signs.flatMap(s=>[[8.36*s,2.54],[4.16*s,2.54],[14.62*s,3.06],[14.62*s,-7.32],[5.28*s,11.68]]);
const seating=signs.flatMap(s=>rest.map(z=>[s*12.94,z]));
const lift={x:0,y:0,z:13.9},spawn={x:0,y:0,z:5.1},photo={x:0,y:0,z:3.45};

function constrain(p,pad=.42){
  p.x=between(p.x,-15+pad,15-pad);
  p.z=between(p.z,-12+pad,15-pad);
  function box(x,z,a,b){
    const dx=p.x-x,dz=p.z-z;
    a+=pad;b+=pad;
    if(abs(dx)>=a||abs(dz)>=b)return;
    if(a-abs(dx)<b-abs(dz))p.x=x+(dx>0?a:-a);
    else p.z=z+(dz>0?b:-b);
  }
  function disk(x,z,r){
    const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
    if(d>=r+pad)return;
    if(!d)p.x+=r+pad;
    else {p.x=x+dx*(r+pad)/d;p.z=z+dz*(r+pad)/d}
  }
  box(0,15,2.36,1.25);
  if(pad<=.15)return p;
  for(const [x,z] of palms)disk(x,z,.66);
  for(const [x,z] of lights)disk(x,z,.19);
  for(const [x,z] of seating)box(x,z+.28,1.13,1.68);
  // The central rectangle is swimmable. Furniture and outer rails stay solid.
  box(9.3,11.01,3.17,2.65);
  box(-9.3,10.24,3.27,2.23);
  p.x=between(p.x,-15+pad,15-pad);p.z=between(p.z,-12+pad,15-pad);
  return p;
}

// A single baked deck atlas includes contact shadows, lamp pools, marble
// variations, small parquet seams and champagne-brass inlay at the photo spot.
function deckFinish(mobile){
  const w=mobile?1024:2048,h=w*.9|0;
  return paint(w,h,c=>{
    const rng=randomSequence(321);
    c.translate(w*.5,h*12/27);c.scale(w/30,h/27);
    const fill=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
    const band=(x,y,r,w,color)=>{
      c.beginPath();c.arc(x,y,r,0,tau);
      c.strokeStyle=color;c.lineWidth=w;c.stroke();
    };
    fill('#0c1325',-15,-12,30,27);
    for(let i=0;i<36;i++)for(let j=-1;j<10;j++){
      const x=-15+j*3+i%2*1.5,z=-12+i*.75;
      const fg=shade(c,x,z,3,.75,['#382f42','#534054','#3b3347']);
      c.globalAlpha=.73+rng()*.27;
      fill(fg,x+.014,z+.007,2.98,.736);
      for(let k=0;k<8;k++){
        const y=z+rng()*.72;
        c.beginPath();c.moveTo(x+.019,y);
        c.bezierCurveTo(x+rng(),y-.04,x+2+rng(),y+rng()*.08,x+2.99,y-.03);
        c.strokeStyle=k%2?'#ffae9b1f':'#19153845';c.lineWidth=.018;c.stroke();
      }
      fill('#af848d6c',x,z,2.99,.014);
    }
    c.globalAlpha=1;
    halo(c,0,2,14,5,'#2397b4c4');
    for(const s of signs)halo(c,s*9,-4,4,12,'#20a8bdd5');
    for(const [x,z] of [[9.3,10.5],[-9.3,10.5],[0,14.1]]){
      halo(c,x,z,6,6,'#ffaf666b');halo(c,x,z,4,4,'#e9764a6f');
      halo(c,x,z,4.2,2.7,'#130a19db');
    }
    for(const [x,z] of seating){
      halo(c,x,z,2.3,2.1,'#070c23f0');halo(c,x,z,1.6,1.65,'#060c1dce');
    }
    for(const [x,z] of lights){
      halo(c,x,z,2.62,2.62,'#ff974691');
      halo(c,x,z,.78,.78,'#ffed98c8');
      halo(c,x,z,.44,.44,'#160c19fc');
    }
    for(const [x,z] of palms){
      halo(c,x,z,2.7,2.7,'#fe8c515f');
      halo(c,x,z,1.6,1.6,'#090a21fb');halo(c,x,z,1,1,'#060923fd');
    }
    for(const span of [0,.133]){
      c.lineWidth=.027;c.strokeStyle='#edbe79';
      c.strokeRect(-14.62+span,-11.68+span,29.24-2*span,26.38-2*span);
      c.strokeRect(-9.22-span,-10.22-span,18.44+2*span,12.44+2*span);
    }
    // Compass rose with faceted petals.
    const x=0,y=7.26;
    c.translate(x,y);
    for(const r of [2.65,2.53,2.15,1.79,.44,.37])band(0,0,r,r===2.53?.053:.02,'#d69c6f');
    for(let i=0;i<24;i++){
      c.rotate(PI/12);
      c.save();c.translate(0,2.32);c.rotate(PI/4);
      fill('#ecbf86',-.055,-.055,.11,.11);c.restore();
      const r=i%2===0?1.96:1.42;
      c.beginPath();c.moveTo(0,.43);c.lineTo(-.14,1.21);c.lineTo(0,r);c.lineTo(.14,1.21);
      c.closePath();c.strokeStyle='#d3ac83';c.lineWidth=.018;c.stroke();
      c.fillStyle=i%2?'#f4bb6c27':'#ffab7057';c.fill();
    }
  });
}

function deck(scene,mobile,pool,mirror){
  const surface=deckFinish(mobile);
  surface.anisotropy=mobile?2:4;
  const base=terraceMaterial(surface,mirror);
  function panel(x,z,w,h){
    const g=new T.PlaneGeometry(w,h);
    const uv=g.getAttribute('uv');
    for(let i=0;i<uv.count;i++){
      const a=(x+15+(uv.getX(i)-.5)*w)/30,b=(15-z+(uv.getY(i)-.5)*h)/27;
      uv.setXY(i,a,b);
    }
    const floor=new T.Mesh(g,base);
    floor.userData.skipWater=true;
    floor.position.set(x,0,z);floor.rotation.x=-half;scene.add(floor);
  }
  panel(0,8.5,30,13);panel(0,-11,30,2);
  for(const s of signs){
    panel(s*12,-4,6,12);
    pool.box(0x19cadb,9*s,-.07,-4,.025,.14,12,0,'glow');
    pool.box(0x89fff2,9.048*s,.004,-4,.068,.02,12.21,0,'glow');
    pool.box(brass,9.105*s,.008,-4,.042,.018,12.25);
    for(const z of [2,-10]){
      if(s===1)continue;
      // Keep the exact water line in the same plane as its three rim strips.
      const side=z===2?1:-1;
      pool.box(0x2dcfdd,0,-.07,z,18,.14,.024,0,'glow');
      pool.box(0x8bfbfa,0,.004,z+side*.048,18.1,.02,.068,0,'glow');
      pool.box(brass,0,.008,z+side*.105,18.21,.018,.042);
    }
  }
  return base;
}

// Two warm and cool key lights also illuminate live characters. Identical
// fixtures, cushions, palm fronds and glass panels share static draw batches.
function fittings(scene,mobile){
  const transforms=new Map(),glows=[];
  const materials={
    stone:new T.MeshStandardMaterial({roughness:.53,metalness:.25}),
    glass:new T.MeshBasicMaterial({transparent:true,opacity:.11,depthWrite:false}),
    glow:new T.MeshBasicMaterial({toneMapped:false})
  };
  const shapes={
    box:new T.BoxGeometry(1,1,1),soft:new RoundedBoxGeometry(1,1,1,1,.14),
    orb:new T.SphereGeometry(1,9,7),pot:new T.CylinderGeometry(1,.75,1,20),
    pipe:new T.CylinderGeometry(1,1,1,mobile?9:14),ring:new T.TorusGeometry(1,.035,4,mobile?12:18)
  };
  const matrix=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
  const scale=new T.Vector3(),at=new T.Vector3(),dir=new T.Vector3();
  function stamp(shape,ink,x,y,z,w,h,d,turn=0,type='stone'){
    const key=shape+':'+type;
    if(!transforms.has(key))transforms.set(key,{g:shapes[shape],m:materials[type],list:[]});
    if(typeof turn==='number')q.setFromAxisAngle(up,turn);
    else if(turn.isEuler)q.setFromEuler(turn);else q.copy(turn);
    matrix.compose(at.set(x,y,z),q,scale.set(w,h,d));
    transforms.get(key).list.push([matrix.clone(),new T.Color(ink)]);
  }
  function box(...args){stamp('box',...args)}
  function round(...args){stamp('soft',...args)}
  function cylinder(ink,x,y,z,r,h,lit=false){stamp('pipe',ink,x,y,z,r,h,r,0,lit?'glow':'stone')}
  function rod(ink,x,y,z,a,b,c,r,lit=false){
    dir.set(a-x,b-y,c-z);
    const len=dir.length();
    stamp('pipe',ink,(x+a)*.5,(y+b)*.5,(z+c)*.5,r,len,r,q.setFromUnitVectors(up,dir.normalize()),lit?'glow':'stone');
  }
  function rim(ink,x,y,z,r,lit=false){
    stamp('ring',ink,x,y,z,r,r,r,new T.Euler(-half,0,0),lit?'glow':'stone');
  }
  function shine(x,y,z,w,h,col){glows.push([x,y,z,w,h,new T.Color(col)])}
  function flush(){
    for(const {g,m,list} of transforms.values()){
      const mesh=new T.InstancedMesh(g,m,list.length);
      list.forEach(([mat,color],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,color)});
      mesh.computeBoundingSphere();scene.add(mesh);
    }
    const geometry=new T.BufferGeometry(),pos=[],offset=[],colors=[],index=[];
    for(const [x,y,z,w,h,color] of glows){
      const i=pos.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        pos.push(x,y,z);offset.push(w*u,h*v,u,v);colors.push(color.r,color.g,color.b);
      }
      index.push(i,i+1,i+2,i+2,i+3,i);
    }
    geometry.setIndex(index);
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('extent',new T.Float32BufferAttribute(offset,4));
    geometry.setAttribute('ink',new T.Float32BufferAttribute(colors,3));
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec4 extent;attribute vec3 ink;
        varying vec3 tint;varying vec2 uv1p;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          p.xy+=extent.xy; p.z+=.08;
          gl_Position=projectionMatrix*p;uv1p=extent.zw;tint=ink;
        }`,
      fragmentShader:`
        varying vec3 tint;varying vec2 uv1p;
        void main(){
          float a=max(0.,1.-length(uv1p));
          gl_FragColor=vec4(tint,a*a*.48);
        }`
    });
    scene.add(new T.Mesh(geometry,material));
  }
  return {stamp,box,cylinder,round,rod,rim,shine,flush};
}

function edge({box,cylinder}){
  for(const s of signs){
    for(let i=0;i<=9;i++){
      cylinder(brass,s*15,.54,-12+3*i,.032,1.06);
      cylinder(gilt,s*15,.125,-12+3*i,.061,.25);
    }
    box(brass,s*15,1.076,1.5,.06,.044,27);
    box(0x80aeff,s*15,.529,1.5,.024,1.058,27,0,'glass');
    box(gilt,s*15,.024,1.5,.061,.05,27,0,'glow');
    const z=s<0?-12:15;
    for(let i=1;i<10;i++){
      if(s<0&&i>1&&i<9)continue;
      cylinder(brass,-15+3*i,.54,z,.032,1.06);
    }
    if(s>0)box(brass,0,1.076,z,30,.044,.042);
    if(s>0)box(0x90afff,0,.53,z,30,1.058,.024,0,'glass');
    box(0xffd598,0,.024,z,30,.048,.074,0,'glow');
  }
}

// Curled, split palm leaves use an asymmetric hand-authored taper.
function palmsAndLanterns(kit,scene,mobile){
  const {stamp,cylinder,rim,rod,shine}=kit;
  const seed=randomSequence(322),pos=[],cols=[],ind=[],flex=[];
  for(const [x,z] of palms){
    stamp('pot',dark,x,.43,z,.65,.86,.65);
    rim(gilt,x,.84,z,.65);rim(brass,x,.73,z,.626);rim(gilt,x,.059,z,.5);
    cylinder(0x0b1627,x,.84,z,.62,.04);
    const h=3.35+seed()*.87;
    const topx=x+.42*(seed()-.5),topz=z+.49*(seed()-.5);
    rod(0x965347,x,.84,z,topx,h,topz,.125);
    for(let i=0;i<11;i++){
      const t=i/11,y=.95+t*(h-.85);
      rim(0xb87651,x+(topx-x)*t,y,z+(topz-z)*t,.136);
    }
    for(let k=0;k<5;k++){
      const a=tau*k/5;
      stamp('orb',0x357445,x+.29*cos(a),1.08,z+.29*sin(a),.14,.5,.14,new T.Euler(.7*sin(a),0,-.7*cos(a)));
    }
    for(let i=0;i<13;i++){
      const a=2.4*i+seed()*.52,l=(i<9?1.91:1.24)+.37*seed(),dx=l*cos(a),dz=l*sin(a);
      const L=i<9?-.42+seed()*.67:.65+seed()*.44;
      const leaf=new T.Color(i%2?0x318c74:0x287461);
      const segments=mobile?13:19;
      for(let k=0;k<segments;k++){
        const u=k/segments,v=(k+1)/segments;
        const pt=(t,side=0)=>{
          const r=.36*sin(PI*Math.pow(t,.8))*side;
          pos.push(topx+dx*t-dz*r/l,h+t*L+2.89*t*(1-t)-abs(r)*.56,topz+dz*t+dx*r/l);
          flex.push(t*t);
          const b=1-.38*t-.13*abs(side);
          cols.push(leaf.r*b,leaf.g*b,leaf.b*b);
        };
        const j=pos.length/3;
        pt(u);pt(v);
        for(const s of signs){pt(v+.009,s*.87);pt(v+.055,s)}
        ind.push(j,j+1,j+2,j+1,j+3,j+2,j,j+4,j+1,j+1,j+4,j+5);
      }
    }
    shine(x,1.08,z,.88,.99,0xfe7c35);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  geometry.setIndex(ind);geometry.computeVertexNormals();
  // The branch bases stay fixed while their tips bend in a passing breeze.
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const breeze={value:0};
  geometry.setAttribute('flex',new T.Float32BufferAttribute(flex,1));
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.wind=breeze;
    shader.vertexShader='attribute float flex; uniform float wind;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      float bend=flex*sin(wind+position.z*.86+position.x*1.27);
      transformed.x+=.085*bend;
      transformed.y+=.072*bend;
      transformed.z+=.041*bend;`);
  };
  scene.add(new T.Mesh(geometry,leaves));
  for(const [x,z] of lights){
    cylinder(dark,x,.348,z,.185,.696);
    cylinder(gilt,x,.176,z,.198,.052);
    cylinder(opal,x,.48,z,.2,.37,true);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      cylinder(brass,x+.202*cos(a),.48,z+.202*sin(a),.011,.4);
    }
    cylinder(gilt,x,.695,z,.22,.039);
    rim(brass,x,.28,z,.2);rim(gilt,x,.035,z,.195);
    shine(x,.51,z,.84,.9,0xffa044);
  }
  return breeze;
}

function placard(scene,label,x,y,z,w,h){
  const drawSign=c=>{
    c.save();
    c.fillStyle='#151325';c.fillRect(0,0,768,128);
    c.strokeStyle='#d6996f';c.lineWidth=2;c.strokeRect(8,8,752,112);
    c.fillStyle='#ffc47d';
    for(const d of [52,716]){
      c.save();c.translate(d,64);c.rotate(PI*.25);
      c.fillRect(-8,-8,16,16);c.restore();
    }
    c.font='bold 65px Georgia, serif';c.textBaseline='middle';c.textAlign='center';
    c.fillStyle='#fff1cb';c.shadowColor='#eca255';c.shadowBlur=12;
    const name=label.includes('↓')?t('Gallery')+' ↓':t('Marina Bay');
    c.fillText(/[一-龥]/.test(name)?name:label,384,67,604);
    c.restore();
  };
  const map=paint(768,128,drawSign);
  window.addEventListener('languagechange',()=>{
    drawSign(map.image.getContext('2d'));map.needsUpdate=true;
  });
  const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  sign.rotation.y=PI;sign.position.set(x,y,z);scene.add(sign);
}

function terraceSuites({box,cylinder,rod,rim,round,stamp,shine}){
  function lamp(x,y,z){
    cylinder(gilt,x,y+.034,z,.16,.068);
    cylinder(brass,x,y+.183,z,.023,.36);
    cylinder(opal,x,y+.41,z,.166,.233,true);
    rim(brass,x,y+.53,z,.17);
    shine(x,y+.44,z,.71,.71,0xff993e);
  }
  function drink(x,y,z,cup){
    cylinder(cream,x,y+.022,z,.16,.035);
    stamp('pot',cup,x,y+.11,z,.105,.146,.105);
    cylinder(0x4d1d19,x,y+.18,z,.09,.01);
    cylinder(0xd5b493,x,y+.187,z,.074,.008);
    stamp('ring',cream,x+.105,y+.115,z,.06,.06,.25);
  }
  // Daybeds, folded towels and tables on both sides of the pool.
  for(const [x,z] of seating){
    const s=Math.sign(x);
    round(dark,x,.187,z,2.05,.32,2.39);
    round(cream,x,.43,z,2.08,.22,2.44);
    for(const i of signs){
      round(0xf0bd98,x+s*.78,.856,z+i*.56,.2,1.07,1.1,new T.Euler(0,0,-.32*s));
      round(blue,x+s*.425,.736,z+i*.58,.27,.54,.86,new T.Euler(0,0,-.37*s));
      box(gilt,x,.32,z+i*1.18,1.98,.044,.035);
      round(leather,x-.58*s,.555,z+i*.542,.47,.044,1.09);
      box(gilt,x-.74*s,.58,z+i*.542,.026,.01,1.09);
      box(gilt,x-.68*s,.58,z+i*.542,.015,.01,1.09);
    }
    cylinder(brass,x,.26,z+1.58,.107,.49);
    cylinder(0x624448,x,.524,z+1.58,.386,.097);
    rim(gilt,x,.545,z+1.58,.383);
    lamp(x,.576,z+1.58);
  }
  // A deep banquette faces the pool. Warm leather bolsters, pendants and
  // a wide slatted canopy leave the view open on three sides.
  const x=-9.3,z=10.38;
  cylinder(0x262540,x,.01,z,2.56,.02);rim(brass,x,.015,z,2.52);
  round(leather,x,.36,z+1.29,5.48,.63,1.21);
  round(coral,x,1.03,z+1.85,5.45,1.05,.25);
  for(let j=-2;j<=2;j++){
    round(0xe4b594,x+j*1.02,.723,z+1.27,1.015,.222,1.06);
    round(j%2?blue:coral,x+j*1.02,1.066,z+1.48,.91,.69,.24,new T.Euler(-.19,.058*j,0));
    stamp('orb',gilt,x+j*1.02,1.07,z+1.34,.05,.05,.03);
  }
  for(const side of signs){
    const xx=x+side*2.3;
    round(leather,xx,.341,z-.15,1.09,.59,2.98);
    round(coral,xx+side*.46,.99,z-.15,.213,1.08,3.01);
    for(let i=-1;i<=1;i++){
      round(cream,xx,.718,z-.16+i*.98,.96,.25,.97);
      round(0xc05d46,xx+side*.224,1.052,z-.16+i*.98,.226,.68,.89,new T.Euler(0,0,-side*.23));
    }
    for(const s of signs){
      cylinder(dark,x+side*2.96,1.97,z+2.03*s,.074,3.94);
      cylinder(gilt,x+side*2.96,.28,z+2.03*s,.106,.56);
    }
    rod(gilt,x+side*1.91,3.96,z+.865,x+side*1.91,2.68,z+.865,.017);
    stamp('orb',light,x+side*1.91,2.67,z+.865,.198,.272,.198,0,'glow');
    shine(x+side*1.91,2.67,z+.865,.72,.72,0xff9639);
    box(brass,x+side*2.95,3.906,z,.124,.108,4.15);
    box(dark,x,3.934,z+side*2.03,6.23,.163,.187);
    box(gilt,x,3.882,z+side*2.13,6.14,.026,.013,0,'glow');
  }
  for(let i=-13;i<=13;i++)box(0x754a43,x+i*.228,4.058,z,.125,.091,4.46);
  cylinder(dark,x,.33,z-.22,.89,.62);
  cylinder(0x4b3848,x,.625,z-.22,1.095,.117);rim(gilt,x,.66,z-.22,1.062);
  lamp(x,.69,z-.22);
  for(const i of signs)drink(x+i*.594,.69,z-.29,0xf0bd86);
}

function poolBar(scene,{box,round,stamp,shine,cylinder,rim,rod}){
  const x=9.3,z=10.37;
  box(dark,x,1.915,z+2.72,5.98,3.83,.4);
  box(0x7e3949,x,2.22,z+2.49,5.6,2.56,.065,0,'glow');
  for(let row=0;row<3;row++){
    const y=1.35+row*.683;
    box(brass,x,y,z+2.33,5.61,.064,.365);
    box(opal,x,y+.054,z+2.38,5.55,.036,.12,0,'glow');
    for(let i=-9;i<=9;i++){
      const a=x+.263*i,b=z+2.269;
      const pigment=[0x368a92,0x285a50,0xd67c48,0x995054,0x262441][(i+9+row*2)%5];
      const h=.184+.06*((i+9+row)%3);
      cylinder(pigment,a,y+h/2+.035,b,.082,h);
      cylinder(pigment,a,y+h+.096,b,.032,.15);
      cylinder(gilt,a,y+h+.172,b,.035,.034);
      box(i%2?cream:dark,a,y+h/2+.027,b-.081,.111,.099,.012);
    }
  }
  for(const s of signs){
    box(gilt,x+s*2.128,2.25,z+2.205,.039,2.26,.19);
    box(dark,x+s*2.925,1.97,z+2.355,.25,3.94,.45);
    box(opal,x+s*2.924,2.02,z+2.122,.04,3.8,.048,0,'glow');
    cylinder(brass,x+s*2.83,1.948,z-.956,.056,3.896);
    cylinder(gilt,x+s*2.83,.58,z-.956,.091,1.16);
  }
  round(0x642c3f,x,.56,z-.493,5.886,1.12,.939);
  for(let i=-19;i<=19;i++)box(brass,x+i*.149,.6,z-.963,.045,.986,.047);
  box(gilt,x,.143,z-.99,5.85,.056,.034,0,'glow');
  round(0x292338,x,1.139,z-.5,6.1,.185,1.12);
  box(opal,x,1.089,z-1.06,5.9,.04,.023,0,'glow');
  box(dark,x,3.97,z+.773,6.24,.253,3.96);
  box(gilt,x,4.11,z+.773,6.27,.047,4.02);
  box(opal,x,3.85,z-1.22,6.19,.027,.022,0,'glow');
  for(let i=-2;i<=2;i++){
    const a=x+i*1.079,b=z-1.64;
    cylinder(dark,a,.055,b,.325,.108);
    cylinder(brass,a,.44,b,.088,.88);rim(gilt,a,.31,b,.264);
    cylinder(coral,a,.877,b,.38,.16);
    rim(brass,a,.82,b,.372);
    rod(brass,a,3.91,z-.51,a,2.84,z-.51,.017);
    stamp('pot',0xffcd8e,a,2.746,z-.51,.187,.297,.187,0,'glow');
    shine(a,2.715,z-.51,.73,.79,0xff9745);
    // Tinted fruit cocktails with citrus wheels.
    cylinder(gilt,a,1.246,z-.56,.082,.024);
    cylinder(opal,a,1.328,z-.56,.015,.154);
    stamp('pot',i%2?0xff786d:0xffad31,a,1.488,z-.56,.112,.183,.112);
    stamp('orb',0xecdf66,a+.082,1.576,z-.59,.064,.064,.015);
  }
  placard(scene,'M A R I N A   ·   B A Y',x,3.525,z+2.084,4.1,.645);
}

function glassLift(scene,{box,cylinder,rod,shine}){
  box(dark,0,.074,14.31,4.702,.148,1.26);
  box(0x144467,0,2.031,14.977,4.68,4.062,.08,0,'glass');
  for(const s of signs){
    const x=s*1.143;
    box(0x6cc5e7,x,1.803,13.89,2.262,3.44,.043,0,'glass');
    box(0x7393db,s*2.31,2.031,14.425,.04,4.052,1.08,0,'glass');
    box(brass,x,1.805,13.86,.049,3.405,.064);
    box(0x8fb6e9,x,.719,13.92,2.28,1.16,.027,0,'glass');
    for(const a of [.033,2.262]){
      box(gilt,s*a,1.84,13.86,.051,3.661,.084);
      box(gilt,s*a,1.84,14.994,.053,3.661,.087);
    }
    for(let j=0;j<4;j++){
      rod(gilt,2.221*s,.82+.243*j,13.844,.085*s,2.66+.243*j,13.844,.013);
    }
    for(const z of [13.841,14.954]){
      cylinder(dark,2.294*s,1.931,z,.115,3.862);
      cylinder(brass,2.294*s,1.76,z,.134,3.348);
      cylinder(opal,2.294*s,1.817,z-.09,.049,3.134,true);
      cylinder(gilt,2.294*s,.225,z,.177,.45);
    }
    shine(s*2.301,1.926,13.717,.495,2.01,0xff9445);
  }
  box(dark,0,3.837,14.296,4.904,.707,1.577);
  box(gilt,0,4.214,14.296,4.965,.054,1.69);
  box(0xffda90,0,3.46,13.571,4.858,.056,.093,0,'glow');
  placard(scene,'G A L L E R Y   ↓',0,3.835,13.499,4.338,.64);
}

export function createRooftop({mobile=false}={}){
  const scene=new T.Scene();
  const city=bayPanorama(mobile);
  wrapBay(scene,city);
  const water=infinityWater(scene,city,mobile);
  const kit=fittings(scene,mobile);
  const floor=deck(scene,mobile,kit,water.uniforms);
  const sky=precipitation(scene,mobile,water.uniforms);
  edge(kit);
  const breeze=palmsAndLanterns(kit,scene,mobile);
  // Furniture and elevator share the same material and instance batches.
  terraceSuites(kit);poolBar(scene,kit);glassLift(scene,kit);
  kit.flush();
  const moon=new T.HemisphereLight(0xc3dcff,0x947aab,1.63);
  const sun=new T.DirectionalLight(0xffd4a7,1.72);
  sun.position.set(-4,7,5);
  const rim=new T.DirectionalLight(0x5edcff,1.9);
  rim.position.set(4,3,-6);
  scene.add(moon,sun,rim);
  let weather='clear',day=false;
  function setWeather(next,nextDay){
    if(!['rain','snow','clear'].includes(next))next='clear';
    if(next===weather&&day===!!nextDay)return;
    weather=next;day=!!nextDay;
    const clear=weather==='clear';
    bayPanorama(mobile,day,weather,city);
    scene.background.set(day?(clear?0x246cbd:0x446786):clear?0x030a21:0x0d142d);
    water.weather(weather==='rain',day);
    sky.field.visible=!clear;
    floor.uniforms.snow.value=weather==='snow'?1:0;
    moon.color.set(day?0xddefff:0xc3dcff);
    moon.groundColor.set(day?0xffd7af:0x947aab);
    moon.intensity=day?2.31:1.63;
    sun.color.set(day?0xffedca:0xffd4a7);
    sun.intensity=(day?2.44:1.72)*(clear?1:.71);
    rim.color.set(day?0xabe8ff:0x5edcff);
    rim.intensity=day?1.4:1.9;
  }
  const built=[...scene.children];
  const swimmers=[];
  function step(t,dt,camera,low=false){
    breeze.value=t*1.17;
    sky.step(low);
    swimmers.length=0;
    for(const root of scene.children){
      const s=root.userData.swim;
      if(!s||(!root.visible&&!root.userData.localSwimmer))continue;
      const p=root.position;
      swimmers.push({id:String(root.userData.bearNumber),x:p.x,z:p.z,speed:s.speed,yaw:root.rotation.y,phase:s.phase,impact:s.impact});
    }
    water.step(t,low,camera,swimmers);
  }
  function dispose(){
    const seen=new Set();
    for(const child of built){
      if(child.isInstancedMesh)child.dispose();
      if(child.geometry)seen.add(child.geometry);
      if(child.material){seen.add(child.material);if(child.material.map)seen.add(child.material.map)}
      scene.remove(child);
    }
    water.dispose();for(const x of seen)x.dispose();
  }
  return {scene,step,setWeather,constrain,spawn:{...spawn},yaw:0,lift:{...lift},photo:{...photo},dispose};
}
