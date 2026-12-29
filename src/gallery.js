import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {H,X,Z,cut,titles,names,pots} from './world.js';
import {plant,blossom,crane} from './decor.js';
export const art=JSON.parse(document.getElementById('textures').textContent);
const pi=Math.PI, tau=pi*2, wood=0x653d39, redwood=0x985443, gold=0xe4a761, linen=0xffefcf, ebony=0x392736;
let seed=7876;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function canvas(w,h,paint){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  paint(el.getContext('2d'),w,h);
  const map=new T.CanvasTexture(el);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
function gradient(ctx,colours,h){
  const g=ctx.createLinearGradient(0,0,0,h);
  for (let i=0;i<colours.length;i++) g.addColorStop(i/(colours.length-1),colours[i]);
  return g;
}
function radial(ctx,x,y,size,inner,outer){
  const g=ctx.createRadialGradient(x,y,0,x,y,size);
  g.addColorStop(0,inner);g.addColorStop(1,outer);ctx.fillStyle=g;
  ctx.fillRect(x-size,y-size,size*2,size*2);
}
const staticParts=[];
function solid(parent,geometry,x,y,z,col,rz=0,rx=0,ry=0){
  parent.updateWorldMatrix(true,false);
  geometry.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
  geometry.applyMatrix4(parent.matrixWorld);
  if(geometry.index) geometry=geometry.toNonIndexed();
  const c=new T.Color(col), data=new Float32Array(3*geometry.attributes.position.count);
  for(let i=0;i<data.length;i+=3)c.toArray(data,i);
  geometry.setAttribute('color',new T.BufferAttribute(data,3));
  geometry.deleteAttribute('uv');
  staticParts.push(geometry);
}
function box(g,w,h,depth,x,y,z,c,a=0){solid(g,new T.BoxGeometry(w,h,depth),x,y,z,c,a)}
function picture(g,map,w,h,x,y,z,opts={}){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,...opts}));
  m.position.set(x,y,z);g.add(m);return m;
}
function stone(){
  return canvas(1024,1024,(ctx,w,h)=>{
    ctx.fillStyle=gradient(ctx,['#b48675','#ead0ae','#ffe5bc','#ffe6c5','#ecd2ba','#b98774'],h);
    ctx.fillRect(0,0,w,h);
    const g=ctx.createLinearGradient(0,0,w,0);
    for(const [off,value] of [[0,.27],[.24,0],[.76,0],[1,.27]])g.addColorStop(off,'rgba(91,41,55,'+value+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    radial(ctx,512,472,500,'#fffdee','#fff9e000');
    for(let i=0;i<36000;i++){
      ctx.fillStyle=random()<.5?'#61192509':'#ffffed19';
      ctx.fillRect(random()*w,random()*h,1+random()*2,2);
    }
  });
}
function parquet(){
  return canvas(2048,2048,(ctx,w,h)=>{
    ctx.fillStyle='#956652';ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(w/2,h/2);ctx.rotate(pi/4);
    for(let j=-7;j<=7;j++)for(let k=-33;k<=33;k++){
      const x=240*j+48*k,y=240*j-48*k;
      for(let i=0;i<2;i++){
        ctx.save();ctx.translate(x+(i?288:0),y);ctx.rotate(i*pi/2);
        const value=Math.floor(random()*14+51);
        ctx.fillStyle='hsl('+(20+random()*11)+' 47% '+value+'%)';
        ctx.fillRect(0,0,240,48);
        ctx.fillStyle='#49243145';ctx.fillRect(0,0,240,2);ctx.fillRect(0,0,1,48);
        ctx.fillStyle='#fff1ba44';ctx.fillRect(2,46,237,2);
        for(let a=0;a<19;a++){
          ctx.fillStyle=random()<.55?'#832e2321':'#ffe9912e';
          ctx.fillRect(random()*125,random()*45,random()*105+10,.4+random()*1.1);
        }
        ctx.restore();
      }
    }
    ctx.restore();
    const s=w/(X*2);
    ctx.save();ctx.translate(w/2,h/2);ctx.scale(s,h/(2*Z));
    for (const r of [2.77,2.8,2.95,3.03]){
      ctx.strokeStyle=r===2.95?'#754430':'#fff1ab';
      ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.lineWidth=r===2.95?.107:.015;ctx.stroke();
    }
    for(let k=0;k<96;k++){
      ctx.rotate(tau/96);ctx.fillStyle='#efc173';ctx.beginPath();
      const a=k%12===0?.20:k%4===0?.084:.036;
      ctx.moveTo(2.95-a,0);ctx.lineTo(2.95,.044);ctx.lineTo(2.95+a,0);ctx.lineTo(2.95,-.044);ctx.fill();
    }
    ctx.restore();
    // Afternoon shafts projected by the window, with dark mullion shadows.
    ctx.save();ctx.translate(1015,0);ctx.transform(1,0,-.36,1,0,0);
    for(let k=-2;k<=2;k++){
      ctx.fillStyle=gradient(ctx,['#ffefd693','#ffe79991','#fff69700'],1630);
      ctx.fillRect(k*154-70,0,137,1630);
    }
    ctx.restore();
    for(let k=0;k<100;k++) {
      ctx.save();ctx.translate(random()*600+355,random()*625);ctx.rotate(random()*tau);
      ctx.fillStyle=['#ffa6a0','#ffd8c5','#ffedd7'][k%3];ctx.beginPath();ctx.ellipse(0,0,9,5,0,0,tau);ctx.fill();ctx.restore();
    }
    const edge=ctx.createRadialGradient(1024,930,570,1024,1024,1320);
    edge.addColorStop(0,'#4c203600');edge.addColorStop(1,'#33091aca');
    ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
  });
}
function floor(scene){
  const original=Reflector.ReflectorShader;
  const custom={...original,uniforms:{...original.uniforms,planks:{value:null}},
    vertexShader:'varying vec2 boardUV;\n'+original.vertexShader.replace('vUv =','boardUV = uv; vUv ='),
    fragmentShader:'uniform sampler2D planks; varying vec2 boardUV;\n'+original.fragmentShader.replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`
      vec3 plank = texture2D(planks,boardUV).rgb;
      vec2 coords=vUv.xy/vUv.w;
      vec3 light = base.rgb*.28;
      for (int i=0; i<8; i++){
        float theta=float(i)*2.399;
        vec2 offset=vec2(sin(theta)*.003,cos(theta)*.015)*(0.32+float(i)*.13);
        light += texture2D(tDiffuse,coords + offset).rgb*.09;
      }
      gl_FragColor=vec4(plank*.84 + light*vec3(.24,.207,.185),1.);`)};
  const reflector=new Reflector(new T.PlaneGeometry(X*2,Z*2),{textureWidth:480,textureHeight:288,clipBias:.002,shader:custom,multisample:0});
  reflector.material.uniforms.planks.value=parquet();
  reflector.rotation.x=-pi/2;scene.add(reflector);
  return reflector;
}
function tagMap(i){
  return canvas(512,118,(c,w,h)=>{
    c.fillStyle='#463035';c.fillRect(0,0,w,h);
    c.strokeStyle='#e6ab70';c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle='#f9cc86';c.font='bold 42px serif';c.fillText('0'+(i+1),28,72);
    c.fillStyle='#fff6e3';c.font='34px Georgia';c.fillText(titles[i],105,56);
    c.font='bold 20px sans-serif';c.fillStyle='#f0c58b';c.fillText(names[i].toUpperCase().split('').join(' '),108,91);
  });
}
function display(g,map,i,x,y,w,sketch,frames){
  const h=sketch?w:w*1.5;
  const t=sketch?.08:.12;
  for (const [a,b,z,c] of [[.052,.06,.04,ebony],[.033,.035,.084,gold],[.015,.024,.11,wood],[-.012,.014,.125,linen]]){
    box(g,w+t*2+a*2,h+t*2+a*2,b,x,y,z,c);
  }
  const canvasMesh=picture(g,map,w,h,x,y,.139);
  canvasMesh.userData={i,sketch};
  const point=canvasMesh.getWorldPosition(new T.Vector3());
  const normal=canvasMesh.getWorldDirection(new T.Vector3());
  frames.push({mesh:canvasMesh,i,sketch,point,normal});
  if(!sketch) {
    picture(g,tagMap(i),.84,.194,x,y-h/2-.34,.05);
    // Brass picture light and bracket.
    box(g,.05,.105,.46,x,y+h/2+.38,.22,wood);
    box(g,1.29,.07,.12,x,y+h/2+.35,.43,gold);
    box(g,1.25,.022,.084,x,y+h/2+.307,.43,0xfffadc);
    for(const side of [-1,1]){
      box(g,.012,3.76,.015,x+side*(w*.36),2.96,.02,redwood);
    }
  }
}
function windowArch(g){
  const r=1.78, y=3.26;
  // Arch spandrels and fanlight are real geometry.
  for(let k=0;k<2;k++){
    const s=k===0?1:-1;
    box(g,.25,H,.05,s*(r+.125),H/2,-.03,0xffdfbb);
    const coords=[];
    for(let j=0;j<52;j++){
      const a=j*pi/104, b=(j+1)*pi/104;
      const x1=s*r*Math.cos(a), y1=y+r*Math.sin(a);
      const x2=s*r*Math.cos(b), y2=y+r*Math.sin(b);
      coords.push(x1,H,0,x1,y1,0,x2,y2,0,x2,y2,0,x2,H,0,x1,H,0);
    }
    const spandrel=new T.BufferGeometry();
    spandrel.setAttribute('position',new T.Float32BufferAttribute(coords,3));spandrel.computeVertexNormals();
    solid(g,spandrel,0,0,0,0xffdfbb);
    for(const [rr,c,depth] of [[1.82,wood,.09],[1.91,gold,.027],[1.73,gold,.024]]){
      box(g,depth*2,y,.12,s*rr,y/2,.05,c);
      if(s===1)solid(g,new T.TorusGeometry(rr,depth,8,96,pi),0,y,.052,c);
    }
  }
  for(let j=-2;j<=2;j++)if(j!==0)box(g,.037,y,.07,j*.71,y/2,.013,wood);
  for(const h of [.33,.42,1.08,y])box(g,3.58,h===y?.09:.042,.09,0,h,.02,wood);
  box(g,3.65,.32,.12,0,.16,0,redwood);
  box(g,3.83,.084,.25,0,.36,.09,gold);
  for(let j=1;j<10;j++){
    const a=j*pi/10;
    box(g,1.12,.029,.054,1.21*Math.cos(a),y+1.21*Math.sin(a),0,wood,a);
  }
  solid(g,new T.TorusGeometry(.65,.04,8,48,pi),0,y,.011,wood);
  solid(g,new T.TorusGeometry(.73,.014,8,48,pi),0,y,.011,gold);
}
export async function makeRoom(scene) {
  const loader=new T.TextureLoader();
  const maps=await Promise.all(art.map(url=>loader.loadAsync(url)));
  for(const map of maps){map.colorSpace=T.SRGBColorSpace;map.anisotropy=6}
  const wall=stone();
  const frames=[], cranes=[];
  const sketchMaps=names.map((_,i)=>{
    const map=maps[7].clone();map.repeat.set(.328,.49);map.offset.set((i%3)/3+.003,.505-Math.floor(i/3)*.5);map.needsUpdate=true;return map;
  });
  const shadowMap=canvas(160,160,(c)=>radial(c,80,80,79,'#2c0d24e3','#340c2100'));
  function shadow(x,z,w,h,opacity=.6){
    const m=picture(scene,shadowMap,w,h,x,.009,z,{opacity,transparent:true,depthWrite:false});
    m.rotation.x=-pi/2;return m;
  }
  function section(x,z,angle,w,mode){
    const g=new T.Group();
    g.rotation.y=angle;g.position.set(x,0,z);scene.add(g);
    if(mode==='view')windowArch(g);
    else picture(g,wall,w+.02,H,0,H/2,0);
    for(const [y,h,depth,col] of [[.09,.18,.11,wood],[.18,.035,.12,gold],[.27,.138,.051,redwood],[.355,.033,.09,wood],[.38,.024,.09,gold],[H-.29,.23,.1,redwood],[H-.42,.068,.13,wood],[H-.46,.03,.131,gold],[H-.12,.14,.27,wood],[H-.225,.025,.22,0xffe6ac]]){
      box(g,w+.065,h,depth,0,y,depth/3,col);
    }
    for(const sign of [-1,1]){
      const at=sign*(w/2-.057);
      box(g,.125,H,.152,at,H/2,.036,wood);
      box(g,.018,H,.032,at,H/2,.119,gold);
      for(const y of [.34,4.98,5.09])box(g,.19,.047,.212,at,y,.044,gold);
    }
    if(mode==='view')return;
    if(mode==='study'){
      for(let i=0;i<6;i++)display(g,sketchMaps[i],i,(i%3-1)*1.21,2.79-1.25*Math.floor(i/3),.99,true,frames);
      const sign=canvas(1200,330,(c,w,h)=>{
        c.textAlign='center';c.fillStyle='#784135';c.font='135px Display, Georgia';c.fillText('Paperlight',w/2,163);
        c.font='bold 38px Nunito, sans-serif';c.fillText('T H E    P E N C I L    S T U D I E S',w/2,269);
      });
      picture(g,sign,3.1,.85,0,4.17,.05,{transparent:true});return;
    }
    if(w>5){
      display(g,maps[mode],mode,mode===2?-1.38:1.38,2.61,2.42,false,frames);
      const sx=mode===2?1.38:-1.38;
      for(let j=0;j<2;j++)display(g,sketchMaps[mode===2?j:4+j],mode===2?j:4+j,sx,3.32-1.65*j,1.35,true,frames);
    }else{
      display(g,maps[mode],mode,0,2.61,2.41,false,frames);
      for (const side of [-1,1]){
        for(let k=-1;k<2;k++)box(g,.019,4.50,.026,side*(w/2-.35+k*.075),2.78,.025,k===0?wood:gold);
        const a=side*(w/2-.35);
        box(g,.17,.17,.056,a,2.78,.038,wood,pi/4);
        box(g,.135,.135,.065,a,2.78,.045,gold,pi/4);
      }
    }
  }
  section(0,-Z,0,4,'view');section(0,Z,pi,4,'study');
  const u=X-cut/2,v=Z-cut/2,k=cut*Math.SQRT2;
  section(-u,-v,pi/4,k,0);section(u,-v,-pi/4,k,1);
  section(-u,v,3*pi/4,k,3);section(u,v,-3*pi/4,k,4);
  section(-X,0,pi/2,6.2,2);section(X,0,-pi/2,6.2,5);
  // A continuous panorama behind the arch. Carry the skyline on the left of
  // the painted bay around to its right. Let the distant sky dissolve at the zenith.
  const vista=new T.Mesh(new T.SphereGeometry(45,56,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{bay:{value:maps[6]}},
    vertexShader:`
      varying vec3 sky;
      void main(){
        sky=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D bay;
      varying vec3 sky;
      void main(){
        vec3 dir=normalize(sky);
        float lon=atan(dir.x,-dir.z);
        float lat=asin(dir.y);
        float u=.855+lon*.477;
        float v=.444+lat*1.21;
        float right=smoothstep(.953,1.,u);
        vec3 c=mix(texture2D(bay,vec2(u,v)).rgb,texture2D(bay,vec2(u-.82,v)).rgb,right);
        c=mix(c,vec3(.14,.45,.72),smoothstep(.84,.999,v));
        c=mix(c,vec3(.22,.11,.14),1.-smoothstep(.001,.085,v));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  vista.position.set(0,1.56,-Z);vista.renderOrder=-2;scene.add(vista);
  const glow=canvas(128,128,c=>radial(c,64,64,64,'#ffd494a8','#ffbf7600'));
  picture(scene,glow,5.6,6.3,0,2.7,-6.18,{blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.38});
  box(scene,11,.15,13,0,H+.09,0,0xffd1a0);
  for(let j=-13;j<=13;j++)box(scene,.085,.092,12.82,j*.4,H-.046,0,redwood);
  for(let j=-2;j<=2;j++){
    box(scene,10.53,.14,.12,0,H-.16,j*2.48,wood);
    box(scene,10.53,.017,.05,0,H-.235,j*2.48,gold);
    for(const x of [-2.94,2.94]){
      solid(scene,new T.CylinderGeometry(.09,.09,.24,16),x,H-.31,j*2.48,ebony);
      solid(scene,new T.CylinderGeometry(.076,.076,.019,16),x,H-.434,j*2.48,0xfff8d5);
    }
  }
  for(let k=0;k<18;k++){
    const a=k*2.399,r=1.25+random()*1.85,x=Math.cos(a)*r,z=Math.sin(a)*r-.5,y=3.38+random()*1.51;
    const bird=crane([0xfff7de,0xff886d,0xffd88d,0xf8e5cd][k%4]);
    bird.scale.setScalar(.19+random()*.34);bird.position.set(x,y,z);
    bird.rotation.set(.2*random(),a,.32*random()-.16);scene.add(bird);cranes.push([bird,a,y]);
    box(scene,.005,H-y,.005,x,(y+H)/2,z,gold);
    solid(scene,new T.SphereGeometry(.032,8,5),x,y+.21,z,gold);
  }
  const batches=mergeGeometries(staticParts,false);
  scene.add(new T.Mesh(batches,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  staticParts.length=0;
  pots.forEach(([x,z,r],i)=>{
    const p=i===0?blossom(1):plant(23+i);
    p.position.set(x,0,z);p.rotation.y=i*.81;
    if(i===0)p.rotation.z=.073;
    p.scale.setScalar(i===0?.81:i===1?1.32:1.07);scene.add(p);
    shadow(x,z,r*4,r*3.8);shadow(x,z,r*2.2,r*1.8);
  });
  const reflector=floor(scene);
  const dust=new T.InstancedMesh(new T.SphereGeometry(1,5,3),new T.MeshBasicMaterial({color:0xfff8d5}),110);
  const petal=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xffadbb}),60);
  const dummy=new T.Object3D();
  scene.add(dust,petal);
  const motes=Array.from({length:110},()=>[random()*8-4,random()*5,random()*9-5,random()*.013+.005]);
  function step(t) {
    for(const [bird,a,y] of cranes){bird.rotation.y=a+.22*Math.sin(.6*t+a);bird.rotation.z=.12*Math.cos(.84*t+a)}
    motes.forEach(([x,y,z,s],j)=>{
      dummy.position.set(x+.6*Math.sin(t*.4+j),(y+t*.083)%5,z+.36*Math.cos(t*.5+j));
      dummy.scale.setScalar(s*(.72+.39*Math.cos(j+t*1.7)));dummy.updateMatrix();dust.setMatrixAt(j,dummy.matrix);
      if(j<60){
        const yy=(y+5-(t*.24%5))%5;
        dummy.position.set(x*.52-.9+.6*Math.sin(t+j)+(.55-yy*.11),yy,z*.49-2.72+.37*Math.cos(t+j));
        dummy.rotation.set(t+j,t*2,j+t*.45);
        dummy.scale.set(s*2.29,s*1.5,s*.25);dummy.updateMatrix();petal.setMatrixAt(j,dummy.matrix);
      }
    });dust.instanceMatrix.needsUpdate=petal.instanceMatrix.needsUpdate=true;
  }
  return {frames,shadow,step,reflector};
}
