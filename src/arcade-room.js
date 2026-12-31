import {t} from './language.js';
import {lightCycle} from './sky-levels.js';
// Connected salons. Architecture uses the same octagonal wall planes
// as the collection and walking routes. Positive local Z faces into a room.
import * as T from 'three';
import {trimSalons} from './salon-design.js';
import {visibleSalons} from './arcade-sightlines.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {salons,arcadeWidth,arcadeLength} from './arcade-plan.js';

const {PI,cos,sin}=Math,half=PI/2,tau=2*PI,sides=[-1,1];
const oak=0xcf935d,walnut=0x824b2f,brass=0xe5ae62,opal=0xfff6cf;
// Plaster, woodwork, shadow moulding, metal trim, lamp and dome lining.
const finishes=[
  [0xffecd9,oak,walnut,brass,opal,0xfffefe],
  [0x989b9f,0x322c29,0x171923,0xbb8b59,0xffd6ae,0x635553],
  [0xfff7ce,0xfff3ce,0x996a38,0xe7b859,0xffffef,0xfff5cc],
  [0xc08c6d,0x733923,0x411d15,0xdba750,0xffdc97,0xa37453],
  [0xbcd4c4,0x487c6e,0x214443,0xdca259,0xffe7b4,0xb0dbd0],
  [0xf2baa2,0xbb7047,0x673a35,0xf7be8c,0xffdeb9,0xf5bf99],
  [0xe5d3b3,0x39725c,0x573529,0xe6b266,0xffebba,0xc9ceae],
  [0x738bc7,0x3d5480,0x201f41,0xb4eaff,0x83f5ff,0x607cd4],
  [0x706598,0x453754,0x231937,0xf8c881,0xffdfb2,0x514b8e]
];
const bridgePortal=(i,neighbor)=>(i===3&&neighbor===4)||(i===4&&neighbor===3);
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

// Reserve Sakura's south bay for VVIP in the hosted player only.
const hasWindow=(room,j)=>!(__PAGES__&&room.i===0&&j===4);

// Project the actual window openings onto one low-resolution floor light
// map. Canvas Y follows world Z. Artwork pools track the hanging, including
// extra salons and corners that have changed from windows into lightboxes.
function bouncedLight(){
  const scale=14;
  return paint(2*arcadeWidth*scale,arcadeLength*scale,c=>{
    fill(c,'#948787',0,0,c.canvas.width,c.canvas.height);
    c.translate(arcadeWidth*scale,arcadeLength*scale);c.scale(scale,scale);
    for(const room of salons){
      glow(c,room.x,room.z,10.8,10.8,'#ffe3ba68');
      glow(c,room.x,room.z,5.2,5.2,'#38202ab4');
      room.walls.forEach(({x,z,nx,nz,count,door,width},j)=>{
        c.save();c.transform(nz,-nx,nx,nz,x,z);
        const r=width>9?2.15:3;
        if(!door&&(width>9||!count)&&hasWindow(room,j)){
          glow(c,0,1.95,r+2,4.4,'#fff6dccd');
          c.save();c.transform(1,0,.29,.78,0,0);
          c.fillStyle=grad(c,0,.58,0,5.4,'#fff7d5aa','#ffefcdba','#ffecd461');
          for(let k=-3;k<3;k++)c.fillRect(k*r/3+.05,.62,r/3-.09,2.86);
          for(let k=0;k<12;k++){
            c.beginPath();c.moveTo(0,3.58);c.ellipse(0,3.58,r,2.2,0,k*PI/12+.025,(k+1)*PI/12-.025);
            c.fill();
          }
          c.restore();
        }
        for(const u of (count===2?[-4.2,4.2]:count?[0]:[]))glow(c,u,.68,2.25,2.8,'#ffdfaec2');
        for(const s of sides)glow(c,s*width*.5,0,2.16,2.3,'#3b1d27ad');
        if(!door)glow(c,0,0,width,.57,'#381722d5');
        c.restore();
      });
    }
  });
}

