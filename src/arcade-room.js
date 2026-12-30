// Nine five-window bays along one continuous polished floor. The lightboxes
// and visitors are independent of this shell and can be culled separately.
import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';

const {PI,cos,sin}=Math,half=PI/2,tau=2*PI;
const sides=[-1,1],bays=9,pitch=3.6,span=pitch*5,length=span*bays;
const brass=0xe7ab60,cream=0xffedbd,bronze=0x885837,ink=0x102534;
const tones=[0xfff3d2,0xc4ecff,0xffd4c0,0xffe39b,0xa7f4ef,0xd7d1ff,0xffcab7,0xcbe7ff,0xffedbc];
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

// An arched clerestory of leaded glass over a recessed peacock-blue dado.
function wallPanel(){
  return paint(640,1184,(c,w,h)=>{
    fill(c,grad(c,0,0,0,h,'#122235','#355565','#142836','#214355','#0b1928'),0,0,w,h);
    c.translate(w/2,0);
    for(const x of sides){
      glow(c,x*312,752,90,436,'#020a18eb');
      glow(c,x*262,698,108,370,'#ffb46f55');
      for(const pos of [274,280])fill(c,'#99704d',x*pos,493,2,640);
      line(c,'#cca969',2,x*239,501,x*266,501,x*266,528);
    }
    glow(c,0,531,382,166,'#ffcc9160');
    glow(c,0,1054,350,148,'#efad676a');
    for(const y of [489,495,1047,1112,1118,1145])fill(c,'#c19861',-276,y,552,2);
    c.save();c.translate(0,316);
    glow(c,0,-36,338,356,'#a9f3fff0');
    c.beginPath();c.arc(0,0,238,PI,tau);c.lineTo(238,92);c.lineTo(-238,92);c.closePath();
    c.fillStyle=grad(c,0,-238,0,330,'#6495b7','#bce5ef','#fff4d4');c.fill();
    c.save();c.clip();
    for(let j=-14;j<=14;j++)for(const d of sides)
      line(c,'#ffffff9b',2,j*59-d*132,-242,j*59+d*132,92);
    glow(c,0,0,210,230,'#fff9efd9');
    for(const r of [83,94,172,218,228,237,247,257]){
      c.beginPath();c.arc(0,0,r,PI,tau);c.lineWidth=r===237?12:4;c.strokeStyle='#705443';c.stroke();
    }
    for(let i=0;i<=16;i++){
      const a=PI*i/16,x=cos(a),y=-sin(a);
      line(c,'#896c4a',3,x*94,y*94,x*237,y*237);
      line(c,'#fffbce',2,x*98+3,y*98,x*221+3,y*221);
      diamond(c,x*172,y*172,6,'#98734c');
    }
    for(let i=-4;i<=4;i++)fill(c,'#745136',i*58-2,1,4,98);
    fill(c,'#594232',-260,-4,520,8);
    c.restore();
    for(const r of [241,248,259]){
      c.beginPath();c.arc(0,0,r,PI,tau);
      c.lineWidth=r===248?7:2;c.strokeStyle=r===248?'#78523a':'#ffdea0';c.stroke();
      for(const d of sides)fill(c,'#ebbe75',d*r,0,3,105);
    }
    c.restore();
    for(const y of [416,422,441,453])fill(c,'#ecbb72',-305,y,610,3);
    for(let j=-12;j<=12;j++)diamond(c,j*23,432,4,'#ffdd9b');
  });
}

