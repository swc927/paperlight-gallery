// The VVIP salon uses an independent renderer. Its only external resources
// are confirmed exhibition images. House portraits use the local collection.
import {clearSpace} from './crowd.js';
import {salonFurniture,salonConstrain as collide,salonRadius as R} from './salon-tracks.js';
import {playerStep} from './walk-traffic.js';
import {salonParty} from './salon-party.js';
import {pickShowOff} from './show-off.js';
import {createGuestVisitors} from './guest-visitors.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {glassFinish,glazingFrag} from './print-glass.js';
import {salonFrames} from './salon-frames.js';
import {moonStudy,nameplate,lettering,panel,glow,marble,windowView,backlight} from './guest-room-art.js';

const HEIGHT=6.3, STEP=Math.PI/4, WIDTH=2*R*Math.tan(STEP/2);
const walls=[0,1,2,4,6,7],gold=0xfac678,bronze=0x945632,ivory=0xfff2cb,onyx=0x271c2a;
const basis=a=>new T.Matrix4().makeRotationY(a).setPosition(-R*Math.sin(a),0,-R*Math.cos(a));

function marbleFloor(stone){
  // Subdued moving reflections on the inlaid stone, softened through the varnish.
  const shader={
    uniforms:{...Reflector.ReflectorShader.uniforms,stone:{value:null}},
    vertexShader:`
      uniform mat4 textureMatrix; varying vec2 st; varying vec4 ray;
      void main(){
        st=uv;
        ray=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D stone,tDiffuse; varying vec2 st; varying vec4 ray;
      void main(){
        vec3 slab=texture2D(stone,st).rgb;
        vec2 p=ray.xy/ray.w;
        vec2 s=vec2(.002,.004);
        vec3 glaze=(texture2D(tDiffuse,p+s).rgb+texture2D(tDiffuse,p-s).rgb+
          texture2D(tDiffuse,p+vec2(-s.x,s.y)).rgb+texture2D(tDiffuse,p+vec2(s.x,-s.y)).rgb)*.25;
        gl_FragColor=vec4(slab*.9+glaze*.14,1.);
        #include <colorspace_fragment>
      }`
  };
  const mesh=new Reflector(new T.PlaneGeometry(14,14),{textureWidth:576,textureHeight:416,multisample:0,clipBias:.001,shader});
  mesh.material.uniforms.stone.value=stone;
  return mesh;
}

function monogram(){
  const letters=[];
  function outline(x,pts){
    const s=new T.Shape(pts.map(([u,v])=>new T.Vector2(x+u,v)));
    letters.push(s);return s;
  }
  for(const x of [-1.27,-.52])outline(x,[[0,.69],[.29,0],[.36,0],[.66,.69],[.57,.69],[.37,.20],[.17,.69]]);
  outline(.25,[[0,0],[.15,0],[.15,.69],[0,.69]]);
  const p=outline(.59,[[0,0],[.15,0],[.15,.26],[.31,.26]]);
  p.bezierCurveTo(1.28,.26,1.28,.69,.90,.69).lineTo(.59,.69);
  const hole=new T.Path();hole.moveTo(.74,.33);hole.lineTo(.74,.62);hole.lineTo(.87,.62);
  hole.bezierCurveTo(1.09,.62,1.09,.33,.87,.33);p.holes.push(hole);
  return new T.ExtrudeGeometry(letters,{depth:.05,bevelThickness:.013,bevelSize:.012,bevelSegments:2});
}

