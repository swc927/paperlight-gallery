// Connected salons. Architecture uses the same octagonal wall planes
// as the collection and walking routes. Positive local Z faces into a room.
import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {salons,arcadeWidth,arcadeLength} from './arcade-plan.js';

const {PI,cos,sin}=Math,half=PI/2,tau=2*PI,sides=[-1,1];
const oak=0xcf935d,walnut=0x824b2f,brass=0xe5ae62,opal=0xfff6cf;
const num=n=>String(n).padStart(2,'0');

function paint(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function fill(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
function grad(c,x,y,w,h,...colors){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
}
function glow(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  fill(c,g,-1,-1,2,2);c.restore();
}
function line(c,color,w,...coords){
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function circle(c,r,color,w=2){
  c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function diamond(c,x,y,r,col){
  c.save();c.translate(x,y);c.rotate(PI*.25);fill(c,col,-r,-r,2*r,2*r);c.restore();
}
function text(c,str,x,y,font,col,w){
  c.font=font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(str,x,y,w);
}
function seed(s){
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}

function floor(scene){
  const base=Reflector.ReflectorShader;
  const mirror=new Reflector(new T.PlaneGeometry(arcadeWidth*2,arcadeLength),{
    textureWidth:720,textureHeight:408,multisample:0,clipBias:.001,
    shader:{...base,uniforms:{...base.uniforms,stone:{value:null},live:{value:true}},
      vertexShader:`uniform mat4 textureMatrix;
        varying vec3 world;
        varying vec2 st;
        varying vec4 ray;
        void main(){
          st=uv*vec2(3.,${arcadeLength/22}.);
          world=(modelMatrix*vec4(position,1.)).xyz;
          ray=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`uniform sampler2D stone,tDiffuse;
        uniform bool live;
        varying vec3 world;
        varying vec2 st;
        varying vec4 ray;
        void main(){
          vec3 base=texture2D(stone,st).rgb;
          vec3 d=cameraPosition-world;
          if(live){
            vec2 p=ray.xy/ray.w,offset=vec2(.0014,.004);
            vec3 reflected=texture2D(tDiffuse,p).rgb*.24;
            for(int i=1;i<=4;i++){
              float a=float(i)*2.39996;
              reflected+=texture2D(tDiffuse,p+offset*sqrt(float(i))*vec2(cos(a),sin(a))).rgb*.19;
            }
            float f=.029+.155*pow(1.-abs(normalize(d).y),3.);
            base=mix(base,reflected,f);
          }
          gl_FragColor=vec4(mix(base,vec3(1.,.896,.738),1.-exp(-dot(d,d)*.00032)),1.);
          #include <colorspace_fragment>
        }`}
  });
  mirror.rotation.x=-half;mirror.position.set(0,0,-arcadeLength/2);scene.add(mirror);
  const u=mirror.material.uniforms;u.stone.value=parquet();
  const render=mirror.onBeforeRender;
  mirror.onBeforeRender=function(...args){if(u.live.value)render.apply(this,args)};
  return {
    setReflections(on){u.live.value=on},
    setCasters(actors){for(const {root,shadow} of actors)if(shadow)shadow.visible=root.visible}
  };
}

function polygon(c,color,...xy){
  c.beginPath();
  for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function oval(c,color,x,y,w,h=w,angle=0){
  c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill();
}
function parquet(){
  const map=paint(1760,1760,(c,w,h)=>{
    const rand=seed(92);
    c.translate(w/2,h/2);fill(c,'#88603e',-880,-880,w,h);
    // Book-matched oak blocks, ray flecks and mitred brass inlay.
    c.save();c.rotate(PI/4);
    for(let j=-18;j<18;j++){
      const dy=j%2?54:-54;
      for(let i=-75;i<75;i++){
        c.save();c.translate(j*72,i*18+(dy<0?54:0));c.transform(1,dy/72,0,1,0,0);
        fill(c,['#dcab76','#deb982','#e1b37d','#ecc793','#d8ad7a','#e3ba88'][Math.floor(rand()*6)],.45,.45,71.35,17.3);
        for(let k=0;k<6;k++){
          const t=1+15*rand();
          line(c,k%2?'#fff5c524':'#82361f15',.3+rand(),0,t,25,t+rand(),42,t-rand(),72,t);
        }
        c.restore();
      }
    }
    c.restore();
    for(let i=0;i<4;i++){
      c.rotate(half);
      for(const t of [787,791,806,817]){
        const a=475+(t-817)*.41;
        line(c,t===806?'#fce09f':'#83562c',t===806?5:1.8,-a,-t,a,-t,t,-a);
      }
      for(let k=0;k<2;k++){
        const x=k===0?0:636;
        glow(c,x,-712,k===0?710:392,178,'#76412260');
      }
      glow(c,0,-846,766,67,'#7442236b');
    }
    // Baked patches of afternoon sunlight through the clerestory.
    c.save();c.rotate(-.37);
    for(let i=-2;i<=2;i++){
      const x=i*156;
      for(let j=0;j<3;j++){
        c.shadowColor='#ffe6a1';c.shadowBlur=16;
        fill(c,'#fff8d43b',x+34*j,-710+j*101,139,92);
      }
    }
    c.restore();
    glow(c,0,0,418,418,'#452c25b5');
    for(const r of [287,294,313,320,525,529])circle(c,r,r===294||r===529?'#ffe2a6':'#966333',r===313?4:2);
    for(let j=0;j<48;j++){
      c.rotate(tau/48);
      line(c,'#84552d',1.35,0,-293,9,-304,0,-313,-9,-304,0,-293);
      diamond(c,0,-304,4,'#ffedb2');
      if(j%6===0){
        diamond(c,0,-527,14,'#896445');diamond(c,0,-527,11,'#fbdb8f');
      }
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

// Stippled tree crowns over distant ridges and a harbour. A raised wooden
// surround, projecting sill, fanlight and glazing bars sit in front of it.
function panorama(index){
  return paint(1280,1024,(c,w,h)=>{
    const rand=seed(415+index),sun=310+310*index;
    const sky=['#83bdd2','#94b9df','#e8bb9b'][index];
    fill(c,grad(c,0,0,0,635,sky,'#daf0ed','#fff4d8'),0,0,w,635);
    glow(c,sun,349,369,369,'#fff8dce0');oval(c,'#fffee8',sun,349,63);
    for(let i=0;i<48;i++){
      const x=rand()*w,y=410*rand();
      for(let j=0;j<6;j++)oval(c,'#fffef620',x+34*j,y-12*rand(),24+54*rand(),7+16*rand());
    }
    for(let k=0;k<3;k++){
      const tops=[];
      for(let i=0;i<=80;i++){
        const x=i*16;
        tops.push(x,465+k*47+40*sin(i*.106+index+k)+16*cos(i*.28+k)+6*rand());
      }
      polygon(c,['#adc2c5','#99b6b6','#799e99'][k],0,640,...tops,w,640);
    }
    for(let i=0;i<(index===1?90:50);i++){
      const x=rand()*w,b=9+rand()*35,y=624-rand()*(index===1?205:76);
      fill(c,i%3?'#d3dbcf':'#9eafb2',x,y,b,638-y);
      fill(c,'#849ea5',x,y,b*.23,638-y);
      for(let t=y+5;t<627;t+=10)fill(c,'#587d875e',x+b*.31,t,b*.64,4);
    }
    if(index===1){
      for(const x of [612,738,864]){
        polygon(c,'#e7e8d9',x,365,x+71,365,x+82,608,x-12,608);
        polygon(c,'#6f979e',x+13,375,x+61,375,x+64,608,x-4,608);
        for(let j=383;j<604;j+=6)fill(c,'#eaf4ed88',x+5,j,56,2);
      }
      polygon(c,'#748c8f',560,348,991,348,970,371,603,371);
      fill(c,'#f9f6dd',557,342,434,7);
    }
    fill(c,grad(c,0,626,0,399,'#bddbdd','#7ab1b5','#558689'),0,626,w,398);
    for(let i=0;i<1800;i++){
      const x=w*rand(),y=627+397*rand();
      fill(c,Math.abs(x-sun)<75+rand()*100?'#fff5cc85':'#f2f8e952',x,y,3+rand()*66,.7+rand()*2.8);
    }
    for(const x of [381,752,889]){
      const y=673+101*rand(),r=43+46*rand();
      polygon(c,'#fffce3',x,y,x-7,y-r,x-37,y);
      polygon(c,'#fff4c6',x+5,y,x-4,y-r*.72,x+30,y);
      polygon(c,'#7d5946',x-46,y+4,x+35,y+4,x+21,y+13,x-35,y+13);
    }
    const leaf=index===2?['#993f30','#b04c32','#df8450','#f29957','#f5b975']:
      ['#2e5749','#476f50','#608b5d','#92b968','#c4d878'];
    function crown(x,y,r){
      for(let i=0;i<148;i++){
        const a=rand()*tau,d=r*Math.sqrt(rand()),dy=sin(a)*d*.58;
        const n=Math.max(0,Math.min(4,Math.floor(2+rand()*1.6-4*dy/r)));
        oval(c,leaf[n],x+d*cos(a),y+dy,4+rand()*13,3+rand()*6,rand()*PI);
      }
    }
    for(let i=0;i<49;i++)crown(27*i,988-87*rand(),56+rand()*45);
    for(const s of sides){
      c.save();c.translate(s===-1?w:0,0);c.scale(s,1);
      line(c,'#584535',33,41,1024,104,694,80,448,150,151,230,0);
      for(let i=0;i<9;i++){
        const y=805-i*98,x=101+rand()*226;
        line(c,'#624837',9,87,y+94,x*.78,y+17,x,y-20);
        crown(x,y-60,77+rand()*90);
      }
      for(let i=0;i<6;i++)crown(124*i,rand()*156-41,128);
      c.restore();
    }
    glow(c,sun,321,453,496,'#fff7d45e');
    fill(c,grad(c,0,0,0,h,'#ffefcb24','#d9fffe24','#caffdd0b'),0,0,w,h);
  });
}

function plaster(){
  return paint(640,640,(c,w,h)=>{
    fill(c,grad(c,0,0,0,h,'#bfa88d','#fffde9','#ffffff','#fffef6','#eee2d5','#c4aa8f'),0,0,w,h);
    const rand=seed(42);
    for(let i=0;i<32000;i++)fill(c,i%2?'#fffef836':'#b677560b',rand()*w,rand()*h,1+rand()*2,1);
    for(const s of sides)glow(c,320+s*329,316,64,514,'#75411a46');
  });
}
function timber(){
  return paint(128,512,(c,w,h)=>{
    const rand=seed(20);
    fill(c,grad(c,0,0,w,0,'#dfb179','#fff0cd','#f6d8ae','#fff0d7','#c59a65'),0,0,w,h);
    for(let i=0;i<152;i++){
      const x=rand()*w;
      line(c,i%2?'#8e512d27':'#fff8c834',rand()*2.2,x,0,x+rand()*4,186,x+1,255,x-2,512);
    }
  });
}

// The wood, plaster, glazing and the small brass fittings each share a
// batch across the grid. The arch cut-out is actual wall geometry.
function panel(kind){
  if(kind==='flat')return new T.PlaneGeometry(1,1).translate(0,.5,0);
  const opening=kind==='door',s=new T.Shape();
  const w=opening?6:1,h=opening?6.6:1;
  if(opening){
    s.moveTo(-w,0);s.lineTo(-2.4,0);s.lineTo(-2.4,3.04);
    s.absellipse(0,3.04,2.4,1.75,PI,0,true);
    s.lineTo(2.4,0);s.lineTo(w,0);s.lineTo(w,h);s.lineTo(-w,h);
  }else{
    s.moveTo(-1,0);s.lineTo(1,0);s.lineTo(1,.57);
    s.absellipse(0,.57,1,.43,0,PI,false);
  }
  s.closePath();
  const shape=new T.ShapeGeometry(s,18);
  const {uv,position:p}=shape.attributes;
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(2*w),p.getY(i)/h);
  return shape;
}
function fittings(scene){
  const batches=new Map(),obj=new T.Object3D();
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,8,6),ring=new T.TorusGeometry(1,.017,5,48);
  const arc=new T.TorusGeometry(1,.03,4,28,PI);
  const metal=new T.MeshPhongMaterial({specular:0x9c774b,shininess:47});
  const wood=new T.MeshLambertMaterial({map:timber()});
  const porcelain=new T.MeshBasicMaterial();
  function draw(geo,mat){
    const key=geo.uuid+mat.uuid;
    if(!batches.has(key))batches.set(key,{geo,mat,list:[]});
    const list=batches.get(key).list;
    return (c,x,y,z,w=1,h=1,d=1,ry=0,rz=0,rx=0)=>{
      obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();
      list.push([obj.matrix.clone(),new T.Color(c)]);
    };
  }
  function flush(){
    for(const {geo,mat,list} of batches.values()){
      if(!list.length)continue;
      const mesh=new T.InstancedMesh(geo,mat,list.length);
      list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      scene.add(mesh);
    }
    batches.clear();
  }
  const window=panel('window'),plasterWall=new T.MeshBasicMaterial({map:plaster()});
  return {
    wood:draw(cube,wood),trim:draw(cube,metal),led:draw(cube,porcelain),orb:draw(ball,porcelain),
    arch:draw(arc,wood),iron:draw(arc,metal),hoop:draw(ring,metal),loop:draw(ring,porcelain),
    wall:draw(panel('flat'),plasterWall),portal:draw(panel('door'),plasterWall),
    glass:[0,1,2].map(i=>draw(window,new T.MeshBasicMaterial({map:panorama(i)}))),
    draw,flush
  };
}

function wayfinding(scene){
  const height=168*salons.length;
  const map=paint(1024,height,(c,w)=>{
    for(const {i,name,color} of salons){
      c.save();c.translate(0,168*i);
      fill(c,'#44352d',0,0,w,168);
      fill(c,'#fff2d4',9,8,1006,152);fill(c,'#b18a54',15,14,994,140);
      fill(c,'#fcf1d8',18,17,988,134);
      c.save();c.translate(110,84);
      oval(c,'#493a31',0,0,56);circle(c,51,'#'+new T.Color(color).getHexString(),4);
      text(c,num(i+1),0,5,'bold 54px Georgia,serif','#fff0cf',84);
      c.restore();
      fill(c,'#bd904e',192,36,3,96);
      text(c,name,570,89,'bold 76px Georgia,serif','#40322d',703);
      line(c,'#8b5f36',7,962,111,962,55,942,75,962,55,982,75);
      c.restore();
    }
  });
  const verts=[],uv=[],ix=[];
  for(const {walls} of salons)for(const {door,neighbor,x,z,nx,nz} of walls){
    if(!door)continue;
    const n=verts.length/3;
    for(const j of [0,1])for(const k of [0,1]){
      const u=(k-.5)*4.38;
      verts.push(x+u*nz+.206*nx,5.32+j*.705,z-u*nx+.206*nz);
      uv.push(k,1-(neighbor*168+4+(1-j)*160)/height);
    }
    ix.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
  scene.add(new T.Mesh(g,new T.MeshBasicMaterial({map})));
}

function buildWall(kit,room,face,j){
  const {x,z,nx,nz,width,door,count}=face;
  const rotation=Math.atan2(nx,nz),long=width>9;
  function at(part,c,u,y,d,w,h,depth,roll=0){
    part(c,x+u*nz+d*nx,y,z-u*nx+d*nz,w,h,depth,rotation,roll);
  }
  const {wall,portal,trim,wood,led,orb,arch,iron}=kit;
  const accent=new T.Color(room.color),ivory=new T.Color(0xfff6eb);
  const tint=ivory.clone().lerp(accent,long?.26:.5);
  if(door)at(portal,tint,0,0,.002,1,1,1);
  else at(wall,tint,0,0,.002,width+.005,6.6,1);
  for(const s of sides){
    const post=s*(width/2-.07);
    at(wood,oak,post,3.25,.045,.145,6.5,.12);
    at(trim,brass,post-s*.064,3.21,.11,.019,6.33,.032);
    if(door){
      at(wood,oak,s*4.2,.106,.035,3.59,.212,.07);
      at(trim,brass,s*4.2,.227,.031,3.59,.027,.058);
      at(wood,walnut,s*2.515,1.52,.065,.23,3.04,.175);
      for(const t of sides)at(trim,brass,s*(2.51+t*.079),1.52,.17,.031,3.05,.044);
      at(wood,oak,s*2.51,3.04,.072,.33,.107,.206);
      at(led,opal,s*2.41,1.52,.127,.018,3.04,.022);
    }
  }
  if(door){
    at(arch,oak,0,3.04,.078,2.52,1.87,3.5);
    at(iron,brass,0,3.04,.079,2.424,1.778,1.98);
    at(iron,brass,0,3.04,.059,2.633,1.968,1.15);
    at(wood,walnut,0,5.674,.09,4.45,.752,.21);
    at(trim,brass,0,5.674,.181,4.42,.744,.038);
    for(const s of sides){
      at(led,opal,0,5.68+s*.388,.139,4.24,.024,.058);
      at(wood,oak,s*2.37,5.67,.057,.078,.55,.104);
      at(orb,opal,s*2.37,5.67,.153,.093,.132,.085);
    }
  }else{
    at(wood,oak,0,.106,.035,width,.212,.07);
    at(trim,brass,0,.227,.031,width,.027,.058);
  }
  if(!door&&(long||count===0)){
    // Panoramic bay behind a segmental fanlight. Raking sunlight is also
    // painted on the floor below these windows.
    const r=long?2.15:3,base=.58,h=5.21,top=base+h*.57;
    at(kit.glass[(room.i+j)%3],0xffffff,0,base,.011,r,h,1);
    at(wood,oak,0,base-.046,.14,2*r+.34,.137,.295);
    at(trim,brass,0,base-.082,.284,2*r+.325,.021,.026);
    at(wood,walnut,0,top,.092,r*2,.094,.09);
    at(arch,oak,0,top,.068,r+.04,h*.43+.041,3.4);
    at(iron,brass,0,top,.048,r-.094,h*.43-.09,1.92);
    for(const s of sides){
      at(wood,oak,s*(r+.031),base+h*.285,.064,.164,h*.57,.146);
      for(let k=0;k<3;k++)at(wood,oak,s*(r+.159+k*.076),base+h*.285,.033,.048,h*.57,.092);
    }
    for(let i=-2;i<=2;i++)
      at(wood,walnut,r*i/3,base+h*.285,.048,.042,h*.57,.048);
    for(let k=1;k<12;k++){
      const a=PI*k/12,dx=r*cos(a),dy=h*.43*sin(a);
      at(trim,brass,dx*.5,top+dy*.5,.046,.033,Math.hypot(dx,dy),.048,-Math.atan2(dx,dy));
    }
    at(iron,brass,0,top,.12,r*.34,h*.155,1.3);
    at(orb,opal,0,top,.135,.137,.137,.102);
  }else if(!long&&count===1){
    for(const s of sides){
      const offset=s*2.56;
      at(wood,oak,offset,3.1,.023,1.26,5.78,.044);
      for(let i=-7;i<=7;i++)at(wood,0xe4ad77,offset+i*.083,3.11,.075,.052,5.75,.078);
      at(trim,brass,offset,2.54,.194,.049,2.09,.172);
      for(const k of sides){
        at(trim,walnut,offset,2.54+k*.704,.226,.32,.084,.335);
        at(orb,opal,offset,2.54+k*.418,.245,.15,.27,.15);
      }
    }
  }
  // Deep continuous crown, backlit soffit, and individual gallery lamps.
  at(wood,oak,0,6.386,.078,width,.408,.185);
  at(wood,walnut,0,6.167,.124,width,.069,.24);
  at(led,opal,0,6.253,.201,width,.054,.07);
  for(const u of (long?[-4.2,4.2]:count===2?[-1.76,1.76]:count===1?[0]:[])){
    // Each light fitting sits above the 3.71 m upper edge of its lightbox.
    for(const s of sides)at(trim,brass,u+s*.47,4.051,.235,.034,.041,.47);
    at(trim,walnut,u,4.08,.437,1.41,.114,.16);
    at(led,opal,u,4.02,.445,1.36,.04,.146);
    at(trim,brass,u,4.14,.424,1.46,.039,.184);
  }
}

function skylight(){
  return paint(1024,1024,(c,w,h)=>{
    c.translate(512,512);
    fill(c,grad(c,0,-512,0,1024,'#b6dfe8','#f6ffff','#b7dee4'),-512,-512,w,h);
    glow(c,-146,-212,515,506,'#fffbe0');
    for(let j=0;j<32;j++){
      c.rotate(PI/16);
      if(j%2===0){
        c.beginPath();c.moveTo(0,-106);
        c.bezierCurveTo(-84,-245,-59,-396,0,-483);
        c.bezierCurveTo(59,-396,84,-245,0,-106);
        c.fillStyle='#fdf5cf8a';c.fill();c.strokeStyle='#b29b68';c.lineWidth=3;c.stroke();
      }
      line(c,'#6e7060',3,0,-97,0,-510);
      line(c,'#fff9d8',2,3,-97,3,-510);
      diamond(c,0,-421,10,'#a9945e');diamond(c,0,-421,6,'#fffbde');
    }
    for(const r of [83,92,99,225,387,393,453,488,496])circle(c,r,'#977654',r===92?7:3);
    for(let i=0;i<8;i++){c.rotate(PI/4);line(c,'#bd9558',3,0,-18,17,-48,0,-81,-17,-48,0,-18)}
    oval(c,'#f6db9b',0,0,15);
  });
}

// The octagonal spring line turns gradually into the circular lantern.
function ceilings(kit){
  const corners=[[6,11],[-6,11],[-11,6],[-11,-6],[-6,-11],[6,-11],[11,-6],[11,6]];
  function point(i,t){
    const j=Math.floor(i)%8,[x,z]=corners[j],[a,b]=corners[(j+1)%8];
    const u=x+(a-x)*(i%1),v=z+(b-z)*(i%1),s=1-t+4.62*t/Math.hypot(u,v);
    return new T.Vector3(u*s,6.58+1.77*sin(t*half),v*s);
  }
  function surface(sample){
    const g=new T.PlaneGeometry(1,1,64,8),{position:p,uv}=g.attributes;
    for(let j=0;j<p.count;j++){
      const [x,y,z,u,v]=sample(uv.getX(j),uv.getY(j));
      p.setXYZ(j,x,y,z);uv.setXY(j,u,v);
    }
    g.computeVertexNormals();return g;
  }
  const cornice=surface((u,t)=>[...point(u*8,t).toArray(),u,t]);
  const dome=surface((u,t)=>{
    const a=u*tau,x=cos(a)*t,z=sin(a)*t;
    return [x*4.66,8.32+1.8*(1-t*t),z*4.66,.5+x*.5,.5+z*.5];
  });
  const plaster=paint(512,256,(c,w,h)=>{
    fill(c,grad(c,0,0,0,h,'#ffe7c1','#fffbee','#fff6de','#eff6f5','#cba783'),0,0,w,h);
    for(let y=0;y<h;y+=16)fill(c,'#ad845624',0,y,w,.8);
  });
  const roof=kit.draw(cornice,new T.MeshBasicMaterial({map:plaster,side:T.DoubleSide}));
  const light=kit.draw(dome,new T.MeshBasicMaterial({map:skylight(),side:T.DoubleSide}));
  const wood=new T.MeshLambertMaterial({map:timber()});
  const ribs=[0,.5,1,1.5].map(i=>{
    const curve=new T.CatmullRomCurve3(Array.from({length:9},(_,j)=>point(i,j/8)));
    return kit.draw(new T.TubeGeometry(curve,8,i%1?.063:.123,5),wood);
  });
  const {hoop,loop,orb,trim}=kit;
  for(const {i,x,z,color} of salons){
    const accent=new T.Color(color);
    roof(new T.Color(0xfffefe).lerp(accent,.20),x,0,z);
    light(new T.Color(0xffffff).lerp(accent,.09),x,0,z);
    for(let j=0;j<4;j++)for(const rib of ribs)rib(oak,x,-.056,z,1,1,1,j*half);
    for(const [y,r,c] of [[8.29,4.69,walnut],[8.12,4.63,brass],[8.05,4.62,oak]])
      hoop(c,x,y,z,r,r,6,0,0,half);
    loop(opal,x,8.2,z,4.56,4.56,3,0,0,half);
    const y=5.85+.16*(i%3),radius=3.1+.19*(i%3),n=12+4*(i%3);
    // Round lanterns, elongated drops and paired pearls alternate across
    // successive rows. The inner ring hangs just above the tree canopy.
    const row=Math.floor(i/3)%3;
    for(const [r,level] of [[radius,y],[radius-.67,y+.59]]){
      hoop(brass,x,level,z,r,r,4,0,0,half);
      loop(opal,x,level-.065,z,r,r,1.55,0,0,half);
    }
    for(let k=0;k<n;k++){
      const a=k*tau/n+PI/8,dx=cos(a),dz=sin(a);
      const px=x+radius*dx,pz=z+radius*dz;
      if(k%(n/4)===0){
        trim(brass,px,(y+9.42)/2,pz,.028,9.42-y,.028);
        trim(brass,px-.335*dx,y+.295,pz-.335*dz,.89,.036,.036,-a,-.72);
      }
      const drop=row===1?.27+.17*(k%2):.06+.085*(k%2);
      trim(brass,px,y-drop*.5,pz,.023,drop+.08,.023);
      orb(k%4?opal:new T.Color(0xfffeee).lerp(accent,.35),px,y-drop-.088,pz,.103,row===1?.207:.114,.103);
      if(row===2)orb(opal,px,y+.12,pz,.068,.086,.068);
    }
  }
}
export function makeArcade(scene){
  scene.background=new T.Color(0xfff6e3);scene.fog=new T.FogExp2(0xfff3df,.018);
  const key=new T.DirectionalLight(0xffedd5,1.43);
  key.position.set(-3,8,4);
  const sky=new T.HemisphereLight(0xfff9ed,0xe0b896,1.63);
  scene.add(key,sky);
  const kit=fittings(scene);
  for(const room of salons)room.walls.forEach((face,j)=>buildWall(kit,room,face,j));
  ceilings(kit);wayfinding(scene);kit.flush();
  return {...floor(scene),step(t,dt,camera){
    sky.intensity=1.63+.044*sin(t*.25);
    key.intensity=1.43+.052*cos(t*.33);
  }};
}