// The glass pattern follows the curved intrados. Raised ribs sit underneath.
function vault(){
  const roof=new T.PlaneGeometry(1,pitch,48,1);
  const p=roof.attributes.position,uv=roof.attributes.uv;
  for(let i=0;i<p.count;i++){
    const a=uv.getX(i)*PI;
    p.setXYZ(i,-6.8*cos(a),6.66+3.42*sin(a),-p.getY(i));
  }
  roof.computeVertexNormals();
  const map=paint(1536,384,(c,w,h)=>{
    fill(c,grad(c,0,0,w,0,'#284258','#5999aa','#b6e0e6','#fcf5d5','#b6e0e6','#5999aa','#284258'),0,0,w,h);
    const rand=seed(49);
    for(let j=0;j<3500;j++)fill(c,j%3?'#ffffff27':'#1f5b7b16',rand()*w,rand()*h,rand()*13+2,3);
    for(let i=0;i<=20;i++){
      const x=i*w/20;
      fill(c,'#2e5561',x-3,0,6,h);
      fill(c,'#ffe8aa',x,0,2,h);
      if(i===20)continue;
      for(let j=0;j<5;j++){
        const y=j*h/5;
        line(c,'#ca9655ad',1.5,x,y+38,x+38,y,x+77,y+38,x+38,y+77,x,y+38);
        diamond(c,x+38,y+38,4,'#fffee5');
      }
    }
    for(const s of sides){
      for(const x of [170,470]){
        const pos=w*.5+x*s;
        fill(c,'#21475c',pos-26,0,52,h);
        for(const off of [-25,-19,19,25])fill(c,'#ffc878',pos+off,0,2,h);
        for(let i=0;i<8;i++){
          const y=(i+.5)*48;
          diamond(c,pos,y,12,'#d7ab67');diamond(c,pos,y,9,'#385768');diamond(c,pos,y,4,'#fff5d2');
        }
      }
      glow(c,w*.5+s*350,192,230,230,'#fff9d593');
    }
    for(const y of [5,12,186,192,198,372,379])fill(c,'#7a613f',0,y,w,2);
  });
  return {roof,map};
}

function carpet(){
  const stone=paint(1360,1800,(c,w,h)=>{
    const rand=seed(2501);
    fill(c,'#101621',0,0,w,h);c.translate(w/2,0);
    for(let x=-7;x<7;x++)for(let j=0;j<18;j++){
      const y=j*100;
      c.save();c.translate(x*100,y);
      fill(c,['#173548','#1b3c50','#1d4151','#193645'][Math.floor(rand()*4)],.55,.55,99,99);
      c.beginPath();c.rect(1,1,98,98);c.clip();
      for(let i=0;i<14;i++){
        const d=rand()*156;
        line(c,i%5?'#edfaff0a':'#ecedc518',rand()*1.3,0,d,27,d-17,51,d-20,81,d-43,100,d-48);
      }
      c.restore();
      diamond(c,x*100,y,4,'#ad895a');
    }
    for(const s of sides){
      for(const b of [242,473,598]){
        fill(c,'#122230',s*b-10,0,20,h);
        for(const k of [-9,-4,4,9])fill(c,'#c79960',s*b+k,0,1.4,h);
        for(let j=0;j<h;j+=60)diamond(c,s*b,j,4,'#efd194');
      }
      for(let j=0;j<5;j++){
        glow(c,s*659,180+j*360,159,212,'#ffb26270');
        glow(c,s*442,180+j*360,185,192,'#7bd2f22b');
      }
      for(let j=0;j<2;j++){
        const y=j*h;
        line(c,'#dda45a',2,s*490,y,s*518,y+(j?-1:1)*29,s*553,y+(j?-1:1)*29,s*581,y);
      }
    }
    c.translate(0,h/2);
    glow(c,0,0,436,370,'#c69c621f');
    for(const r of [38,44,153,160,165,199,208,212])circle(c,r,'#c69a59',r===199?4:1.6);
    for(let i=0;i<24;i++){
      c.rotate(tau/24);
      line(c,'#d6a669',1.7,0,-41,16,-96,0,-151,-16,-96,0,-41);
      line(c,'#8e7b56',1.2,0,-66,7,-95,0,-133,-7,-95,0,-66);
      diamond(c,0,-182,i%3?4:10,i%3?'#b88a51':'#f6d697');
      for(let j=0;j<4;j++)fill(c,'#f3c886',-1+j*11,-196,1.3,7);
    }
    diamond(c,0,0,22,'#c18b4e');diamond(c,0,0,16,'#163347');
  });
  stone.wrapT=T.RepeatWrapping;
  return stone;
}

function floor(scene){
  const base=Reflector.ReflectorShader;
  const mirror=new Reflector(new T.PlaneGeometry(13.65,length+.02),{
    textureWidth:720,textureHeight:408,multisample:0,clipBias:.001,
    shader:{...base,uniforms:{...base.uniforms,stone:{value:null},live:{value:true}},
      vertexShader:`uniform mat4 textureMatrix;
        varying vec3 world;
        varying vec2 st;
        varying vec4 ray;
        void main(){
          st=uv*vec2(1.,9.);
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
            float f=.086+.34*pow(1.-abs(normalize(d).y),3.);
            base=mix(base,reflected,f);
          }
          gl_FragColor=vec4(mix(base,vec3(.017,.041,.068),1.-exp(-dot(d,d)*.00051)),1.);
          #include <colorspace_fragment>
        }`}
  });
  mirror.rotation.x=-half;mirror.position.z=-length/2;scene.add(mirror);
  const u=mirror.material.uniforms;u.stone.value=carpet();
  const render=mirror.onBeforeRender;
  mirror.onBeforeRender=function(...args){if(u.live.value)render.apply(this,args)};
  return {
    setReflections(on){u.live.value=on},
    setCasters(actors){for(const {root,shadow} of actors)if(shadow)shadow.visible=root.visible}
  };
}