function floor(scene){
  const base=Reflector.ReflectorShader;
  const mirror=new Reflector(new T.PlaneGeometry(arcadeWidth*2,arcadeLength),{
    textureWidth:720,textureHeight:408,multisample:0,clipBias:.001,
    shader:{...base,uniforms:{...base.uniforms,stone:{value:null},marble:{value:null},lightMap:{value:null},live:{value:true}},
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
      fragmentShader:`uniform sampler2D stone,tDiffuse,lightMap,marble;
        uniform bool live;uniform vec3 dayTint;uniform float clock;
        varying vec3 world;
        varying vec2 st;
        varying vec4 ray;
        void main(){
          vec3 grain=texture2D(stone,st).rgb;
          // Distinct stone in the ink room, smoked parquet under the
          // collections with low ambient light and the blue light sculpture.
          if(abs(world.x)<11. && world.z>-22.)grain=texture2D(marble,st).rgb;
          if(world.x>11. && world.z<-22. && world.z>-44.)grain*=vec3(.47,.41,.41);
          if(world.z<-44. && world.z>-66. && world.x>-11.)grain*=vec3(.19,.34,.72);
          vec2 uv=st/vec2(3.,${arcadeLength/22}.);
          vec3 pool=texture2D(lightMap,uv).rgb;
          vec3 base=grain*(.38+1.35*pool);
          vec3 d=cameraPosition-world;
          if(live){
            // A satin varnish softens vertical edges. Nearest footsteps
            // stay sharper than views across an entire salon.
            float grazing=1.-abs(normalize(d).y);
            vec2 p=ray.xy/ray.w;
            float pore=clamp(.4-grain.r,-.15,.18);
            p+=vec2(.003,.008)*pore;
            vec2 offset=vec2(.0013,.0031)*(.74+grazing*.65+pore);
            vec3 reflected=texture2D(tDiffuse,p).rgb*.24;
            for(int i=1;i<=4;i++){
              float a=float(i)*2.39996;
              reflected+=texture2D(tDiffuse,p+offset*sqrt(float(i))*vec2(cos(a),sin(a))).rgb*.19;
            }
            float f=.155+.43*grazing*grazing;
            base=mix(base,reflected*vec3(1.,.937,.84),f);
          }
          base*=dayTint*(1.+pool*.08*sin(clock*.13+world.x*.38));
          gl_FragColor=vec4(mix(base,vec3(1.,.896,.738),1.-exp(-dot(d,d)*.00032)),1.);
          #include <colorspace_fragment>
        }`}
  });
  mirror.rotation.x=-half;mirror.position.set(0,0,-arcadeLength/2);scene.add(mirror);
  const u=mirror.material.uniforms;u.dayTint={value:new T.Color(0xffffff)};u.clock={value:0};u.stone.value=parquet();u.lightMap.value=bouncedLight();
  u.marble.value=marble();
  const render=mirror.onBeforeRender,target=mirror.getRenderTarget();
  mirror.onBeforeRender=function(renderer,scene,camera){
    if(!u.live.value)return;
    // Keep the same pixel budget when a phone rotates.
    const portrait=camera.aspect<1;
    target.setSize(portrait?408:720,portrait?720:408);
    if(this.userData.low&&this.userData.painted&&++this.userData.turn%3)return;
    this.userData.painted=true;
    this.userData.turn??=0;
    render.call(this,renderer,scene,camera);
  };
  return {
    floorLight:u,quality(low){mirror.userData.low=low},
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
function marble(){
  const tile=paint(768,768,(c,w,h)=>{
    const random=seed(85);
    fill(c,grad(c,0,0,w,h,'#1b1e25','#3c4048','#141926','#463e3b','#26252c'),0,0,w,h);
    function vein(x,z,u,v,thickness,depth){
      const dx=u-x,dz=v-z;
      if(depth<=0){
        line(c,'#a1bbcf0b',thickness*7,x,z,u,v);
        line(c,'#ecdacb29',thickness,x,z,u,v);return;
      }
      const jitter=(random()-.5)*.46;
      const a=(x+u)/2+dz*jitter,b=(z+v)/2-dx*jitter;
      vein(x,z,a,b,thickness,depth-1);
      vein(a,b,u,v,thickness,depth-1);
      if(random()<.075)vein(a,b,a+dz*.7,b-dx*.7,thickness*.4,depth-1);
    }
    for(let i=-4;i<8;i++)vein(117*i,-6,117*i-453,789,1.9*random()+.42,7);
    for(let j=0;j<8;j++){
      const x=j*96;
      line(c,'#0d131bce',1,x,0,x,w);line(c,'#0d131bce',1,0,x,w,x);
      line(c,'#ebcb9144',1,x+1,0,x+1,w);line(c,'#ebcb9144',1,0,x+1,w,x+1);
    }
    c.translate(384,384);
    for(const r of [123,125,130,225])circle(c,r,'#e2b873',r===125?2:1);
  });
  tile.wrapS=tile.wrapT=T.RepeatWrapping;return tile;
}
function parquet(){
  const map=paint(1760,1760,(c,w,h)=>{
    const rand=seed(92);
    c.translate(w/2,h/2);fill(c,'#563732',-880,-880,w,h);
    // Book-matched oak blocks, ray flecks and mitred brass inlay.
    c.save();c.rotate(PI/4);
    for(let j=-18;j<18;j++){
      const dy=j%2?54:-54;
      for(let i=-75;i<75;i++){
        c.save();c.translate(j*72,i*18+(dy<0?54:0));c.transform(1,dy/72,0,1,0,0);
        fill(c,['#bd8152','#cb9867','#c3895c','#d4a878','#b58259','#cd9568'][Math.floor(rand()*6)],.45,.45,71.35,17.3);
        for(let k=0;k<9;k++){
          const t=1+15*rand();
          line(c,k%2?'#fff5c536':'#67351d36',.3+rand(),0,t,19,t+rand()*1.8,36,t-rand()*1.3,50,t+rand(),72,t);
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
function moonlight(){
  return paint(1024,864,(c,w,h)=>{
    const rnd=seed(1703);
    fill(c,grad(c,0,0,0,h,'#141632','#413b74','#aa6097','#563c72','#10182b'),0,0,w,h);
    for(let i=0;i<253;i++)oval(c,'#ffeee6bd',rnd()*w,rnd()*400,rnd()*1.85+.4);
    glow(c,329,247,205,192,'#ebb5ffac');oval(c,'#ffebcd',329,247,65);
    for(let i=0;i<57;i++){
      const x=rnd()*w,y=369+rnd()*177,d=17+rnd()*37;
      fill(c,i%2?'#161635':'#231d46',x,y,d,554-y);
      for(let j=y+5;j<550;j+=9)for(let a=3;a<d-4;a+=6)
        if(rnd()>.54)fill(c,rnd()<.38?'#fed690':'#72b5d8',x+a,j,3,4);
    }
    for(let i=0;i<3;i++){
      const x=528+111*i;
      polygon(c,'#232343',x,311,x+78,311,x+67,544,x-32,544);
      for(let j=0;j<40;j++)line(c,j%2?'#fee0aa':'#97bcfe',1.3,x+2-j*.64,321+5.3*j,x+73-j*.28,321+5.3*j);
    }
    polygon(c,'#f1b187',464,289,908,289,881,315,505,315);
    fill(c,'#fff8c2',462,285,447,5);
    glow(c,638,287,312,83,'#fab397a3');
    for(let i=0;i<2190;i++){
      const x=rnd()*w,y=557+rnd()*(h-557);
      fill(c,x>473&&x<830?'#ffb27569':x<355&&x>298?'#fffadb99':'#7dbafb49',x,y,2+rnd()*35,1+rnd()*2);
    }
  });
}
function panorama(index){
  if(index===3)return moonlight();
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

// Woven silk panels with a scalloped fan motif, warm lamp pools and
// dark seams under the cornice. Draw once per wall type.
function fans(c,w,h,size){
  c.save();c.lineWidth=1.2;
  for(let y=-1;y<=h/size+1;y++)for(let x=-1;x<=w/(size*2);x++){
    const u=(x*2+y%2)*size,v=y*size;
    c.beginPath();c.arc(u,v,size,PI,tau);
    for(let k=1;k<8;k++){
      const a=PI*k/8;
      c.moveTo(u-.07*size*cos(a),v-.07*size*sin(a));c.lineTo(u-size*cos(a),v-size*sin(a));
    }
    c.strokeStyle='#81523020';c.stroke();
    c.beginPath();c.arc(u,v,size-3,PI,tau);
    c.strokeStyle='#fff5d439';c.stroke();
  }
  c.restore();
}
function plaster(kind){
  const long=kind==='portal'||kind==='bay';
  return paint(long?1200:708,660,(c,w,h)=>{
    const rand=seed(42);
    fill(c,grad(c,0,0,0,h,'#573745','#b99482','#debfac','#f6e4d0','#ead0bc','#937160'),0,0,w,h);
    fans(c,w,h,36);
    for(let i=0;i<18000;i++)fill(c,i%2?'#fffef842':'#72422e15',rand()*w,rand()*h,1+rand()*2,1);
    for(let x=0;x<w;x+=3)fill(c,'#51291c0c',x,0,1,h);
    for(const s of sides)glow(c,w/2+s*w/2,320,73,690,'#40222185');
    glow(c,w/2,50,w,62,'#fff4b9ac');
    if(kind==='portal'){
      glow(c,w/2,119,337,161,'#ffdfa1a8');
      for(const s of sides)glow(c,w/2+s*226,382,100,412,'#3d1b1f72');
    }else if(kind!=='panel'){
      glow(c,w/2,258,w*.58,402,'#ffffeedb');
    }
    for(const u of (long?[-420,420]:kind==='panel'?[0]:[])){
      const x=w/2+u;
      glow(c,x,365,213,289,'#fff6ccfa');
      glow(c,x,231,105,43,'#34141b7c');
      glow(c,x,261,129,62,'#fff8cdee');
      for(const s of sides)glow(c,x+s*141,446,36,238,'#fff5d6c8');
      glow(c,x,588,182,35,'#3c142489');
    }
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
// A hexagonal faceted drop. Tint each cut separately so the strands catch
// a different glint as the eye moves without a transparency sorting pass.
function crystal(){
  const vertices=[],colors=[];
  const at=(k,r,h)=>[cos(k*PI/3)*r,h,sin(k*PI/3)*r];
  for(let k=0;k<6;k++){
    const a=at(k,.56,0),b=at(k+1,.56,0),c=at(k,1,-.73),d=at(k+1,1,-.73);
    vertices.push(...a,...b,...c,...b,...d,...c,...c,...d,0,-1,0);
    const amber=new T.Color([0xe7aa68,0xfff0d2,0xffca7b,0xfffcf0,0xa56a46,0xfff8da][k]);
    for(let i=0;i<9;i++)colors.push(...amber.toArray());
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  return g;
}

// One billboard batch for warm halos around actual opal bulbs. Keep depth
// testing so an arm, painting or branch can pass between the eye and lamp.
function lampGlow(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=position.xy*instanceMatrix[0][0];
        st=2.*uv-1.;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 st;
      void main(){
        float s=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(1.,.69,.32,s*s*s*s*.23);
      }`
  });
}

// Share geometry and materials across salons. Arches use real openings.
function fittings(scene){
  const batches=new Map(),obj=new T.Object3D();
  let room=0;
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,8,6),ring=new T.TorusGeometry(1,.017,5,48);
  const arc=new T.TorusGeometry(1,.03,4,24,PI),ribbon=new T.TorusGeometry(1,.018,4,16);
  const metal=new T.MeshPhongMaterial({specular:0x9c774b,shininess:47});
  const wood=new T.MeshLambertMaterial({map:timber()});
  const porcelain=new T.MeshBasicMaterial();
  function draw(geo,mat){
    const key=geo.uuid+mat.uuid;
    if(!batches.has(key))batches.set(key,{geo,mat,list:[]});
    const list=batches.get(key).list;
    return (c,x,y,z,w=1,h=1,d=1,ry=0,rz=0,rx=0)=>{
      obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();
      list.push([obj.matrix.clone(),new T.Color(c),1<<room]);
    };
  }
  function flush(){
    const parts=[];
    for(const {geo,mat,list} of batches.values()){
      if(!list.length)continue;
      const mesh=new T.InstancedMesh(geo,mat,list.length);
      list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      scene.add(mesh);
      // Bound the complete batch once. Keep one draw per finish and only
      // rewrite its visible instances when an opening comes into view.
      mesh.computeBoundingSphere();
      parts.push({mesh,list});
    }
    batches.clear();
    let previous=-1;
    return (eye,camera)=>{
      const mask=trimSalons(visibleSalons(eye),salons,camera);
      if(mask===previous)return;
      previous=mask;
      for(const {mesh,list} of parts){
        let i=0;
        for(const [m,c,bit] of list){
          if(!(mask&bit))continue;
          mesh.setMatrixAt(i,m);mesh.setColorAt(i++,c);
        }
        mesh.count=i;mesh.visible=i>0;
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      }
    };
  }
  const window=panel('window'),flat=panel('flat');
  const quartz=new T.MeshPhongMaterial({vertexColors:true,specular:0xffecd0,shininess:16,emissive:0x683f24});
  const wall=kind=>draw(kind==='portal'?panel('door'):flat,new T.MeshBasicMaterial({map:plaster(kind)}));
  return {
    wood:draw(cube,wood),trim:draw(cube,metal),led:draw(cube,porcelain),orb:draw(ball,porcelain),
    arch:draw(arc,wood),iron:draw(arc,metal),lace:draw(ribbon,metal),hoop:draw(ring,metal),loop:draw(ring,porcelain),
    wall:wall('panel'),bay:wall('bay'),view:wall('view'),portal:wall('portal'),
    drop:draw(crystal(),quartz),aura:draw(new T.PlaneGeometry(),lampGlow()),
    glass:[0,1,2,3].map(i=>draw(window,new T.MeshBasicMaterial({map:panorama(i)}))),
    draw,flush,select(i){room=i}
  };
}

function wayfinding(scene){
  const height=168*salons.length;
  const drawSigns=(c,w)=>{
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
      const translated=t(name);
      if(translated===name)text(c,name,570,89,'bold 76px Georgia,serif','#40322d',703);
      else{
        text(c,translated,570,67,'bold 65px "Songti SC","Songti TC",serif','#40322d',700);
        text(c,name,570,124,'bold 34px Georgia,serif','#744e31',700);
      }
      line(c,'#8b5f36',7,962,111,962,55,942,75,962,55,982,75);
      c.restore();
    }
  };
  const map=paint(1024,height,drawSigns);
  window.addEventListener('languagechange',()=>{
    drawSigns(map.image.getContext('2d'),1024);map.needsUpdate=true;
  });
  const verts=[],uv=[],ix=[];
  for(const {i:room,walls} of salons)for(const {door,neighbor,x,z,nx,nz} of walls){
    if(!door)continue;
    const n=verts.length/3;
    for(const j of [0,1])for(const k of [0,1]){
      const u=(k-.5)*4.38;
      const y=bridgePortal(room,neighbor)?2.389+j*.593:5.32+j*.705;
      verts.push(x+u*nz+.206*nx,y,z-u*nx+.206*nz);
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
  const [plaster,oak,walnut,brass,opal]=finishes[room.i]||finishes[0];
  const accent=new T.Color(room.color),ivory=new T.Color(plaster);
  const tint=ivory.clone().lerp(accent,room.i>0&&room.i<=8?.17:long?.39:.61);
  const walk=bridgePortal(room.i,face.neighbor);
  if(walk){
    for(const s of sides)at(wall,tint,s*4.2,0,.002,3.604,6.6,1);
    at(wood,walnut,0,6.27,.015,4.84,.675,.28);
  }else if(door)at(portal,tint,0,0,.002,1,1,1);
  else at(long?kit.bay:count?wall:kit.view,tint,0,0,.002,width+.005,6.6,1);
  for(const s of sides){
    const post=s*(width/2-.07);
    at(wood,oak,post,3.25,.045,.145,6.5,.12);
    at(trim,brass,post-s*.064,3.21,.11,.019,6.33,.032);
    // Fluted pilasters with a brass capital and a stone foot.
    at(wood,walnut,post,5.87,.096,.207,.49,.162);
    at(trim,brass,post,5.61,.122,.218,.068,.204);
    at(wood,walnut,post,.308,.101,.199,.616,.159);
    at(trim,brass,post,.625,.125,.214,.058,.202);
    if(door){
      at(wood,oak,s*4.2,.106,.035,3.59,.212,.07);
      at(trim,brass,s*4.2,.227,.031,3.59,.027,.058);
      at(wood,walnut,s*2.515,1.52,.065,.23,3.04,.175);
      for(const t of sides)at(trim,brass,s*(2.51+t*.079),1.52,.17,.031,3.05,.044);
      at(wood,oak,s*2.51,3.04,.072,.33,.107,.206);
      at(led,opal,s*2.41,1.52,.127,.018,3.04,.022);
    }
  }
  if(walk){
    // A second clear opening passes over the first gallery arch. Its
    // spanning beam carries the room label on the approach from either side.
    for(const side of sides){
      at(wood,walnut,side*2.51,4.56,.065,.23,3.04,.175);
      at(trim,brass,side*2.44,4.56,.153,.041,3.04,.042);
      at(led,opal,side*2.41,4.56,.13,.024,3.04,.022);
    }
    at(wood,walnut,0,2.698,.061,4.86,.681,.216);
    for(const y of [2.365,3.026,5.96])at(trim,brass,0,y,.154,4.86,.052,.037);
  }else if(door){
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
  if(!door&&(long||count===0)&&hasWindow(room,j)){
    // Panoramic bay behind a segmental fanlight.
    const sun=room.i===2;
    const r=long?2.15:sun?3.13:3,base=sun?.11:.58,h=sun?5.87:5.21,top=base+h*.57;
    const sky=room.i===8?3:sun?1:(room.i+j)%3;
    at(kit.glass[sky],0xffffff,0,base,.011,r,h,1);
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
    for(let k=sun?2:1;k<12;k+=sun?2:1){
      const a=PI*k/12,dx=r*cos(a),dy=h*.43*sin(a);
      at(trim,brass,dx*.5,top+dy*.5,.046,.033,Math.hypot(dx,dy),.048,-Math.atan2(dx,dy));
    }
    at(iron,brass,0,top,.12,r*.34,h*.155,1.3);
    at(orb,opal,0,top,.135,.137,.137,.102);
    kit.aura(opal,x+.27*nx,top,z+.27*nz,1.3);
  }else if(!long&&count===1){
    for(const s of sides){
      const offset=s*2.56;
      at(wood,oak,offset,3.1,.023,1.26,5.78,.044);
      for(let i=-7;i<=7;i++)at(wood,0xe4ad77,offset+i*.083,3.11,.075,.052,5.75,.078);
      at(trim,brass,offset,2.54,.194,.049,2.09,.172);
      for(const k of sides){
        at(trim,walnut,offset,2.54+k*.704,.226,.32,.084,.335);
        at(orb,opal,offset,2.54+k*.418,.245,.15,.27,.15);
        kit.aura(opal,x+offset*nz+.35*nx,2.54+k*.418,z-offset*nx+.35*nz,1.85);
      }
    }
  }
  if(room.i===3&&long){
    // Backlit, leather-bound editions line both tiers of the reading room.
    for(const side of sides){
      const offset=side*4.201;
      at(wood,walnut,offset,5.15,.061,2.91,1.41,.106);
      for(const t of sides)at(wood,oak,offset+t*1.44,5.15,.119,.091,1.54,.197);
      for(let r=0;r<3;r++){
        const y=4.439+r*.478;
        at(wood,oak,offset,y,.122,2.99,.056,.24);
        at(trim,brass,offset,y-.006,.246,2.91,.016,.018);
        for(let n=-10;n<=10;n++){
          const h=.31+.064*sin(n*3.74+j+r)+.039;
          at(trim,[0x91423a,0x236455,0x9d5d37,0xe3be84,0x3d3036][(n+10+j+r)%5],
            offset+n*.13,y+.036+h/2,.151,.116,h,.092);
          at(trim,brass,offset+n*.13,y+.118,.20,.11,.017,.015);
        }
      }
      at(led,opal,offset,5.866,.189,2.91,.041,.078);
    }
  }
  if((room.i===1||room.i===7||room.i===6)&&long){
    for(const s of sides)for(let k=0;k<6;k++){
      const x=s*(5.548+k*.058);
      at(room.i===7&&k===0?led:wood,room.i===7&&k===0?opal:walnut,x,3.27,.035,.034,5.64,.055);
    }
    for(const y of [4.58,5.901]){
      for(const s of sides)at(wood,oak,s*4.15,y,.025,2.88,.052,.064);
    }
  }
  // Deep continuous crown, backlit soffit, and individual gallery lamps.
  at(wood,oak,0,6.386,.078,width,.408,.185);
  at(wood,walnut,0,6.167,.124,width,.069,.24);
  at(led,opal,0,6.253,.201,width,.054,.07);
  at(trim,brass,0,6.095,.086,width,.022,.131);
  at(trim,brass,0,6.515,.158,width,.056,.142);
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
    fill(c,grad(c,0,-512,0,1024,'#4a7884','#d1f5f5','#457082'),-512,-512,w,h);
    circle(c,470,'#7abfc2',45);circle(c,429,'#fce4a0',43);
    glow(c,-146,-212,515,506,'#fffbe0');
    for(let j=0;j<32;j++){
      c.rotate(PI/16);
      if(j%2===0){
        c.beginPath();c.moveTo(0,-106);
        c.bezierCurveTo(-84,-245,-59,-396,0,-483);
        c.bezierCurveTo(59,-396,84,-245,0,-106);
        c.fillStyle='#f7fffcad';c.fill();c.strokeStyle='#a58a5a';c.lineWidth=3;c.stroke();
      }
      line(c,'#6e7060',3,0,-97,0,-510);
      line(c,'#fff9d8',2,3,-97,3,-510);
      diamond(c,0,-421,15,'#ae704f');diamond(c,0,-421,10,'#fffbde');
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
  // Sixteen painted coffers follow the ribs. A gold leaf rosette echoes
  // the amber centre of the stained-glass dome.
  const plaster=paint(384,512,(c,w,h)=>{
    fill(c,grad(c,0,0,0,h,'#78504b','#e1bd94','#ffffeb','#ffefd1','#ac7961','#54383d'),0,0,w,h);
    for(const x of [0,w])glow(c,x,276,73,448,'#5d332495');
    for(const inset of [26,31,37]){
      c.beginPath();
      if(c.roundRect)c.roundRect(inset,inset,w-inset*2,h-inset*2,74-inset);
      else c.rect(inset,inset,w-inset*2,h-inset*2);
      c.strokeStyle=inset===31?'#fff1b6':'#b18753';c.lineWidth=inset===31?5:2;c.stroke();
    }
    c.translate(w/2,h/2);
    for(let i=0;i<12;i++){
      c.rotate(PI/6);
      c.beginPath();c.moveTo(0,-23);c.quadraticCurveTo(-32,-57,0,-102);
      c.quadraticCurveTo(32,-57,0,-23);c.fillStyle='#f0c68c5e';c.fill();
      c.strokeStyle='#b889599f';c.stroke();
      diamond(c,0,-112,6,'#a36b39ae');
    }
    circle(c,24,'#a26842',5);circle(c,19,'#fffdd8',6);diamond(c,0,0,11,'#b77941');
  });
  plaster.wrapS=T.RepeatWrapping;plaster.repeat.x=16;
  const roof=kit.draw(cornice,new T.MeshBasicMaterial({map:plaster,side:T.DoubleSide}));
  const light=kit.draw(dome,new T.MeshBasicMaterial({map:skylight(),side:T.DoubleSide}));
  const wood=new T.MeshLambertMaterial({map:timber()});
  const ribs=[0,.5,1,1.5].map(i=>{
    const curve=new T.CatmullRomCurve3(Array.from({length:9},(_,j)=>point(i,j/8)));
    return kit.draw(new T.TubeGeometry(curve,8,i%1?.063:.123,5),wood);
  });
  const {hoop,loop,orb,trim,drop,aura}=kit;
  for(const {i,x,z,color} of salons){
    kit.select(i);
    const accent=new T.Color(color);
    const [,oak,walnut,brass,opal,lining]=finishes[i]||finishes[0];
    roof(new T.Color(lining).lerp(accent,.20),x,0,z);
    light(new T.Color(i===8?0x4778b1:i===7?0x9acafa:0xffffff).lerp(accent,.09),x,0,z);
    for(let j=0;j<4;j++)for(const rib of ribs)rib(oak,x,-.056,z,1,1,1,j*half);
    for(const [y,r,c] of [[8.29,4.69,walnut],[8.12,4.63,brass],[8.05,4.62,oak]])
      hoop(c,x,y,z,r,r,6,0,0,half);
    loop(opal,x,8.2,z,4.56,4.56,3,0,0,half);
    const y=(i===3||i===4?6.75:5.97)+.16*(i%3),radius=3.36+.19*(i%3),n=12+4*(i%3);
    if(i===1||i===4||i===6||i===7){
      // Paper lanterns, tea room pendants and a bank of tilted LED halos
      // replace the court chandelier in the four smaller themed galleries.
      if(i===7){
        for(let j=0;j<5;j++){
          const r=radius+j*.31;
          hoop(walnut,x,y+j*.36,z,r,r,4,j*.55,0,half+.163);
          loop(j%2?opal:0xc5b1ff,x,y+j*.36-.042,z,r,r,2.15,j*.55,0,half+.163);
        }
        continue;
      }
      hoop(oak,x,y,z,radius,radius,6,0,0,half);
      loop(opal,x,y-.07,z,radius,radius,1.5,0,0,half);
      for(let n=0;n<16;n++){
        const a=tau*(n+.5)/16,dx=cos(a),dz=sin(a);
        const px=x+radius*dx,pz=z+radius*dz;
        const fall=.53+(n%2)*.376;
        trim(brass,px,(9.36+y-fall)*.5,pz,.024,9.36-y+fall,.024);
        if(i===6){
          orb(opal,px,y-fall,pz,.181,.19,.181);
          trim(oak,px,y-fall+.093,pz,.48,.066,.48,-a);
          trim(brass,px,y-fall+.14,pz,.284,.067,.284,-a);
        }else{
          orb(i===4&&n%2===0?0xffb286:opal,px,y-fall,pz,.235,.345,.235);
          for(const s of sides)trim(walnut,px,y-fall+s*.313,pz,.27,.053,.27,-a);
          for(const dy of [-.156,0,.156]){
            const r=.235*(dy?.903:1);
            kit.lace(brass,px,y-fall+dy,pz,r,r,.6,0,0,half);
          }
        }
        aura(opal,px,y-fall,pz,1.4);
      }
      continue;
    }
    // Round lanterns, elongated drops and paired pearls alternate across
    // successive rows. The inner ring hangs just above the tree canopy.
    const row=Math.floor(i/3)%3;
    for(const [r,level] of [[radius,y],[radius-.67,y+.59]]){
      hoop(brass,x,level,z,r,r,4,0,0,half);
      loop(opal,x,level-.065,z,r,r,1.55,0,0,half);
    }
    // Fluted fringe in alternating lengths, attached to both brass bands.
    for(let k=0;k<n*8;k++){
      const a=k*tau/(n*8)+PI/8,dx=cos(a),dz=sin(a);
      const length=.26+.31*(.5+.5*cos(a*8))+.055*(k%2);
      drop(0xfff3db,x+dx*radius,y-.058,z+dz*radius,.052,length,.052,-a);
      if(k%2===0)drop(0xfff6ed,x+dx*(radius-.67),y+.54,z+dz*(radius-.67),.068,length+.11,.068,-a);
    }
    for(let k=0;k<n;k++){
      const a=k*tau/n+PI/8,dx=cos(a),dz=sin(a);
      const px=x+radius*dx,pz=z+radius*dz;
      if(k%(n/4)===0){
        trim(brass,px,(y+9.42)/2,pz,.028,9.42-y,.028);
        trim(brass,px-.335*dx,y+.295,pz-.335*dz,.89,.036,.036,-a,-.72);
      }
      const fall=row===1?.45+.17*(k%2):.48+.17*(k%2);
      trim(brass,px,y-fall*.5,pz,.023,fall+.08,.023);
      orb(k%4?opal:new T.Color(0xfffeee).lerp(accent,.35),px,y-fall-.088,pz,.099,row===1?.207:.126,.099);
      aura(opal,px,y-fall-.121,pz,1.15);
      drop(0xffffff,px,y-fall-.184,pz,.059,.184,.059,-a);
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
  for(const room of salons){
    kit.select(room.i);
    room.walls.forEach((face,j)=>buildWall(kit,room,face,j));
  }
  ceilings(kit);wayfinding(scene);
  const show=kit.flush();
  const surface=floor(scene),lights=lightCycle(scene,key,sky,surface.floorLight);
  return {...surface,step(t,dt,camera,light=1,low=false,pictures){
    show(camera?.position,camera);
    surface.quality(low);lights(t,dt,camera,light,low,pictures);
  }};
}