export function createGuestRoom({renderer,canvas,onInspect,onApply,frameBottom,bears=[],exclude=[],shared,club}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.045,35);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const textureSet=new Set();
  function keep(map){textureSet.add(map);return map}
  function remove(map){if(textureSet.delete(map))map.dispose()}
  const light=new T.MeshBasicMaterial();
  const satin=new T.MeshPhongMaterial({shininess:19,specular:0x281d21});
  const metal=new T.MeshPhongMaterial({shininess:58,specular:0xffdea5});
  const basic=(map,alpha=false)=>new T.MeshBasicMaterial({map:keep(map),transparent:alpha,depthWrite:!alpha});
  const brass=new T.MeshPhongMaterial({color:gold,specular:0xffefba,shininess:24});
  const wallsilk=basic(panel()),skyline=basic(windowView()),sign=basic(lettering(),true);
  const halo=new T.SpriteMaterial({map:keep(glow()),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const glazing=new T.ShaderMaterial({
    uniforms:{time:{value:0},finish:glassFinish,cue:{value:new T.Vector3(0,0,1)}},
    vertexShader:`
      varying vec3 world,n; varying vec2 st;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(modelMatrix)*normal);
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:glazingFrag,transparent:true,depthWrite:false
  });
  const cube=new T.BoxGeometry(),flat=new T.PlaneGeometry(),globe=new T.SphereGeometry(1,14,8);
  const drum=new T.CylinderGeometry(1,1,1,24),gem=new T.OctahedronGeometry(),letters=monogram();
  const cushion=new RoundedBoxGeometry(1,1,1,2,.19);
  const batches=new Map(),matrix=new T.Matrix4(),obj=new T.Object3D();
  // Architectural ornament shares draw calls by material and geometry.
  function transform(x,y,z,w,h,d,rx,ry,rz){
    obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();
    return matrix.clone().multiply(obj.matrix);
  }
  function part(geo,mat,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const key=geo.id+':'+mat.id;
    if(!batches.has(key))batches.set(key,{geo,mat,parts:[]});
    batches.get(key).parts.push({model:transform(x,y,z,w,h,d,rx,ry,rz),color});
  }
  function board(mat,x,y,z,w,h){
    const mesh=new T.Mesh(flat,mat);
    mesh.matrixAutoUpdate=false;mesh.matrix.copy(transform(x,y,z,w,h,1,0,0,0));scene.add(mesh);
    return mesh;
  }
  function glowAt(x,y,z,size){
    const s=new T.Sprite(halo);s.position.set(x,y,z).applyMatrix4(matrix);
    s.scale.setScalar(size);scene.add(s);
  }
  const box=(...params)=>part(cube,...params);
  function ring(x,y,z,r,thickness,mat,color){
    const shape=new T.TorusGeometry(r,thickness,7,80);
    part(shape,mat,color,x,y,z,1,1,1,Math.PI/2);
  }

  const stone=keep(marble());
  const canReflect=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const floor=canReflect?marbleFloor(stone):new T.Mesh(new T.PlaneGeometry(14,14),basic(stone));
  floor.rotation.x=-Math.PI/2;
  scene.add(floor);
  const shade=new T.MeshBasicMaterial({map:halo.map,transparent:true,depthWrite:false,color:0x100715});
  function shadow(x,z,w,d){
    part(flat,shade,0xffffff,x,.006,z,w,d,1,-Math.PI/2);
  }
  scene.background=new T.Color(onyx);
  scene.add(new T.HemisphereLight(0xfff7ef,0xffd2bc,2.02));
  const lamp=new T.PointLight(0xffd29c,39,10,1.75);lamp.position.set(0,4.8,-1.3);scene.add(lamp);
  const key=new T.DirectionalLight(0xffffed,1.4);key.position.set(2,4,3);scene.add(key);

  const slots=[],hits=[],spark=[],frames=salonFrames();
  const aura=basic(backlight(),true);aura.blending=T.AdditiveBlending;aura.opacity=.62;
  const rope=new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(-1.6,.65,.93),new T.Vector3(0,.29,.93),new T.Vector3(1.6,.65,.93)
  ]),20,.033,8,false);
  function galleryWall(i){
    board(wallsilk,0,HEIGHT/2,0,WIDTH+.006,HEIGHT);
    // Layered cornice, side pilasters and wall lamps.
    for(const [y,h,d,color] of [[.16,.32,.14,onyx],[.30,.05,.18,gold],[.05,.05,.20,bronze],[6.15,.30,.29,onyx],[5.96,.05,.30,gold],[6.24,.08,.35,gold]]){
      box(metal,color,0,y,d/2,WIDTH,h,d);
    }
    box(light,ivory,0,5.9,.11,WIDTH,.038,.21);
    for(const s of [-1,1]){
      const x=2.37*s;
      box(satin,onyx,x,3,.13,.39,6,.28);
      for(const dx of [-.15,-.075,0,.075,.15])part(drum,metal,dx===0?gold:bronze,x+dx,3,.28,.027,5.35,.027);
      for(const y of [.43,.52,5.63,5.72])box(metal,gold,x,y,.24,.46,.052,.32);
      part(globe,metal,bronze,x,3,.36,.18,.71,.11);
      part(globe,light,ivory,x,3,.49,.135,.53,.135);
      for(const y of [2.47,3.53])part(gem,metal,gold,x,y,.49,.104,.25,.104);
      glowAt(x,3,.66,1.24);
    }
    const slot=walls.indexOf(i);
    if(slot<0){
      board(skyline,0,3.1,.06,4,5.32);
      for(let j=-2;j<=2;j++)box(metal,gold,j*.99,3.1,.11,.048,5.38,.08);
      for(const y of [.46,1.35,4.85,5.76])box(metal,gold,0,y,.11,4.05,.045,.08);
      return;
    }
    if(i===0||i===4){
      part(letters,brass,0xffffff,.035,4.97,.13,1,1,1);
      board(sign,0,4.68,.18,2.99,.42);
    }else{
      for(let j=-6;j<=6;j++){
        const h=.95-.13*Math.abs(j);
        box(metal,gold,.193*j,4.82,.15,.04,h,.08);
        part(gem,light,ivory,.193*j,4.89+.5*h,.15,.042,.072,.042);
      }
    }
    // Centre, flanking pair and three smaller side or rear cabinets.
    const centre=slot===0,premium=slot===1||slot===5;
    const side=centre?2.96:premium?2.4:2.02,y=centre?2.65:premium?2.54:2.43;
    const reach=side/2+.285,base=y-reach,bar=base-.306;
    const span=centre?3.16:premium?2.96:2.82;
    frames.add(matrix,side,y,slot);
    part(flat,aura,0xffffff,0,y,.01,reach*2.37,reach*2.37,1);
    // Share the brocade backing until each portrait is decoded. Generating
    // a second set of six full-sized temporary paintings slows phone entry.
    const empty=wallsilk.map;
    const print=board(basic(empty),0,y,.334,side,side);
    board(glazing,0,y,.344,side,side);
    // The gold corner rosettes catch the same spark pass as the cut glass.
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const corner=reach-.105,x=sx*corner,h=y+sy*corner;
      box(metal,bronze,x,h,.405,.164,.164,.055,0,0,STEP);
      box(metal,gold,x,h,.43,.134,.134,.043,0,0,STEP);
      part(gem,metal,0xffedc7,x,h,.457,.065,.065,.04);
      for(const sign of [1,-1]){
        const d=sign*.093;
        part(gem,light,ivory,x+d,h+d,.406,.012,.045,.012,0,0,-STEP);
      }
      const star=new T.Vector3(x,h,.494).applyMatrix4(matrix);
      spark.push(star.x,star.y,star.z);
    }
    for(const s of [-1,1]){
      for(const t of [0,1]){
        const u=reach-.102,offset=(1-t)*s*u;
        const width=centre?.935:.559;
        const a=t?s*u:0;
        box(metal,gold,offset,y+a,.375,t?width:.063,t?.063:width,.038);
        box(satin,onyx,offset,y+a,.401,t?width-.04:.035,t?.035:width-.04,.018);
        box(light,ivory,offset,y+a,.412,t?width-.12:.017,t?.017:width-.12,.01);
      }
    }
    if(centre){
      // Fluted gold wings set the principal case apart at the entrance.
      for(const sx of [-1,1]){
        for(let j=0;j<5;j++){
          const x=sx*(1.4+.087*j),length=.61-.088*j;
          box(metal,gold,x,5.28,.18,.028,length,.032);
          part(gem,light,ivory,x,5.34+length*.5,.18,.027,.058,.027);
        }
        for(let j=0;j<3;j++){
          const x=sx*(reach+.055+j*.054),length=2.84-.47*j;
          box(metal,gold,x,y,.107,.026,length,.036);
          for(const d of [-1,1])part(gem,light,ivory,x,y+d*(length*.5+.07),.107,.028,.062,.028);
        }
      }
    }
    // Keep the brass lettering above the cord when viewed from the aisle.
    box(satin,onyx,0,bar,.142,span+.105,.607,.25);
    box(metal,gold,0,bar,.269,span+.057,.556,.063);
    const plaque=board(basic(nameplate()),0,bar,.302,span,.508);
    slots[slot]={print,plaque,empty,reach,span,y,bar,point:new T.Vector3(0,y,.334).applyMatrix4(matrix)};
    print.userData.slot=plaque.userData.slot=slot;hits.push(print,plaque);
    const post=span/2+.243;
    for(const x of [-post,post]){
      shadow(x,.93,.79,.79);
      part(drum,metal,bronze,x,.054,.93,.19,.086,.19);
      part(drum,metal,gold,x,.326,.93,.043,.532,.043);
      part(globe,metal,gold,x,.585,.93,.092,.092,.092);
    }
    part(rope,satin,0xad183b,0,-.09,0,post/1.6,1,1);
  }
  for(let i=0;i<8;i++){matrix.copy(basis(i*STEP));galleryWall(i)}
  scene.add(frames.finish());
  matrix.identity();

  // Radial glazed ceiling and the stepped crystal light above the medallion.
  box(satin,onyx,0,6.42,0,14,.24,14);
  part(drum,light,0xf4c18d,0,6.305,0,3.98,.08,3.98);
  for(const r of [1.9,3.57,3.65,4.05,4.16,5.35,5.5,6.22])ring(0,6.23,0,r,.045,metal,gold);
  for(let j=0;j<32;j++){
    const a=STEP*j/4;
    box(metal,bronze,3.12*Math.sin(a),6.245,3.12*Math.cos(a),.041,.064,6.25,0,a);
    part(globe,light,ivory,4.77*Math.sin(a),6.24,4.77*Math.cos(a),.081,.038,.081);
  }
  const cz=-.7;
  part(drum,metal,gold,0,5.28,cz,.047,2,.047);
  for(let j=0;j<4;j++){
    const r=1.42-.34*j,y=5.72-.36*j,count=72-14*j;
    ring(0,y,cz,r,.045,metal,gold);
    ring(0,y-.062,cz,r,.029,light,ivory);
    for(let k=0;k<count;k++){
      const a=8*STEP*k/count,x=r*Math.sin(a),z=cz+r*Math.cos(a),h=.21+.16*Math.sin(6*a)**2+.061*(k%2);
      part(drum,light,k%3?ivory:gold,x,y-.5*h,z,.02,h,.02);
      part(gem,metal,k%3?0xffebb7:0xfffcf5,x,y-h-.063,z,.067,.138,.067,0,a);
      if(j===0&&k%9===0){
        part(drum,metal,gold,x,y+.27,z,.018,.54,.018);
        glowAt(x,y-.21,z,1.22);
      }
    }
  }
  part(gem,light,ivory,0,4.16,cz,.132,.265,.132);glowAt(0,4.33,cz,1.66);

  // Hand-cut tufted backrests, watch-chain piping and cross-grain velvet.
  // The inserts share batches with the existing upholstery and brasswork.
  const velvet=new T.MeshPhongMaterial({shininess:13,specular:0x5b2e45});
  velvet.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 nap;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n nap=position;');
    shader.fragmentShader='varying vec3 nap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float edge=1.0-abs(dot(normalize(vNormal),normalize(vViewPosition)));
      float pile=0.91+0.11*sin(dot(nap,vec3(3.3,1.2,6.2)));
      float weave=sin(nap.y*422.)*cos(nap.z*356.);
      diffuseColor.rgb*=pile+.083*weave*(1.-smoothstep(.001,.007,length(fwidth(nap))));
      diffuseColor.rgb+=pow(clamp(edge,0.,1.),3.)*vec3(.118,.039,.047);
    `);
  };
  const flute=new T.LatheGeometry([[.003,0],[.024,.024],[.038,.074],[.04,.159],[.038,.169]]
    .map(([r,y])=>new T.Vector2(r,y)),14);
  const glass=new T.MeshPhongMaterial({shininess:80,specular:0xfffcf2,transparent:true,opacity:.44,depthWrite:false});
  const bead=new T.TorusGeometry(1,.082,5,18);
  function servingCart(side,{x,z}){
    // Keep the central aisle clear and stay outside the visitors' walk.
    shadow(x,z,1.47,2.22);
    const stand=(c,dx,y,dz,r,h)=>part(drum,metal,c,x+dx,y,z+dz,r,h,r);
    for(const y of [.184,.789]){
      box(metal,gold,x,y,z,.592,.05,1.07);
      box(satin,0x351628,x,y+.025,z,.572,.022,1.049);
      for(const s of [-1,1])box(metal,bronze,x+s*.282,y+.038,z,.015,.036,1.059);
    }
    for(const dx of [-.253,.253]){
      for(const dz of [-.496,.496]){
        stand(gold,dx,.484,dz,.022,.713);
        part(globe,metal,gold,x+dx,.845,z+dz,.035,.035,.035);
        part(drum,metal,onyx,x+dx,.081,z+dz,.077,.055,.077,0,0,Math.PI/2);
        part(drum,metal,gold,x+dx,.081,z+dz,.047,.063,.047,0,0,Math.PI/2);
      }
      stand(gold,dx,.944,.496,.015,.212);
      box(metal,gold,x+dx,.505,z,.014,.022,1.02);
    }
    box(metal,gold,x,1.049,z+.496,.537,.033,.033);
    box(satin,onyx,x,1.049,z+.496,.278,.043,.043);
    for(let i=0;i<3;i++){
      const dx=(i===1?.116:-.085)*side,dz=-.39+i*.161;
      stand(gold,dx,.835,dz,.053,.009);
      stand(ivory,dx,.898,dz,.005,.128);
      part(flute,glass,0xffedd0,x+dx,.952,z+dz,1,1,1);
      part(flute,metal,0xffc57c,x+dx,.953,z+dz,.92,.545,.92);
      stand(0xffecb4,dx,1.046,dz,.035,.005);
      part(bead,metal,gold,x+dx,1.12,z+dz,.038,.038,.038,Math.PI/2);
      spark.push(x+dx,1.12,z+dz+.031);
      for(let k=0;k<4;k++)part(gem,light,ivory,x+dx+.013*Math.sin(k*9),1+.011*k,z+dz+.025,.003,.003,.003);
    }
    if(side===1){
      // Chilled bottle in a spun-brass ice bucket.
      stand(onyx,0,.93,.27,.127,.198);
      for(const y of [.838,.875,1.024])stand(gold,0,y,.27,.136,.013);
      stand(0x125344,0,1.087,.27,.076,.129);
      part(globe,metal,0x174433,x,1.158,z+.27,.076,.075,.076);
      stand(ivory,0,1.093,.27,.078,.075);
      for(const face of [-1,1]){
        part(gem,metal,gold,x+.074*face,1.093,z+.27,.01,.031,.025);
        part(gem,metal,onyx,x+.082*face,1.093,z+.27,.01,.022,.016);
      }
      stand(gold,0,1.25,.27,.032,.109);
      stand(onyx,0,1.307,.27,.036,.027);
      for(let j=0;j<8;j++)part(gem,metal,0xf6f1dd,x+.097*Math.sin(j*.785),1.032,z+.27+.097*Math.cos(j*.785),.026,.033,.024,.47,j);
      spark.push(x,1.286,z+.299);
    }else{
      // A tier of pastel petits fours with brass cake-stand finial.
      stand(gold,0,1.037,.26,.014,.409);
      for(let i=0;i<2;i++){
        const y=.937+.19*i,r=.171-.032*i;
        stand(gold,0,y,.26,r,.015);
        stand(ivory,0,y+.011,.26,r*.96,.009);
        for(let j=0;j<5;j++){
          const a=j*1.257,dx=r*.61*Math.sin(a),dz=.26+r*.61*Math.cos(a);
          const c=[0x884b36,0xf3b995,0xee8497,0xf0a76a,0x83b589][j];
          stand(c,dx,y+.06,dz,.039,.077);
          part(globe,satin,ivory,x+dx,y+.098,z+dz,.038,.014,.038);
          part(globe,satin,0xbc1745,x+dx,y+.119,z+dz,.014,.014,.014);
        }
      }
      part(globe,metal,gold,x,1.245,z+.26,.029,.029,.029);
      spark.push(x,1.245,z+.28);
    }
    for(let k=0;k<5;k++)stand(k%2?ivory:gold,0,.24+k*.017,.24,.205,.014);
    for(let j=0;j<3;j++){
      part(cushion,velvet,j===2?0xb48967:0x65192e,x,.255+.078*j,z-.236,.407,.088,.366);
    }
  }
  function seating({side,seat:{x,z},cart,plant}){
    shadow(x,z,2.49,4.78);
    for(const dx of [-.39,.39])for(const dz of [-1,1])part(drum,metal,gold,x+dx,.119,z+dz,.055,.22,.055);
    box(metal,gold,x,.24,z,1.035,.088,2.42);
    box(light,0xffcf7c,x,.247,z,1.044,.016,2.43);
    part(cushion,velvet,0x5c152e,x,.344,z,1.09,.191,2.51);
    part(cushion,velvet,0x7a1a37,x+side*.47,.75,z,.28,.93,2.56,0,0,-side*.134);
    for(let j=-3;j<=3;j++){
      const t=z+j*.298;
      part(cushion,velvet,j%2?0x8f233e:0x992a49,x+side*.33,.847,t,.241,.714,.316,0,0,-side*.135);
      for(const y of [.714,1.037])part(globe,metal,gold,x+side*(y<.75?.191:.239),y,t,.022,.023,.021);
    }
    for(const s of [-1,1]){
      part(cushion,velvet,0xa92a49,x-side*.085,.491,z+s*.516,.89,.195,1.031);
      part(cushion,velvet,0x781931,x,.65,z+s*1.12,1.07,.44,.25);
      box(metal,gold,x,.812,z+s*1.12,1.073,.013,.279);
      part(cushion,velvet,0xc04058,x,.862,z+s*1.12,1.077,.127,.298);
      part(cushion,velvet,0x296263,x+.056*side,.812,z+s*.726,.275,.529,.534,.21,.09,-side*.28);
      part(globe,metal,gold,x-.086*side,.808,z+s*.726,.021,.034,.034);
      spark.push(x-.536*side,.813,z+s*1.12);
    }
    servingCart(side,cart);
    const {x:px,z:pz}=plant;
    shadow(px,pz,1.57,1.57);
    part(drum,satin,0x164340,px,.36,pz,.341,.72,.341);
    for(const y of [.048,.126,.66,.72])part(drum,metal,gold,px,y,pz,.355,.04,.355);
    for(let j=0;j<18;j++){
      const a=j*2.4,h=.285+j*.016,tilt=1.1-j*.059,d=h*Math.sin(tilt);
      part(globe,satin,[0x356853,0x3b9270,0x214849][j%3],px+d*Math.sin(a),.663+h*Math.cos(tilt),pz+d*Math.cos(a),.138,h,.049,tilt,a,0);
    }
  }
  salonFurniture.forEach(seating);
  for(const {geo,mat,parts} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,parts.length);
    parts.forEach(({model,color},i)=>{
      mesh.setMatrixAt(i,model);mesh.setColorAt(i,new T.Color(color));
    });
    scene.add(mesh);
  }
  batches.clear();
  const gleamTime={value:0};
  const gleams=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(spark,3)),
    new T.ShaderMaterial({uniforms:{t:gleamTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`uniform float t;varying float strength;void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        strength=pow(.5+.5*cos(2.85*t+position.x*10.+position.z*9.),18.);
        gl_Position=projectionMatrix*eye;gl_PointSize=clamp(104./max(1.,-eye.z),4.,52.);
      }`,
      fragmentShader:`varying float strength;void main(){
        vec2 uv=abs(gl_PointCoord*2.-1.);
        float rays=exp(-min(uv.x,uv.y)*26.-max(uv.x,uv.y)*3.);
        gl_FragColor=vec4(1.,.81,.49,strength*(rays+exp(-dot(uv,uv)*46.)));
      }`}));
  scene.add(gleams);
  const dust=new Float32Array(126*3);
  for(let i=0;i<dust.length;i+=3){
    dust[i]=9*Math.sin(i*9.47)/2;dust[i+1]=2.84+2.4*Math.sin(i*7.11);dust[i+2]=4*Math.cos(i*18.4);
  }
  const motes=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dust,3)),
    new T.PointsMaterial({size:.035,map:halo.map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(motes);

  let disposed=false,paused=false,index=-1,target=null,drag=null;
  const keys=new Set(),stick=new T.Vector2(),ray=new T.Raycaster(),pointer=new T.Vector2();
  const home={x:0,z:4.91,yaw:0,pitch:.127};
  const eye={...home};
  function walk(){
    if(index>=0&&crew){eye.x=crew.motion.x;eye.z=crew.motion.z}
    index=-1;target=null;
  }
  function art(){
    if(index>=0&&slots[index].entry)return index;
    let selected=-1,best=-Infinity;
    for(const [i,{point,entry}] of slots.entries()){
      if(!entry)continue;
      const x=point.x-eye.x,z=point.z-eye.z,d=Math.hypot(x,z);
      const score=-(x*Math.sin(eye.yaw)+z*Math.cos(eye.yaw))/d;
      if(score>best){best=score;selected=i}
    }
    return selected;
  }
  const crew=club&&salonParty({...club,frames:slots,art,scene,camera,bears,canvas,eye,walk,constrain:collide});
  if(crew)Object.assign(home,crew.first);
  let patrons=createGuestVisitors({scene,camera,bears,exclude,shared,constrain:collide});
  const loader=new T.TextureLoader();
  function setEntries(entries){
    if(disposed)return;
    const display=[];
    for(const [i,e] of entries.entries())if(e)display[e.slot??i]=e;
    slots.forEach((slot,i)=>{
      const entry=display[i],previous=slot.entry,first=!('entry' in slot);
      slot.entry=entry?{...entry}:undefined;
      const {print,plaque,empty}=slot;
      // Days and rank can change independently of the portrait. A price or
      // queue refresh must never initiate a second download of the same art.
      if(['number','rarityLabel','queueLabel','priceLabel'].some(key=>entry?.[key]!==previous?.[key])){
        remove(plaque.material.map);
        plaque.material.map=keep(nameplate(entry));
      }
      if(!first&&previous?.image===entry?.image&&previous?.number===entry?.number&&!slot.retry)return;
      slot.retry=false;
      if(print.material.map!==empty)remove(print.material.map);
      print.material.map=empty;
      const pending=slot.pending={};
      const current=()=>!disposed&&slot.pending===pending;
      const fallback=()=>{
        if(!current())return;
        print.material.map=keep(moonStudy(i,entry?.number));
        slot.retry=!!entry?.image;
      };
      if(!entry?.image){fallback();return}
      loader.load(entry.image,map=>{
        if(!current()){map.dispose();return}
        map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
        print.material.map=keep(map);
      },undefined,fallback);
    });
  }
  function destination(i){
    if(i<0)return home;
    const {y,reach,bar,span}=slots[i],top=i===0?5.48:y+reach,low=bar-.28;
    const yaw=STEP*walls[i],slope=Math.tan(camera.fov*Math.PI/360);
    // Include both the raised corners and the price plaque in the focus view.
    const distance=Math.min(7.96,Math.max(3.3,(top-low)/(camera.aspect>1.95?1.32:1.55)/slope,
      (Math.max(reach,span/2+.05)+.17)/(slope*camera.aspect)+.23));
    // On a short phone the navigation may cover the price even without a
    // joystick. Keep the plaque above it without moving the player's feet.
    const lower=Math.atan((low-1.62)/distance);
    const centre=(Math.atan((top-1.62)/distance)+lower)/2;
    const roomBelow=Math.max(0,2*frameBottom()/(canvas.clientHeight||window.innerHeight)-1);
    const pitch=Math.min(centre,lower+Math.atan(slope*roomBelow));
    return {x:-(R-distance-.39)*Math.sin(yaw),z:-(R-distance-.39)*Math.cos(yaw),yaw,pitch};
  }
  function focus(i){
    if(i>=slots.length||i< -1||!Number.isInteger(i))return;
    if(i<0)walk();
    index=i;
    const goal=destination(i);
    const diff=goal.yaw-eye.yaw;
    target={...goal,yaw:eye.yaw+Math.atan2(Math.sin(diff),Math.cos(diff))};
    // Pick a free spot at the entrance once, so we never orbit a friend
    // who took the original spot while we were looking at a print.
    if(i<0&&crew)clearSpace(target,crew.positions.slice(1),1.1,collide);
  }
  function next(delta){focus((index<0?(delta<0?slots.length-1:0):index+slots.length+delta)%slots.length)}
  function resize(){
    const w=canvas.clientWidth||window.innerWidth,h=canvas.clientHeight||window.innerHeight;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=T.MathUtils.clamp(61+18*(1-camera.aspect),60,76);
    camera.updateProjectionMatrix();
    if(index!==-1)focus(index);
  }
  function move(x,y){stick.set(x,y).clampLength(0,1)}
  function reset(){keys.clear();move(0,0);drag=null;canvas.style.cursor='grab'}
  function setPaused(value){paused=value;reset();crew?.reset()}
  function inactive(){
    const el=document.activeElement;
    return paused||canvas.hidden||el?.isContentEditable||el?.matches('input,textarea,select');
  }
  function pick(e){
    const b=canvas.getBoundingClientRect();
    pointer.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);
    ray.setFromCamera(pointer,camera);
    return ray.intersectObjects(hits,false)[0]?.object.userData.slot;
  }
  const events=new AbortController();
  function listen(el,name,fn){el.addEventListener(name,fn,{signal:events.signal})}
  listen(canvas,'pointerdown',e=>{
    if(drag||inactive()||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};
    canvas.style.cursor='grabbing';
  });
  listen(canvas,'pointermove',e=>{
    if(inactive())return;
    if(!drag){
      if(e.pointerType==='mouse')canvas.style.cursor=pick(e)!=null?'pointer':'grab';
      return;
    }
    if(drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    walk();drag.moved=true;
    const speed=2.8/Math.max(420,Math.min(canvas.clientWidth,canvas.clientHeight));
    eye.yaw-=dx*speed;
    eye.pitch=T.MathUtils.clamp(eye.pitch-dy*speed,-.90,1.06);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  listen(canvas,'pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const tap=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7;
    drag=null;canvas.style.cursor='grab';
    if(!tap||inactive())return;
    const i=pick(e);
    const hit=index<0&&shared&&pickShowOff(ray,scene,crew?.root);
    if(hit&&(!Number.isInteger(i)||hit.distance<(ray.intersectObjects(hits,false)[0]?.distance??Infinity))){
      shared.show(hit.root,hit.kind);return;
    }
    if(i==null)return;
    index=i;target=null;
    if(slots[i].entry)onInspect(slots[i].entry,i);else onApply(i);
  });
  listen(canvas,'lostpointercapture',e=>{if(drag?.id===e.pointerId)reset()});
  listen(window,'blur',reset);
  listen(window,'keydown',e=>{
    if(inactive()||e.altKey||e.metaKey||e.ctrlKey||!/^Key[WASD]$|^Arrow(Up|Down|Right|Left)$/.test(e.code))return;
    e.preventDefault();keys.add(e.code);
  });
  listen(window,'keyup',e=>keys.delete(e.code));
  const held=(a,b)=>Number(keys.has(a)||keys.has(b));
  function step(time,dt){
    if(disposed)return;
    dt=Math.min(.065,Math.max(0,dt));
    let walking=false;
    if(inactive()){if(drag||keys.size||stick.lengthSq())reset()}
    else{
      const x=stick.x+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
      const y=stick.y+held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
      if(x||y){
        walking=true;
        walk();
        const d=2.88*dt/Math.max(1,Math.hypot(x,y));
        const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw);
        const from={x:eye.x,z:eye.z};
        eye.x+=d*(x*c-y*s);eye.z-=d*(x*s+y*c);
        const others=crew?crew.positions.slice(1).concat(patrons.positions):patrons.positions;
        playerStep(eye,from,others,dt,collide,true,1.06);
      }else if(target){
        const k=reduced?1:1-Math.exp(-6.5*dt);
        for(const p in target)eye[p]+=(target[p]-eye[p])*k;
        if(index<0&&crew)clearSpace(eye,crew.positions.slice(1),1.06,collide);
      }
    }
    camera.position.set(eye.x,1.62,eye.z);
    camera.rotation.set(eye.pitch,eye.yaw,0,'YXZ');
    crew?.position(index,dt,walking);
    if(!reduced){
      gleamTime.value=time;
      motes.rotation.y=time*.029;motes.position.y=.107*Math.sin(time*.49);
      halo.opacity=.75+.085*Math.sin(time*.96);glazing.uniforms.time.value=time;
    }
    const party=shared?.roster;
    if(party&&(party.length!==exclude.length||party.some((row,i)=>row.bear!==exclude[i]))){
      // Recast just the audience when a friend claims or releases a bear.
      exclude=party.map(row=>row.bear);
      patrons.dispose();
      patrons=createGuestVisitors({scene,camera,bears,exclude,shared,constrain:collide});
    }
    const ambient=patrons.step(time,dt,index,crew);
    crew?.apply(dt,time,ambient);
    renderer.render(scene,camera);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;events.abort();crew?.dispose();reset();canvas.style.cursor='';
    patrons.dispose();
    const geometry=new Set(),materials=new Set();
    scene.traverse(o=>{
      if(o.geometry&&!o.isSprite)geometry.add(o.geometry);
      if(o.material&&!o.isReflector)materials.add(o.material);
      if(o.isInstancedMesh)o.dispose();
    });
    if(floor.isReflector)floor.dispose();
    for(const item of [...textureSet,...materials,...geometry])item.dispose();
    textureSet.clear();scene.clear();
  }
  resize();reset();
  return {setEntries,step,resize,dispose,focus,next,move,setPaused,
    serve:kind=>!disposed&&!paused&&!!crew?.serve(kind),
    get motion(){return crew?.motion},get action(){return crew?.action??null},get index(){return index}};
}