// Use a single instanced draw per primitive and finish, including the tiny
// fillets, prisms and illuminated pendants in all nine chandeliers.
function furniture(scene){
  const box=new T.BoxGeometry(),crystal=new T.OctahedronGeometry();
  const ring=new T.TorusGeometry(1,.023,6,42),tube=new T.CylinderGeometry(1,1,1,8);
  const cache=new Map(),obj=new T.Object3D();
  const glow=new T.MeshBasicMaterial(),metal=new T.MeshPhongMaterial({specular:0x705741,shininess:42});
  function add(shape,material,color,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    const key=shape.uuid+material.uuid;
    if(!cache.has(key))cache.set(key,{shape,material,list:[]});
    obj.scale.set(w,h,d);obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.updateMatrix();
    cache.get(key).list.push([obj.matrix.clone(),new T.Color(color)]);
  }
  function finish(){
    for(const {shape,material,list} of cache.values()){
      const mesh=new T.InstancedMesh(shape,material,list.length);
      list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      scene.add(mesh);
    }
  }
  return {
    box:(...p)=>add(box,metal,...p),
    lamp:(...p)=>add(box,glow,...p),
    gem:(c,x,y,z,r,h)=>add(crystal,glow,c,x,y,z,r,h,r),
    hoop:(c,x,y,z,r)=>add(ring,metal,c,x,y,z,r,r,r,half),
    bar:(c,x,y,z,r,h)=>add(tube,metal,c,x,y,z,r,h,r),
    lit:(shape,...p)=>add(shape,glow,...p),
    tile:(shape,map)=>{
      const m=new T.MeshBasicMaterial({map,side:T.DoubleSide});
      return (...p)=>add(shape,m,...p);
    },finish
  };
}

function shell(kit){
  const {box,lamp,gem,lit,tile}=kit;
  const wall=tile(new T.PlaneGeometry(3.602,6.68),wallPanel());
  const {roof,map}=vault(),pane=tile(roof,map);
  const rib=new T.TorusGeometry(1,.007,5,40,PI);
  for(let j=0;j<=45;j++){
    const z=-pitch*j,bay=Math.min(8,Math.floor(j/5)),tint=tones[bay],joint=j%5===0;
    if(j<45){
      pane(tint,0,0,z-pitch/2);
      for(const s of sides)wall(tint,s*6.8,3.34,z-pitch/2,1,1,1,0,-s*half);
    }
    lit(rib,joint?cream:brass,0,6.66,z,6.74,3.35,joint?20:10);
    if(joint)for(const k of sides)lit(rib,brass,0,6.66,z+.22*k,6.7,3.3,6);
    for(const s of sides){
      const x=s*6.59;
      box(ink,x,3.33,z,.42,6.66,.31);
      for(const k of sides){
        box(brass,x-s*.21,3.35,z+k*.137,.052,6.32,.043);
        lamp(0xffc676,x-s*.24,2.14,z+k*.084,.013,3.68,.017);
      }
      for(const [y,h,w,c] of [[.16,.32,.53,bronze],[.37,.065,.47,brass],[3.91,.08,.49,brass],[4.08,.16,.56,bronze],[6.19,.13,.53,brass],[6.48,.31,.66,bronze]])
      box(c,x,y,z,.53,h,w);
      lamp(cream,x-s*.24,4.98,z,.1,1.31,.095);
      gem(cream,x-s*.28,4.31,z,.114,.186);
      gem(tint,x-s*.28,5.68,z,.105,.152);
      gem(brass,x-s*.27,2.13,z,.084,.217);
    }
  }
  for(const s of sides){
    for(const [y,d,h] of [[.09,.28,.18],[4.11,.32,.1],[6.49,.39,.35]])
      box(ink,s*(6.8-d/2),y,-81,d,h,length);
    for(const y of [.18,4.01,4.17,6.3,6.7])
      lamp(y===6.7?cream:brass,s*6.45,y,-81,.18,.036,length);
    for(let i=1;i<=5;i++){
      const a=i*PI/12;
      box(i===5?brass:bronze,s*6.75*cos(a),6.65+3.37*sin(a),-81,.048,.054,length);
    }
  }
}

