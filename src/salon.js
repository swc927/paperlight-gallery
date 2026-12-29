// The collector's theatre. The shell, the clock and all fabrics are procedural.
// Only the twelve reversible prints carry data from the collection.
import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {makePiano} from './recital-piano.js';

const PI=Math.PI,TAU=PI*2,H=PI/2,sides=[-1,1],v=(...p)=>new T.Vector3(...p);
const gold=0xd99a51,shine=0xffdb8e,light=0xfff2c3,teal=0x163044,black=0x100f1b,wood=0x4c2131;
function seed(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
function paint(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  draw(el.getContext('2d'),w,h);
  const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function fill(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
function glow(c,x,y,w,h,col){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
  fill(c,g,-1,-1,2,2);c.restore();
}
function text(c,s,y,font,color,width){
  c.textAlign='center';c.textBaseline='middle';c.font=font;c.fillStyle=color;c.fillText(s,0,y,width);
}
function ring(c,r,color,thickness=1){
  c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=color;c.lineWidth=thickness;c.stroke();
}
function sparkle(c,x,y,r,col){
  c.beginPath();
  for(let i=0;i<8;i++){
    const a=TAU*i/8,t=i%2?r*.21:r;c.lineTo(x+t*Math.cos(a),y+t*Math.sin(a));
  }
  c.fillStyle=col;c.fill();
}
function stars(c,w,h,n){
  const rand=seed(n);
  for(let i=0;i<n;i++){
    const x=rand()*w,y=rand()*h,r=1+rand()**8*7;
    sparkle(c,x,y,r,i%3?'#fff9ceff':'#cceaff');
    if(r>4)glow(c,x,y,r*2.2,r*2.2,'#fdd59288');
  }
}
function panel(parent,map,x,y,z,w,h,angle=0){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
  mesh.position.set(x,y,z);mesh.rotation.y=angle;parent.add(mesh);return mesh;
}

// Reuse primitives even across the balcony and frame mouldings.
function fittings(scene){
  const cache=new Map(),cube=new T.BoxGeometry(),ball=new T.OctahedronGeometry();
  const rod=new T.CylinderGeometry(1,1,1,10),p=new T.Object3D();
  function add(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,lit=true){
    const key=g.uuid+(lit?'1':'0');
    if(!cache.has(key))cache.set(key,{g,lit,instances:[]});
    p.position.set(x,y,z);p.scale.set(w,h,d);p.rotation.set(rx,ry,rz);p.updateMatrix();
    cache.get(key).instances.push([p.matrix.clone(),new T.Color(c)]);
  }
  const box=(...args)=>add(cube,...args);
  const lamp=(c,x,y,z,w,h,d,rx,ry,rz)=>add(cube,c,x,y,z,w,h,d,rx,ry,rz,false);
  const post=(c,x,y,z,r,h)=>add(rod,c,x,y,z,r,h,r);
  const gem=(c,x,y,z,r,h)=>add(ball,c,x,y,z,r,h,r,0,0,0,false);
  function finish(){
    const metal=new T.MeshPhongMaterial({specular:0x392532,shininess:26});
    const unlit=new T.MeshBasicMaterial();
    for(const {g,lit,instances} of cache.values()){
      const items=new T.InstancedMesh(g,lit?metal:unlit,instances.length);
      instances.forEach(([m,c],i)=>{items.setMatrixAt(i,m);items.setColorAt(i,c)});
      scene.add(items);
    }
  }
  return {box,lamp,post,gem,add,finish};
}

// The floor gets one planar reflection pass. A wider vertical footprint
// softens distant reflections to suggest the grain of the polished inlay.
function floor(scene){
  const stone=paint(1536,2560,(c,w,h)=>{
    const rand=seed(970),s=w/14;
    fill(c,'#161623',0,0,w,h);
    for(let y=-1;y<h/s+1;y++)for(let x=-1;x<w/s+1;x++){
      const color=rand();
      fill(c,color<.33?'#1e2736':color<.66?'#222939':'#202637',x*s+1,y*s+1,s-2,s-2);
      c.save();c.translate(x*s,y*s);c.rotate(PI/4);
      fill(c,'#795846',-9,-9,18,18);fill(c,'#c59f66',-5,-5,10,10);c.restore();
      for(let i=0;i<40;i++)fill(c,'#f6d5a607',x*s,y*s+rand()*s,s,1);
    }
    c.translate(w/2,0);
    const line=(x,d,col)=>fill(c,col,x-d/2,0,d,h);
    for(const a of sides){
      for(const pos of [3.82,5.86]){
        line(a*pos*s,19,'#17141f');line(a*pos*s,3,'#eac58d');
        for(const b of sides)line((a*pos+b*.064)*s,1,'#ae804a');
      }
      for(let i=0;i<6;i++){
        glow(c,a*6.7*s,(6.5+3*i)*h/24,1.3*s,1.8*s,'#ffaf5455');
        glow(c,a*4*s,(6.5+3*i)*h/24,s,2.1*s,'#ffc39624');
      }
    }
    glow(c,0,5*s,5*s,2*s,'#ffcf7f52');
    c.translate(0,h/2);
    for(const r of [2.3,2.35,2.4,3.25,3.28,3.55,3.6])ring(c,r*s,'#b38c62',r===3.55?5:1.6);
    for(let i=0;i<24;i++){
      c.rotate(TAU/24);
      c.beginPath();c.moveTo(0,-.42*s);c.quadraticCurveTo(-.52*s,-1.75*s,0,-2.9*s);
      c.quadraticCurveTo(.52*s,-1.75*s,0,-.42*s);c.strokeStyle='#927453';c.lineWidth=1.8;c.stroke();
      sparkle(c,0,-3.1*s,i%3===0?16:7,'#f0c892');
      for(let j=0;j<5;j++){
        fill(c,'#ae895b',0,-3.50*s,j?1.5:4,j?6:16);
        c.rotate(TAU/120);
      }
      c.rotate(-TAU/24);
    }
    sparkle(c,0,0,98,'#deb07b');sparkle(c,0,0,72,'#291f23');
  });
  const base=Reflector.ReflectorShader;
  const mirror=new Reflector(new T.PlaneGeometry(14.2,24.2),{
    textureWidth:816,textureHeight:456,clipBias:.001,multisample:0,
    shader:{...base,uniforms:{...base.uniforms,stone:{value:null},live:{value:true}},
      vertexShader:`uniform mat4 textureMatrix;
        varying vec4 ray;
        varying vec2 st;
        varying vec3 pos;
        void main(){
          pos=(modelMatrix*vec4(position,1.)).xyz;
          st=uv;
          ray=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`uniform sampler2D tDiffuse,stone;
        uniform bool live;
        varying vec4 ray;
        varying vec2 st;
        varying vec3 pos;
        void main(){
          vec3 color=texture2D(stone,st).rgb;
          if(live){
            vec2 p=ray.xy/ray.w;
            vec3 reflected=texture2D(tDiffuse,p).rgb*.20;
            for(int i=1;i<=8;i++){
              float k=float(i);
              vec2 d=vec2(cos(k*2.39996)*.0015,sin(k*2.39996)*.0065)*sqrt(k);
              reflected+=texture2D(tDiffuse,p+d).rgb*.1;
            }
            float f=.075+.37*pow(1.-abs(normalize(cameraPosition-pos).y),3.);
            color=mix(color,reflected,f);
          }
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`}
  });
  mirror.position.z=-2;mirror.rotation.x=-H;scene.add(mirror);
  const u=mirror.material.uniforms;u.stone.value=stone;
  const draw=mirror.onBeforeRender;
  mirror.onBeforeRender=function(...args){if(u.live.value)draw.apply(this,args)};
  return {
    // Each actor already carries a contact shadow. Keep it above this mirror.
    setCasters(actors){for(const {shadow,root} of actors)shadow.visible=root.visible},
    setReflections(value){u.live.value=value}
  };
}


function moon(scene,kit){
  const {add,box,lamp,gem}=kit,Y=4.88,Z=-13.31;
  const landscape=paint(1536,1152,(c,w,h)=>{
    const random=seed(962);
    fill(c,'#090e23',0,0,w,h);
    glow(c,w/2,h*.5,w*.47,h*.55,'#236c96');
    glow(c,w/2,h*.72,w*.4,h*.25,'#a9e9ef99');
    stars(c,w,h,1284);
    for(let k=0;k<2;k++){
      for(let x=0;x<w;){
        const a=13+random()*67,y=h*(.60+k*.1+random()*.19),col=k?'#070e20':'#142942';
        fill(c,col,x,y,a,h-y);
        fill(c,col,x+a*.27,y-a*.23,a*.46,a*.27);
        if(random()<.21)fill(c,col,x+a*.47,y-a*1.9,3,2*a);
        for(let i=x+4;i<x+a-4;i+=7)for(let j=y+5;j<h;j+=11){
          if(random()<.56)fill(c,random()<.7?'#fbc687af':'#effffbbc',i,j,3,5);
        }
        x+=a;
      }
    }
    glow(c,w/2,h*.92,w*.34,h*.22,'#65abbbac');
  });
  panel(scene,landscape,0,5,-14,14.3,10.2);

  const dial=paint(1024,1024,(c,w,h)=>{
    c.translate(512,512);
    const g=c.createRadialGradient(0,-40,104,0,0,510);
    ['#fffddf','#ffdfa1','#b36831','#3f2021'].forEach((col,i)=>g.addColorStop([0,.78,.95,1][i],col));
    c.fillStyle=g;c.beginPath();c.arc(0,0,510,0,TAU);c.fill();
    for(const r of [337,349,362,470,475,494])ring(c,r,'#642f2b',r===349?6:2);
    for(let i=0;i<12;i++){
      c.save();c.rotate(i*TAU/12);
      text(c,['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i],-410,'bold 84px Georgia,serif','#3a1f21',170);
      c.restore();
    }
    for(let i=0;i<120;i++){
      fill(c,'#593333',-1.5,-494,i%5?2:6,i%5?9:18);c.rotate(TAU/120);
    }
    // A nocturne of gilded, overlapping orbits, etched into blue enamel.
    const sky=c.createRadialGradient(0,80,0,0,0,346);
    sky.addColorStop(0,'#408eab');sky.addColorStop(1,'#0c243c');
    c.beginPath();c.arc(0,0,332,0,TAU);c.fillStyle=sky;c.fill();
    c.save();c.clip();c.translate(-335,-335);stars(c,670,670,360);c.restore();
    for(let i=0;i<24;i++){
      c.rotate(TAU/24);c.save();c.translate(0,-131);ring(c,192,'#ffc67584',1.1);c.restore();
      sparkle(c,0,-305,i%3?9:25,'#ffcf83');
      if(!(i%2))fill(c,'#fec585',-2,-284,4,29);
    }
    for(const r of [76,156,159,250,264,332])ring(c,r,'#ffd283cc',2);
    glow(c,0,0,132,132,'#ffe49fc3');
  });
  const face=panel(scene,dial,0,Y,Z,4.5,4.5);face.material.alphaTest=.4;
  for(const [r,d,col] of [[2.18,.025,light],[2.27,.06,gold],[2.36,.017,shine],[1.50,.03,gold],[2.6,.012,shine]]){
    add(new T.TorusGeometry(r,d,8,112),col,0,Y,Z+.025,1,1,1,0,0,0,false);
  }
  for(let i=0;i<60;i++){
    const a=TAU*i/60,m=i%5===0,b=m?2.63:2.47;
    lamp(m?shine:gold,b*Math.sin(a),Y+b*Math.cos(a),Z,.036,m?.56:.14,.065,0,0,-a);
    if(m)gem(light,3.02*Math.sin(a),Y+3.02*Math.cos(a),Z,.072,.10);
  }
  const hands=[];
  for(const [angle,r,col] of [[-1.04,1.25,shine],[1.04,1.74,light],[2.71,2.06,0xef6039]]){
    const hand=new T.Group();
    hand.position.set(0,Y,Z+.12+hands.length*.045);scene.add(hand);
    const width=hands.length===2?.016:.066;
    const arm=new T.Mesh(new T.BoxGeometry(width,r+.4,.033),new T.MeshBasicMaterial({color:col}));
    arm.position.y=(r-.4)*.5;hand.add(arm);
    const point=new T.Mesh(new T.OctahedronGeometry(),arm.material);
    point.scale.set(width*1.85,.25,.05);point.position.y=r-.12;hand.add(point);
    hand.rotation.z=angle;hands.push(hand);
  }
  gem(gold,0,Y,Z+.27,.16,.16);gem(light,0,Y,Z+.36,.085,.085);
  // The proscenium, suspended in front of the clock.
  const plaque=paint(1536,372,(c,w,h)=>{
    fill(c,'#151222',0,0,w,h);glow(c,w/2,h/2,w/2,h,'#26425b');
    c.translate(w/2,0);
    const letters=c.createLinearGradient(0,95,0,284);
    letters.addColorStop(0,'#fffbed');letters.addColorStop(.5,'#ffdc88');
    letters.addColorStop(.56,'#f9b452');letters.addColorStop(1,'#fff9e4');
    c.shadowColor='#ff950070';c.shadowBlur=25;
    text(c,'周   杰   倫',57,'bold 84px "Songti SC", serif','#ffeaac',800);
    text(c,'JAY CHOU',194,'bold 183px Georgia,serif',letters,1240);
    text(c,'A   F A N   T R I B U T E',318,'bold 36px Georgia,serif','#ffeaad',900);
    for(const a of sides){
      for(const y of [57,318])fill(c,'#f3b76a',a*439-128,y,256,2);
      sparkle(c,a*628,187,45,'#ffda8c');
      for(const y of [57,318])sparkle(c,a*585,y,13,'#ffda8c');
    }
  });
  const z=-8.63;
  box(wood,0,8.42,z-.20,7.36,1.95,.34);
  panel(scene,plaque,0,8.42,z,7.1,1.74);
  for(const a of sides){
    lamp(shine,0,8.42+a*.9,z,7.27,.03,.03);
    lamp(shine,a*3.62,8.42,z,.03,1.82,.03);
    for(let j=0;j<5;j++){
      const h=1.77-j*.28;
      box(j%2?wood:teal,a*(3.73+j*.165),8.42,z-.075,.165,h,.17);
      lamp(shine,a*(3.75+j*.165),8.42,z+.04,.027,h,.03);
    }
    for(let j=-21;j<=21;j++)gem(light,j*.164,8.42+a*.987,z,.036,.036);
  }
  return t=>{hands[2].rotation.z=2.71-t*TAU/60;hands[1].rotation.z=1.04-t*TAU/3600};
}

// Sew the drapes as folded meshes. A tighter gathering at the tie changes
// both the width of each pleat and the distance from the stage.
function curtain(scene,kit){
  const {box,post,lamp,gem}=kit;
  function cloth(width,height,sample){
    const g=new T.PlaneGeometry(1,1,width,height),attr=g.attributes.position,rgb=[];
    for(let j=0;j<=height;j++)for(let i=0;i<=width;i++){
      const [x,y,z,f]=sample(i/width,j/height);
      attr.setXYZ(j*(width+1)+i,x,y,z);
      rgb.push(.045+f*.70,.0017+f*f*.024,.011+f*.044);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    scene.add(new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})));
  }
  for(const a of sides){
    cloth(112,36,(u,t)=>{
      const knot=Math.abs(t-.68);
      const w=1.46+2*knot+3*knot*knot,phase=TAU*(7*u+.45*t*(1-u)+.08*Math.sin(4*u*PI));
      const k=.43+.4*Math.sin(phase)+.17*Math.sin(phase*2+1);
      return [a*(6.97-u*w),9.82-9.34*t,-9.62+.22*Math.cos(phase)+.39*t,
        Math.max(0,k)*(.13+.86*Math.sin(PI*t)+.34*t**9)];
    });
    for(let j=0;j<5;j++)lamp(j%2?gold:shine,a*6.14,3.47+j*.043,-9.05,1.74,.037,.045,0,0,-a*.20);
    for(let j=0;j<13;j++){
      const ang=TAU*j/13;
      post(gold,5.74*a+.077*Math.cos(ang),2.91,-9+.077*Math.sin(ang),.017,.61);
    }
    gem(shine,a*5.74,3.34,-9,.13,.21);
    box(black,a*6.5,4.65,-12.1,1,9.6,3.8);
    // Scalloped valance and its braided hem.
    const hem=(u,t)=>[a*(u*5.83),9.92-1.64*t-1.53*Math.sin(PI*u)*t-.1*u,-9.25+.36*t];
    cloth(54,31,(u,t)=>{
      const [x,y,z]=hem(u,t),wave=Math.cos(10*PI*t+1.32*Math.sin(u*PI));
      return [x,y,z+wave*.07,.35+.27*wave+.125*Math.sin(u*TAU*9)];
    });
    for(let i=0;i<45;i++){
      const [x,y,z]=hem(i/45,1),[x1,y1]=hem((i+1)/45,1);
      for(const k of [0,.075]){
        lamp(k?gold:shine,(x+x1)/2,(y+y1)/2+k,z+.061,Math.hypot(x1-x,y1-y)+.012,.037,.04,0,0,Math.atan2(y1-y,x1-x));
      }
      gem(shine,x,y-.1,z,.032,.09);
    }
  }
}

// Cobalt on white glaze, turned on a lathe. The branches, tiny flowers and
// celadon medallions are built locally for this fan exhibition.
function porcelain(scene,kit,halo){
  const {post,gem,box,add}=kit;
  const glaze=paint(1024,536,(c,w,h)=>{
    fill(c,'#f6fbff',0,0,w,h);
    for(const y of [8,24,83,144,165,408,431,472,502,517])fill(c,'#183c80',0,y,w,y===165||y===408?11:4);
    for(let j=0;j<32;j++){
      c.save();c.translate(j*32,119);ring(c,18,'#294c87',4);
      sparkle(c,0,0,15,'#193f81');sparkle(c,16,333,19,'#264983');c.restore();
    }
    c.translate(0,290);
    for(let j=0;j<5;j++){
      c.save();c.translate(102,0);ring(c,93,'#34598c',3);
      for(let i=0;i<12;i++){
        c.rotate(TAU/12);
        c.beginPath();c.ellipse(0,-52,12,33,0,0,TAU);c.fillStyle=i%2?'#315692':'#738fc4';c.fill();
        c.beginPath();c.ellipse(0,-35,8,23,0,0,TAU);c.fillStyle='#e2f0f7';c.fill();
      }
      ring(c,23,'#183c80',6);sparkle(c,0,0,24,'#35588c');
      c.restore();c.translate(204.8,0);
    }
  });
  const lathe=new T.LatheGeometry([[0,0],[.29,0],[.32,.036],[.29,.10],[.41,.31],[.47,.55],
    [.455,.72],[.37,.83],[.23,.92],[.16,.98],[.156,1.25],[.20,1.36],[.28,1.43],
    [.26,1.47],[.18,1.42],[.13,1.19]].map(p=>new T.Vector2(...p)),44);
  const mat=new T.MeshPhongMaterial({map:glaze,shininess:54,specular:0x627498,side:T.DoubleSide,
    emissiveMap:glaze,emissive:0x989898});
  const petal=new T.OctahedronGeometry();
  for(const a of sides){
    const rnd=seed(179+a),x=3.66*a,z=-11.2;
    post(black,x,1.02,z,.447,.68);
    for(const y of [.77,1.31])post(gold,x,y,z,.521,.107);
    for(let k=0;k<12;k++){
      const angle=k*TAU/12;
      post(gold,x+.445*Math.cos(angle),1.04,z+.445*Math.sin(angle),.019,.51);
    }
    const vase=new T.Mesh(lathe,mat);vase.position.set(x,1.37,z);scene.add(vase);
    function stem(X,Y,Z,angle,r,n){
      const span=.36+rnd()*.165;
      const dx=span*Math.sin(angle),dy=span*Math.cos(angle);
      box(0x975442,X+dx*.5,Y+dy*.5,Z,r,span+.025,r,0,0,-angle);
      if(n<3){
        for(let i=0;i<8;i++){
          const f=.23+.77*rnd(),sx=X+dx*f,sy=Y+dy*f;
          const px=sx+(rnd()-.5)*.24,py=sy+(rnd()-.5)*.24,pz=Z+.043*rnd();
          box(0xc37462,(sx+px)/2,(sy+py)/2,Z,.009,Math.hypot(px-sx,py-sy)+.01,.009,
            0,0,Math.atan2(sx-px,py-sy));
          for(let j=0;j<5;j++){
            const b=j*TAU/5,t=.034+rnd()*.032;
            add(petal,[0xff7898,0xffd2cf,0xffa5b9][i%3],px+Math.sin(b)*.047,py+Math.cos(b)*.047,pz,
              t*.69,t,.024,0,0,-b,false);
          }
          gem(light,px,py,pz+.026,.026,.026);
        }
      }
      if(n>0){
        stem(X+dx,Y+dy,Z,angle+rnd()*.73-.33,r*.74,n-1);
        if(n>1)stem(X+dx,Y+dy,Z+.021,angle+(n%2?.69:-.76),r*.56,n-2);
      }
    }
    for(const angle of [-.66,-.08,.63])stem(x,2.731,z,angle,.037,angle===-.08?4:2);
    halo(x,1.87,z+.4,1.63,0x769fff,.31);
  }
}


function stage(scene,kit,halo){
  const {box,lamp,gem,add}=kit;
  const rim=new T.CylinderGeometry(1,1,1,96);
  for(let i=0;i<4;i++){
    const y=.09+i*.167,d=4.21-i*.24,x=6.68-.24*i;
    box(i%2?wood:black,0,y,-14+d*.5,13.97,.17,d);
    add(rim,i%2?wood:black,0,y,-11.48,x,.17,3.25-i*.25);
    add(rim,i%2?gold:shine,0,y+.055,-11.48,x+.008,.025,3.26-i*.25,0,0,0,false);
  }
  const top=.679;
  const rug=paint(1024,512,(c,w,h)=>{
    fill(c,'#3b1726',0,0,w,h);
    glow(c,512,256,528,259,'#ed9653cc');
    glow(c,509,256,270,151,'#ffd980b2');
    for(const y of [240,247]){
      c.beginPath();c.ellipse(512,256,y*2,y,0,0,TAU);
      c.lineWidth=2;c.strokeStyle='#ffdd9b';c.stroke();
    }
    glow(c,557,226,200,147,'#1c0b1df7');
    glow(c,532,240,122,96,'#160a14db');
    glow(c,420,354,76,37,'#150515db');
  });
  const topMesh=new T.Mesh(new T.CircleGeometry(1,96),new T.MeshBasicMaterial({map:rug}));
  topMesh.scale.set(5.94,2.47,1);topMesh.rotation.x=-H;topMesh.position.set(0,top,-11.48);scene.add(topMesh);
  for(const a of sides)for(let i=1;i<16;i++){
    const x=a*i*.378,z=-11.49+3.263*Math.sqrt(1-(x/6.68)**2);
    gem(light,x,.067,z+.025,.035,.035);
    if(i%3===1)halo(x,.07,z+.06,.49,0xffaf55,.68);
  }
  const piano=makePiano();
  piano.rotation.y=-.77;piano.scale.setScalar(1.115);piano.position.set(-.63,top+.004,-10.62);scene.add(piano);
  const spot=new T.SpotLight(0xffdeb4,91,13,.64,.88,2);
  spot.position.set(1.6,6,-8.8);spot.target.position.set(.28,1.5,-11);
  scene.add(spot,spot.target);
}


function boxes(scene,kit,halo){
  const {box,post,lamp,gem}=kit,frames=[];
  const wall=paint(768,1024,(c,w,h)=>{
    fill(c,'#0d101e',0,0,w,h);
    glow(c,w/2,360,455,615,'#3c5964');
    glow(c,w/2,92,287,506,'#ffb45d88');
    for(let y=18;y<h;y+=42)for(let x=(y%84<42?0:21);x<w;x+=42)sparkle(c,x,y,11,'#dab07e18');
    c.shadowColor='#05041b';c.shadowOffsetY=21;c.shadowBlur=26;
    fill(c,'#0c0d17',95,209,580,582);
  });
  const theatre=paint(512,720,(c,w,h)=>{
    fill(c,'#18091a',0,0,w,h);
    glow(c,w/2,454,251,255,'#ee412558');
    for(let x=0;x<w;x++){
      const s=Math.sin(x/47*TAU),t=Math.cos(x/47*TAU);
      fill(c,'rgba(10,2,10,'+(.36+s*.3)+')',x,0,1,h);
      const y=209+102*Math.sin(x*PI/w);
      fill(c,'rgb('+(103-s*44+t*15)+',13,39)',x,0,1,y);
      fill(c,'#fcbe67',x,y,1,4);
      if(!(x%7))fill(c,'#db9343',x,y+4,2,16);
    }
    glow(c,w/2,302,304,120,'#ff7b332e');
  });
  const lip=paint(768,128,(c,w,h)=>{
    fill(c,'#551931',0,0,w,h);
    glow(c,w/2,h/2,407,126,'#ad4144');
    c.translate(w/2,h/2);
    for(let i=-3;i<=3;i++){
      c.save();c.translate(94*i,0);ring(c,36,'#b97847',2);
      c.rotate(PI/4);c.strokeStyle='#d39b51';c.strokeRect(-27,-27,54,54);
      sparkle(c,0,0,25,'#fac976');c.restore();
    }
  });
  // Repeat each architectural panel in one draw. The art stays individual
  // so its mesh can be selected directly by the camera ray.
  function row(texture,w,h,x,y){
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}),12);
    const point=new T.Matrix4();
    for(let i=0;i<12;i++){
      const a=i<6?-1:1;
      mesh.setMatrixAt(i,point.makeRotationY(-a*H).setPosition(a*x,y,7.5-(i%6)*3));
    }
    scene.add(mesh);
  }
  row(wall,3,4,6.99,2);
  row(theatre,3,4.16,6.98,6.62);
  row(lip,2.99,.438,5.92,4.51);
  const plate=item=>paint(768,154,(c,w,h)=>{
    fill(c,'#191728',0,0,w,h);
    c.strokeStyle='#da995e';c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);
    c.translate(w/2,0);
    text(c,String(item?.title||''),54,'bold 49px Georgia,serif','#fff5d6',707);
    text(c,String(item?.subtitle||''),108,'600 31px Nunito, sans-serif','#fdbe78',702);
  });
  for(const a of sides){
    const turn=-a*H;
    box(black,a*7.09,5,-1,.16,10.1,22.2);
    for(const [y,h,reach,col] of [[.12,.24,.36,black],[.31,.14,.24,teal],[4,.24,.56,teal],[4.24,.19,.77,wood],
      [4.51,.44,1.07,wood],[4.78,.14,1.16,black],[5.46,.09,1.12,wood],[8.82,.48,.79,black],[9.21,.42,.58,teal]]){
      box(col,a*(7-reach/2),y,0,reach,h,20);
      lamp(y>4?shine:gold,a*(6.99-reach),y+h/2-.009,0,.03,.039,20);
    }
    for(let j=0;j<=6;j++){
      const z=9-3*j;
      post(teal,a*6.84,2.12,z,.178,3.92);
      post(gold,a*6.78,2.12,z,.13,3.92);
      for(const y of [.18,.38,.5,3.59,3.74,3.88])post(y===.38||y===3.74?black:gold,a*6.78,y,z,.24,.10);
      for(const sign of sides)lamp(shine,a*6.72,2.1,z+sign*.198,.05,3.02,.022);
      box(wood,a*6.59,2.38,z,.102,1.02,.15);
      box(gold,a*6.47,2.07,z,.36,.065,.119);
      post(0xb67d46,a*6.37,2.15,z,.102,.16);
      lamp(light,a*6.37,2.44,z,.095,.46,.09);
      gem(shine,a*6.37,2.72,z,.047,.095);
      halo(a*6.32,2.42,z,1.52,0xffad52,.53);
      post(teal,a*6.49,6.83,z,.19,4.1);
      for(const step of [-1,0,1])lamp(gold,a*6.30,6.83,z+step*.078,.013,3.5,.024);
      for(const y of [5.34,7.62,7.73,8.46])post(gold,a*6.49,y,z,.246,.104);
    }
    for(let j=0;j<6;j++){
      const z=7.5-j*3,i=frames.length;
      for(let k=0;k<12;k++){
        const d=z-1.4+k*.248;
        post(gold,a*5.982,5.12,d,.021,.63);
        gem(k%2?gold:shine,a*5.982,5.12,d,.062,.14);
      }
      for(let k=0;k<28;k++){
        const u=(k+.5)*PI/28;
        for(const a0 of [1.16,1.39]){
          const y=7.1+a0*Math.sin(u),d=z+a0*Math.cos(u);
          lamp(a0===1.16?shine:gold,a*6.32,y,d,.1,.059,a0*.122,-H-u);
        }
        if(!(k%2))gem(light,a*6.26,7.1+1.275*Math.sin(u),z+1.275*Math.cos(u),.047,.047);
      }
      // The frames are stepped mouldings, flanked by two corner fillets.
      for(const [size,d,col] of [[2.34,.105,black],[2.29,.13,gold],[2.24,.171,wood],[2.165,.204,shine],[2.116,.222,black],[2.044,.255,0xeee3ca]]){
        box(col,a*(6.98-d*.5),2.06,z,d,size,size);
      }
      for(const b of sides){
        lamp(shine,a*6.71,2.06+b*1.126,z,.038,.019,2.26);
        lamp(shine,a*6.71,2.06,z+b*1.126,.038,2.26,.019);
        for(const s of sides)gem(light,a*6.69,2.06+b*1.126,z+s*1.126,.058,.087);
        box(gold,a*6.68,3.53,z+b*.52,.56,.036,.04);
      }
      box(black,a*6.39,3.51,z,.145,.126,1.41);
      lamp(light,a*6.417,3.43,z,.116,.034,1.36);
      halo(a*6.4,3.4,z,.92,0xffc07a,.28);
      box(black,a*6.9,.647,z,.183,.38,1.80);
      const label=panel(scene,null,a*6.798,.647,z,1.78,.357,turn);
      const mesh=panel(scene,null,a*6.70,2.06,z,1.98,1.98,turn);
      mesh.userData.i=i;
      frames.push({i,mesh,label,point:mesh.position.clone(),normal:v(-a,0,0)});
    }
  }
  function setPage(items){
    for(const {mesh,label,i} of frames){
      const item=items[i],image=item?.image;
      mesh.material.map?.dispose();label.material.map?.dispose();
      mesh.material.map=label.material.map=null;
      mesh.visible=!!image;label.visible=!!item;
      if(!item)continue;
      label.material.map=plate(item);label.material.needsUpdate=true;
      if(!image)continue;
      const tex=new T.Texture(image);
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6;tex.needsUpdate=true;
      const aspect=(image.naturalWidth||image.width)/(image.naturalHeight||image.height)||1;
      mesh.scale.set(Math.min(1,aspect),Math.min(1,1/aspect),1);
      mesh.material.map=tex;mesh.material.needsUpdate=true;
    }
  }
  return {frames,setPage};
}

function ceiling(scene,kit,halo){
  const {box,lamp,post,gem,add}=kit;
  box(teal,0,5,10.06,14.08,10.14,.12);
  // The centre of the back wall is reserved for the full collection.
  box(wood,0,.214,9.905,13.3,.428,.153);
  for(const h of [.1,.32,.425,9.62])lamp(gold,0,h,9.809,13.35,.028,.028);
  for(let j=-18;j<=18;j++)gem(shine,j*.331,.205,9.824,.044,.075);
  for(const a of sides){
    box(wood,a*6.53,5,9.86,.86,10,.24);
    for(const x of [5.776,6.012])lamp(gold,x*a,5,9.878,.018,9.02,.024);
    for(let j=1;j<=26;j++){
      gem(j%4===0?light:gold,5.897*a,.35+j*.345,9.878,.068,j%4===0?.132:.071);
    }
    lamp(gold,a*6.11,5,9.716,.04,9.97,.054);
    lamp(shine,a*6.88,5,9.716,.04,9.97,.054);
  }
  const mural=paint(1024,1024,(c,w,h)=>{
    fill(c,'#0a1227',0,0,w,h);
    glow(c,512,512,624,480,'#215172');stars(c,w,h,1412);c.translate(512,512);
    for(const d of [163,180,300,455,464])ring(c,d,'#ffcb8099',1.6);
    for(let i=0;i<24;i++){
      c.rotate(TAU/24);c.save();c.translate(0,170);ring(c,261,'#d8b49047',1.5);c.restore();
      sparkle(c,0,415,i%3?9:23,'#ffcb80cc');
    }
  });
  box(black,0,10.07,-2,14.25,.13,24.3);
  for(let i=0;i<2;i++){
    const cap=panel(scene,mural,0,9.978,-4.7+i*9.75,9.7,9.68);cap.rotation.x=H;
  }
  for(const a of sides)for(const x of [4.8,5,5.8,6.36]){
    box(teal,x*a,9.82,0,.13,.29,20);lamp(shine,x*a,9.67,0,.028,.036,20);
  }
  for(let i=0;i<7;i++){
    const z=-9+3*i;
    for(const a of sides){
      box(teal,5.4*a,9.23,z,2.45,.224,.26,0,0,-a*.603);
      lamp(gold,5.353*a,9.14,z,2.45,.04,.23,0,0,-a*.603);
    }
    if(i%3!==0)for(const a of sides)post(gold,4.45*a,9.83,z,.112,.34);
    if(i%3===0){
      box(teal,0,9.79,z,9.36,.247,.309);
      for(const a of sides)lamp(gold,0,9.669,z+.152*a,9.48,.03,.04);
    }
  }
  const torus=new T.TorusGeometry(1,.039,6,36);
  for(const a of sides)for(const z of [-6,0,6]){
    const x=3.87*a,y=6.68;
    post(gold,x,y+1.75,z,.032,3.35);
    for(const [r,h] of [[.18,1.54],[.48,.63],[.79,0],[.49,-.19],[.27,-.45]]){
      add(torus,shine,x,y+h,z,r,r,r,H,0,0,false);
    }
    for(let i=0;i<16;i++){
      const b=TAU*i/16,s=Math.sin(b),d=Math.cos(b);
      for(const [r,h] of [[.78,.0],[.45,.62]]){
        const X=x+s*r,Z=z+d*r;
        post(gold,X,y+h+.08,Z,.046,.18);
        gem(light,X,y+h+.235,Z,.063,.166);
        gem(i%2?light:shine,X,y+h-.155,Z,.043,.165);
        if(i%2===0)halo(X,y+h+.235,Z,.91,0xffaa54,.69);
      }
      for(let j=0;j<9;j++){
        const h=.36+.14*j,r=.053+.732*(1-j/9)**1.75;
        gem(j%3?shine:light,x+s*r,y+h,z+d*r,.029,.065);
      }
    }
    gem(shine,x,y-.31,z,.36,.59);gem(light,x,y-.64,z,.15,.41);
    halo(x,y,z,3.68,0xff9d49,.38);
  }
}


// One camera-facing pass for the lights' haloes and drifting gold dust.
function air(scene){
  const positions=[],colors=[],settings=[],rand=seed(447);
  function halo(x,y,z,size,col,alpha,phase=0){
    const color=new T.Color(col);
    positions.push(x,y,z);colors.push(color.r,color.g,color.b);settings.push(size,alpha,phase);
  }
  for(let i=0;i<540;i++){
    halo(rand()*12-6,rand()*8,rand()*21-12,.017+.027*rand(),i%2?light:shine,.64,rand()*TAU+.01);
  }
  function finish(){
    const g=new T.BufferGeometry(),scale={value:512},time={value:0};
    for(const [name,array] of [['position',positions],['hue',colors],['params',settings]]){
      g.setAttribute(name,new T.Float32BufferAttribute(array,3));
    }
    const m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{scale,time},
      vertexShader:`uniform float scale,time;
        attribute vec3 params,hue;
        varying vec3 rgb;
        varying float alpha,mode;
        void main(){
          vec3 p=position;
          float phase=params.z;
          mode=step(phase,.001);
          alpha=params.y;rgb=hue;
          if(phase>0.){
            p.y=.25+mod(position.y+time*(.052+phase*.016),8.);
            p.x+=.23*sin(phase+time*.47);
            alpha*=.67+.33*cos(time*1.4+phase);
          }
          vec4 eye=modelViewMatrix*vec4(p,1.);
          float d=-eye.z;
          alpha*=smoothstep(.45,1.9,d);
          if(phase<=0.)eye.z+=.28;
          gl_PointSize=clamp(scale*params.x*projectionMatrix[1][1]/max(1.,2.*d),.5,410.);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`varying vec3 rgb;
        varying float alpha,mode;
        void main(){
          float d=length(gl_PointCoord-.5)*2.;
          float f=mix(1.-smoothstep(.12,1.,d),pow(max(0.,1.-d),3.),mode);
          gl_FragColor=vec4(rgb,f*alpha);
          #include <colorspace_fragment>
        }`
    });
    const cloud=new T.Points(g,m),size=new T.Vector2();
    cloud.onBeforeRender=r=>{scale.value=r.getRenderTarget()?.height||r.getDrawingBufferSize(size).y};
    scene.add(cloud);
    return t=>{time.value=t};
  }
  return {halo,finish};
}

function beams(scene,kit,halo){
  for(const a of sides)for(const front of [false,true]){
    const from=v(a*(front?3.5:5.31),front?8.6:7.88,front?-5.7:-7.8);
    const to=v(-a*(front?.8:2.9),.66,-11.4);
    const d=from.distanceTo(to),col=front?0xffcb74:0x9bd6ff;
    const g=new T.CylinderGeometry(.088,front?1.37:.80,d,32,1,true);
    const m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{tint:{value:new T.Color(col)}},
      vertexShader:`varying float amount;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          amount=clamp(dot(normalize(-p.xyz),normalize(normalMatrix*normal)),0.,1.);
          amount*=.023+.18*pow(uv.y,4.);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`varying float amount;
        uniform vec3 tint;
        void main(){
          gl_FragColor=vec4(tint,amount);
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.Mesh(g,m);mesh.position.lerpVectors(from,to,.5);
    mesh.quaternion.setFromUnitVectors(v(0,1,0),from.clone().sub(to).normalize());scene.add(mesh);
    const barrel=new T.Mesh(new T.CylinderGeometry(.24,.18,.68,16),new T.MeshPhongMaterial({color:black}));
    barrel.quaternion.copy(mesh.quaternion);
    barrel.position.copy(from).addScaledVector(from.clone().sub(to).normalize(),.34);scene.add(barrel);
    kit.gem(light,...from.toArray(),.16,.14);
    halo(...from.toArray(),2.8,col,1.1);
  }
}

export function makeSalon(scene){
  scene.background=new T.Color(0x090b21);scene.fog=new T.FogExp2(0x191733,.019);
  const key=new T.DirectionalLight(0xffecd4,1.14);key.position.set(-2,6,3);
  scene.add(key,new T.HemisphereLight(0xeaeaff,0xb88394,1.43));
  const kit=fittings(scene),dust=air(scene);
  const prints=boxes(scene,kit,dust.halo);
  const clock=moon(scene,kit);
  ceiling(scene,kit,dust.halo);curtain(scene,kit);stage(scene,kit,dust.halo);porcelain(scene,kit,dust.halo);
  beams(scene,kit,dust.halo);
  kit.finish();
  const drift=dust.finish();
  return {...prints,...floor(scene),step(t){clock(t);drift(t)}};
}
