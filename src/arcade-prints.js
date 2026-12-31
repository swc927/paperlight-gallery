import {placements,salons,bayFor} from './arcade-plan.js';
import {visibleSalons} from './arcade-sightlines.js';
import {trimSalons} from './salon-design.js';
// Permanent hanging follows each salon's available walls and corners.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {glassFinish,glazingFrag} from './print-glass.js';

const face=2.56, plaqueY=.49-2.25, plaqueZ=-.145;
const bronze=0x8d492a,gold=0xe4a359,champagne=0xffdf9d,ink=0x23141c,opal=0xffefca;
const canvas=(width,height)=>{
  const sheet=document.createElement('canvas');
  sheet.width=width;sheet.height=height;
  return sheet.getContext('2d',{alpha:false});
};
function unlit(sheet,fog=true){
  const map=new T.CanvasTexture(sheet.canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=6;
  return new T.MeshBasicMaterial({map,fog,toneMapped:false});
}

// A section through a mitred frame. Each point describes the *end* of a
// flat facet, with the depth measured out from the artwork toward the viewer.
function moulding(){
  const positions=[],colors=[],lustre=[],indices=[];
  function patch(points,colour,spec){
    const start=positions.length/3,c=new T.Color(colour);
    for(const p of points){positions.push(...p);colors.push(c.r,c.g,c.b);lustre.push(spec)}
    indices.push(start,start+1,start+2);
    if(points.length===4)indices.push(start,start+2,start+3);
  }
  function rim(w,h,y,z,profile){
    const corner=(j,[r,d])=>[(j===0||j===3?-1:1)*(w+r),y+(j<2?-1:1)*(h+r),z+d];
    for(let k=1;k<profile.length;k++){
      const last=profile[k-1],next=profile[k], [,,colour,spec=.72]=next;
      for(let j=0;j<4;j++){
        const n=(j+1)%4;
        patch([corner(j,last),corner(j,next),corner(n,next),corner(n,last)],colour,spec);
      }
    }
  }
  // Negative lustre marks luminous ceramic. A second diffuser runs along
  // the return so a visitor sees the illuminated cases all the way down the hall.
  rim(face/2,face/2,0,0,[
    [0,-.02],[0,.004,ink,.1],[.009,.009,ink,.08],[.015,.016,champagne],
    [.022,.017,bronze],[.028,.021,0xffce82,-1],[.041,.027,opal,-1],
    [.061,.029,0xfff7dc,-1],[.069,.031,0xffdd9c,-1],
    [.075,.047,gold],[.083,.052,champagne],[.091,.047,bronze],[.096,.035,ink,.16],
    [.104,.033,bronze],[.11,.041,gold],[.115,.054,bronze],[.123,.065,champagne],
    [.126,.066,gold],[.147,.066,0x834022,.36],[.152,.071,champagne],
    [.16,.073,gold],[.171,.066,bronze],[.176,.045,ink,.2],[.18,.039,gold],
    [.18,.018,bronze],[.175,.012,ink,.1],[.175,-.014,bronze],
    [.18,-.021,champagne],[.18,-.033,gold],[.172,-.045,bronze],
    [.172,-.058,0xffca7e,-1],[.172,-.101,opal,-1],[.172,-.114,0xffca7e,-1],
    [.18,-.12,gold],[.18,-.131,bronze],[.165,-.14,ink,.14],
    [.165,-.226,0x603024,.43],[.16,-.235,champagne],[.16,-.25,bronze],
    [.14,-.265,ink,.15],[.14,-.301,0x421f1e,.25]
  ]);
  rim(1,.175,plaqueY,plaqueZ,[
    [0,-.02],[0,.003,ink],[.006,.011,champagne],[.012,.01,gold],
    [.017,.004,bronze],[.023,.006,champagne],[.026,-.007,bronze],
    [.026,-.062,ink,.13],[.017,-.069,gold],[.017,-.156,bronze]
  ]);
  // Cut brass rosettes at the mitres, with an opal cabochon in the centre.
  function diamond(x,y,z,w,h,rise,stone=false){
    const top=[x,y+h,z],bottom=[x,y-h,z],left=[x-w,y,z],right=[x+w,y,z],tip=[x,y,z+rise];
    patch([bottom,right,tip],stone?gold:bronze,.75);
    patch([right,top,tip],stone?opal:champagne,.8);
    patch([top,left,tip],stone?0xfffae9:gold,.92);
    patch([left,bottom,tip],stone?champagne:0x9a5431,.62);
  }
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      const x=a*1.416,y=b*1.416;
      diamond(x,y,.072,.061,.061,.031);
      diamond(x,y,.101,.023,.023,.013,true);
      for(let k=1;k<=3;k++){
        const d=.045-.008*k;
        diamond(x-a*.077*k,y,.068,d,.013,.016);
        diamond(x,y-b*.077*k,.068,.013,d,.016);
      }
    }
    diamond(.947*a,plaqueY,plaqueZ+.001,.013,.025,.014);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('lustre',new T.Float32BufferAttribute(lustre,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

const vertexShader=`
  #include <fog_pars_vertex>
  varying vec3 world,n;
  varying vec2 st;
  #ifdef USE_COLOR
    attribute float lustre;
    varying float sheen;
    varying vec3 tint;
  #endif
  void main(){
    mat4 frame=modelMatrix*instanceMatrix;
    world=(frame*vec4(position,1.)).xyz;
    n=mat3(frame)*normal;
    st=uv;
    #ifdef USE_COLOR
      sheen=lustre;
      tint=color;
    #endif
    vec4 mvPosition=viewMatrix*vec4(world,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
const metalShader=`
  #include <fog_pars_fragment>
  varying vec3 world,n,tint;
  varying float sheen;
  uniform float time;
  float bell(float d){return exp(-d*d);}
  void main(){
    vec3 ray=reflect(normalize(world-cameraPosition),n);
    float span=world.z+world.y;
    float lamp=pow(max(0.,cos(1.74533*(span+ray.z*3.+ray.y*2.)+.21*sin(time*.6))),18.);
    float skylight=bell((ray.y-.47)*8.)+.8*bell((ray.y-.8)*16.);
    float key=.54+.28*n.y+.24*abs(n.x)+.075*sin(span*.83);
    float glint=sheen*(.16+.74*lamp+.9*skylight);
    vec3 colour=sheen<0.?tint:tint*(key+glint)+vec3(1.,.81,.52)*glint*glint*.47;
    gl_FragColor=vec4(colour,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
const spillShader=`
  varying vec2 st;
  void main(){
    vec2 p=abs(st-.5)*vec2(3.58,3.9);
    vec2 q=max(vec2(0.),p-vec2(1.375));
    float d=max(0.,length(q)-.07);
    float strength=(.31*exp(-d*14.)+.13*exp(-d*6.))*(1.-smoothstep(.16,.34,d));
    gl_FragColor=vec4(1.,.59,.24,strength);
    #include <colorspace_fragment>
  }`;

function fittings(scene,frames,clock){
  const parts=[];
  function repeat(shape,settings,name){
    const material=new T.ShaderMaterial({vertexShader,uniforms:{time:clock},...settings});
    const mesh=new T.InstancedMesh(shape,material,frames.length);
    frames.forEach((frame,i)=>mesh.setMatrixAt(i,frame.mesh.matrix));
    mesh.computeBoundingSphere(); // Keep all-room bounds even after the visible subset changes.
    mesh.name=name;scene.add(mesh);parts.push(mesh);
  }
  repeat(moulding(),{
    vertexColors:true,fragmentShader:metalShader,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),time:clock}
  },'Bronze and opal cases');
  repeat(new T.PlaneGeometry(3.58,3.9).translate(0,0,-.22),{
    fragmentShader:spillShader,blending:T.AdditiveBlending,transparent:true,depthWrite:false
  },'Wall spill');
  repeat(new T.PlaneGeometry(face,face).translate(0,0,.004),{
    uniforms:{time:clock,finish:glassFinish,cue:{value:new T.Vector3(0,0,1)}},
    fragmentShader:glazingFrag,transparent:true,depthWrite:false
  },'Arcade glass');
  return mask=>{
    let count=0;
    for(const frame of frames)if(mask&(1<<frame.room)){
      for(const part of parts)part.setMatrixAt(count,frame.mesh.matrix);
      count++;
    }
    for(const part of parts){part.count=count;part.instanceMatrix.needsUpdate=true}
  };
}

function plate(c,item,i,count){
  const enamel=c.createLinearGradient(0,0,0,64);
  enamel.addColorStop(0,'#342131');enamel.addColorStop(.65,'#181420');enamel.addColorStop(1,'#251826');
  c.fillStyle=enamel;c.fillRect(0,0,360,64);
  c.fillStyle='#ad7f50';c.fillRect(253,12,1.4,40);
  c.textBaseline='middle';c.textAlign='center';c.fillStyle='#fff2d5';
  c.font='31px Display, Georgia, serif';c.fillText(item.title,133,33,213);
  c.fillStyle='#f6c985';c.font='800 18px Nunito, sans-serif';
  c.fillText(String(i+1).padStart(2,'0')+' / '+count,295,33,68);
}

// Merged atlas surfaces stay just behind the individual interactive planes.
// A narrow guard band keeps neighbouring images out of the mipmapped edges.
function tile(w,h,x,y,width,height,sheet){
  const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
  for(let k=0;k<4;k++){
    uv.setXY(k,(x+uv.getX(k)*width)/sheet.width,1-(y+(1-uv.getY(k))*height)/sheet.height);
  }
  return g;
}
async function paint(source,c,x,y,size){
  const image=new Image();
  image.src=source;
  try{
    await image.decode();
    c.imageSmoothingQuality='high';
    c.drawImage(image,x,y,size,size);
  }finally{image.removeAttribute('src')}
}

// An immediate catalogue card keeps each case identifiable and clickable
// during a quick room change, and remains usable if a single image is bad.
function catalogueCard(c,x,y,size,item){
  const wash=c.createLinearGradient(x,y,x,y+size);
  wash.addColorStop(0,'#4b3440');wash.addColorStop(1,'#201926');
  c.fillStyle=wash;c.fillRect(x,y,size,size);
  c.strokeStyle='#b18153';c.strokeRect(x+14.5,y+14.5,size-29,size-29);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f5cf94';
  c.font='bold 14px Nunito, sans-serif';c.fillText('P H A N T A B E A R',x+size/2,y+75,size-38);
  c.font='35px Display, Georgia, serif';c.fillText('#'+item.number,x+size/2,y+116,size-38);
}

export async function hangArcade(scene,{items}){
  const clock={value:0},cell=200,columns=4,detail=new T.PlaneGeometry(face,face);
  const plaques=canvas(5*360,Math.ceil(items.length/5)*64),labels=[];
  // Updating one salon costs a fraction of re-uploading an all-gallery atlas.
  const rooms=salons.map(({i,first,count})=>({
    i,first,prints:canvas(columns*cell,Math.ceil(count/columns)*cell),planes:[],waiting:[]
  }));
  const frames=items.map((item,i)=>{
    const spot=placements[i];
    const point=new T.Vector3().copy(spot.point),normal=new T.Vector3().copy(spot.normal);
    const mesh=new T.Mesh(detail,new T.MeshBasicMaterial({fog:false,toneMapped:false}));
    mesh.position.copy(point);mesh.rotation.y=Math.atan2(normal.x,normal.z);mesh.updateMatrix();
    mesh.name=item.title;mesh.userData.i=i;mesh.visible=false;scene.add(mesh);
    const x=i%5*360,y=Math.floor(i/5)*64;
    plaques.save();plaques.translate(x,y);plate(plaques,item,i,items.length);plaques.restore();
    labels.push(tile(2,.35,x+1,y+1,358,62,plaques.canvas).translate(0,plaqueY,plaqueZ).applyMatrix4(mesh.matrix));
    const room=rooms[spot.room],slot=i-room.first;
    const u=slot%columns*cell,v=Math.floor(slot/columns)*cell;
    catalogueCard(room.prints,u,v,cell,item);
    room.planes.push(tile(face,face,u+4,v+4,cell-8,cell-8,room.prints.canvas)
      .translate(0,0,-.003).applyMatrix4(mesh.matrix));
    const frame={i,mesh,point,normal,room:spot.room};
    room.waiting.push({frame,u,v});
    return frame;
  });
  const overview=new T.Group(),titles=new T.Mesh(mergeGeometries(labels),unlit(plaques));
  for(const room of rooms){
    room.mesh=new T.Mesh(mergeGeometries(room.planes),unlit(room.prints));
    room.mesh.name=salons[room.i].name+' prints';overview.add(room.mesh);
    room.planes.length=0;
  }
  overview.name='Arcade prints';titles.name='Engraved catalogue plates';
  scene.add(overview,titles);
  const showCases=fittings(scene,frames,clock);

  const ready=new Set(),pending=new Set(),failed=new Set(),queue=[];
  const batch=globalThis.navigator?.maxTouchPoints>0?2:3;
  let loading=false,remaining=frames.length,visible=-1;
  async function thumbnail(prints,{frame,u:x,v:y}){
    const s=cell-8;
    try{
      await paint(items[frame.i].image,prints,x+4,y+4,s);
      // Extrude edge texels without cropping the original square.
      for(const off of [0,cell-4]){
        const edge=off===0?4:cell-5;
        prints.drawImage(prints.canvas,x+edge,y+4,1,s,x+off,y+4,4,s);
        prints.drawImage(prints.canvas,x+4,y+edge,s,1,x+4,y+off,s,4);
      }
    }catch{ /* Leave the catalogue card. A close-up can still retry. */ }
    ready.add(frame);remaining--;
  }
  async function load(room){
    loading=true;
    const next=room.waiting.splice(0,batch);
    await Promise.all(next.map(slot=>thumbnail(room.prints,slot)));
    room.mesh.material.map.needsUpdate=true;loading=false;
  }
  // Only the landing room gates entry. Thereafter schedule at most one
  // small group per rendered frame, reconsidering priority after each jump.
  const hash=globalThis.location?.hash;
  const entrance=rooms[hash==='#bridge'?3:0];
  while(entrance.waiting.length)await load(entrance);
  const eye=new T.Vector3();
  function preload(){
    const current=bayFor(eye);
    let next,closest=Infinity;
    for(const room of rooms){
      if(!room.waiting.length)continue;
      if(room.i===current){next=room;break}
      const {x,z}=salons[room.i];
      const score=(eye.x-x)**2+(eye.z-z)**2+((visible&(1<<room.i))?0:1e5);
      if(score<closest){next=room;closest=score}
    }
    next.waiting.sort((a,b)=>a.frame.point.distanceToSquared(eye)-b.frame.point.distanceToSquared(eye));
    load(next);
  }

  // The individual high-resolution faces stay on the original hit meshes.
  function sharpen(frame){
    const c=canvas(512,512);
    pending.add(frame);
    paint(items[frame.i].image,c,0,0,512).then(()=>{
      if(frame.point.distanceToSquared(eye)>121||!(visible&(1<<frame.room)))return;
      const mesh=frame.mesh;
      mesh.material.dispose();mesh.material=unlit(c,false);mesh.visible=true;
    }).catch(()=>failed.add(frame)) // Keep the overview if a detail decode fails.
      .finally(()=>pending.delete(frame));
  }
  function step(t,camera){
    clock.value=t;
    if(!camera)return;
    eye.copy(camera.position);
    const mask=trimSalons(visibleSalons(eye),salons,camera);
    if(mask!==visible){
      visible=mask;showCases(mask);
      for(const room of rooms)room.mesh.visible=!!(mask&(1<<room.i));
    }
    if(remaining&&!loading)preload();
    queue.length=0;
    for(const frame of frames){
      const {mesh,point,room}=frame,d=point.distanceToSquared(eye);
      if(d>121||!(mask&(1<<room))){
        if(mesh.visible){mesh.visible=false;mesh.material.map.dispose();mesh.material.map=null}
      }else if(d<81&&!mesh.visible&&ready.has(frame)&&!pending.has(frame)&&!failed.has(frame)){
        queue.push(frame);
      }
    }
    queue.sort((a,b)=>a.point.distanceToSquared(eye)-b.point.distanceToSquared(eye));
    for(const frame of queue){
      if(pending.size>=batch)break;
      sharpen(frame);
    }
  }
  return {frames,step};
}