function signs(scene){
  const map=paint(1024,2048,(c,w)=>{
    for(let i=0;i<9;i++)for(const reverse of [false,true]){
      c.save();c.translate(w/2,112*(2*i+Number(reverse)) +56);
      fill(c,'#0b1d28',-512,-56,1024,112);
      glow(c,0,0,380,120,'#347388');
      for(const y of [-50,50,-44,44])fill(c,'#ddae6e',-512,y,1024,2);
      text(c,'BAY  '+num(i+1),0,2,'bold 63px Georgia, serif','#fff3c8',300);
      for(const s of sides){
        const n=i*5+(s*(reverse?-1:1)>0?46:1);
        text(c,num(n)+' – '+num(n+4),s*337,1,'bold 43px Georgia, serif','#ffda97',218);
        diamond(c,s*177,0,9,'#f5b974');
        line(c,'#ffe1a2',4,s*441,-13,s*462,0,s*441,13);
      }
      c.restore();
    }
  });
  const pos=[],uv=[],indices=[];
  for(let i=0;i<9;i++)for(const s of sides){
    const n=pos.length/3,offset=112*(2*i+Number(s===-1));
    for(const y of [0,1])for(const x of [0,1]){
      pos.push((x-.5)*4.98*s,4.70+y*.55,-9-i*18+.079*s);
      uv.push(x,1-(offset+2+108*(1-y))/2048);
    }
    indices.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  scene.add(new T.Mesh(g,new T.MeshBasicMaterial({map})));
}

function pendants(kit){
  const {box,bar,gem,hoop,lamp}=kit;
  for(let i=0;i<bays;i++){
    const z=-9-i*span,c=tones[i];
    bar(ink,0,8.85,z,.064,2.42);
    box(brass,0,4.975,z,5.05,.59,.145);
    for(const s of sides){
      bar(brass,s*2.27,7.58,z,.019,4.71);
      gem(cream,s*2.27,5.57,z,.083,.186);
      gem(c,s*2.27,4.59,z,.079,.112);
    }
    for(const [r,y,n,h] of [[1.56,7.87,28,.69],[1.12,7.32,20,.49],[.62,6.87,16,.32]]){
      hoop(brass,0,y,z,r);hoop(brass,0,y-.14,z,r);
      for(let j=0;j<n;j++){
        const a=j*tau/n,x=r*cos(a),d=r*sin(a);
        const drop=h*(j%2===0?1:.58);
        lamp(j%2?cream:c,x,y-.06,z+d,.078,.32,.077);
        gem(j%2?0xffda94:0xfff8dd,x,y-.23-drop*.5,z+d,.079,drop*.5);
        if(j%4===0){
          bar(brass,x,y+.24,z+d,.02,.45);
          gem(c,x,y+.52,z+d,.067,.16);
        }
      }
    }
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      box(brass,.78*cos(a),7.87,z+.78*sin(a),1.56,.055,.055,0,-a);
      bar(brass,.62*cos(a),7.36,z+.62*sin(a),.016,1);
      bar(brass,1.12*cos(a),7.62,z+1.12*sin(a),.016,.56);
    }
    gem(cream,0,6.74,z,.25,.82);
    gem(c,0,6.01,z,.091,.27);
  }
}

// One transparent draw for the soft halos. The phase offsets follow each
// circular string of lamps. Leave the ceiling and artwork unobscured.
function shimmer(scene){
  const coords=[],params=[];
  for(let i=0;i<bays;i++){
    const z=-9-i*span;
    for(let j=0;j<14;j++){
      const a=j*tau/14;
      coords.push(1.56*cos(a),7.75,z+1.56*sin(a));
      params.push(.96,.24,a*2+i);
    }
    coords.push(0,6.64,z);params.push(3.25,.29,i);
    for(let j=0;j<5;j++)for(const s of sides){
      coords.push(6.27*s,4.99,z+(j-2.5)*pitch);
      params.push(1.95,.13,(i+j)*.26);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('lamp',new T.Float32BufferAttribute(params,3));
  const scale=new T.Uniform(1),clock=new T.Uniform(0);
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,uniforms:{scale,clock},
    vertexShader:`attribute vec3 lamp;
      uniform float scale,clock;
      varying float intensity;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        intensity=lamp.y*(1.-smoothstep(17.,49.,-p.z))*(1.+.26*sin(lamp.z+clock*1.4));
        p.z+=.13;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(lamp.x*scale*projectionMatrix[1][1]/max(2.,-2.*p.z),1.,384.);
      }`,
    fragmentShader:`varying float intensity;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        gl_FragColor=vec4(1.,.75,.39,intensity*exp(-r*25.));
        #include <colorspace_fragment>
      }`
  });
  const lights=new T.Points(g,material),size=new T.Vector2();
  lights.onBeforeRender=r=>{scale.value=r.getRenderTarget()?.height||r.getDrawingBufferSize(size).y};
  scene.add(lights);
  return t=>{clock.value=t};
}

// A pair of matching sunburst prosceniums closes the long perspective.
function ends(kit){
  const {box,gem,lamp,lit,tile}=kit;
  const crest=paint(1024,1024,(c,w,h)=>{
    fill(c,grad(c,0,0,0,h,'#051729','#174153','#0a1c2a'),0,0,w,h);
    c.translate(512,512);
    glow(c,0,0,512,512,'#588991b0');
    for(let i=0;i<96;i++){
      c.rotate(tau/96);fill(c,i%3?'#d4ac6b':'#ffefae',-1.5,-485,3,i%3?45:77);
    }
    for(const r of [341,348,389,392,406,492])circle(c,r,'#ecc17b',r===392?5:2);
    for(let i=0;i<16;i++){
      c.rotate(tau/16);diamond(c,0,-368,9,'#ffe5ac');
    }
    const gold=grad(c,0,-60,0,120,'#fff9ce','#fff3cc','#f6b34f','#fff6d5');
    text(c,'周  杰  倫',0,-155,'bold 65px "Songti SC",serif','#ffc46c',450);
    text(c,'JAY CHOU',0,-10,'bold 112px Georgia,serif',gold,645);
    text(c,'P H A N T A B E A R',0,103,'bold 38px Georgia,serif','#fff7db',510);
    text(c,'G A L L E R Y',0,169,'bold 29px Georgia,serif','#efc178',427);
    diamond(c,0,232,13,'#ffda8e');
  });
  const seal=tile(new T.CircleGeometry(3.04,96),crest);
  const trim=new T.TorusGeometry(3.08,.043,6,80);
  for(const s of sides){
    const z=s===1?-length:0;
    box(ink,0,5.1,z-s*.12,13.7,10.2,.24);
    seal(0xffffff,0,4.63,z+s*.139,1,1,1,0,s===1?0:PI);
    lit(trim,cream,0,4.63,z+s*.151);
    for(const k of sides)for(let i=0;i<13;i++){
      const x=k*(3.28+i*.257),h=7.55-i*.275;
      box(i%2?bronze:brass,x,4.59,z+s*.119,.16,h,.21);
      lamp(i%3?brass:cream,x,4.59,z+s*.245,.037,h-.09,.036);
      gem(cream,x,4.83+h*.5,z+s*.157,.088,.163);
    }
    for(const y of [.12,.26,1.03,8.96])lamp(brass,0,y,z+s*.028,13.6,.055,.06);
    for(let j=0;j<44;j++){
      const x=(j-21.5)*.132;
      lamp(cream,x,.61,z+s*.11,.116,.48,.12);
      if([0,1,3,4,5].includes(j%7))box(ink,x+.065,.712,z+s*.197,.081,.31,.15);
    }
  }
}

export function makeArcade(scene){
  scene.background=new T.Color(0x23394a);scene.fog=new T.FogExp2(0x23394a,.0225);
  const key=new T.DirectionalLight(0xffefd0,1.36);
  key.position.set(-3,6,3);
  const sky=new T.HemisphereLight(0xe7f5ff,0xc59684,1.62);
  scene.add(key,sky);
  const kit=furniture(scene),sparkle=shimmer(scene);
  shell(kit);pendants(kit);ends(kit);signs(scene);kit.finish();
  return {...floor(scene),step(t,dt){
    sparkle(t);
    sky.intensity=1.62+.06*sin(t*.31);
    key.intensity=1.36+.057*cos(t*.44);
  }};
}
