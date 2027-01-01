// Suspended concert photographs, facing the arrival walk in six salons.
// The wires attach to the outer chandelier ring, above the lounge furniture.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {arcadeSight,bayFor,salons} from './arcade-plan.js';
import {photos,photoUrl} from './jay-archive.js';

const exhibition=new Map([[0,1],[1,0],[2,4],[5,2],[6,3],[8,5]]);

function print(image,photo,w,h,label){
  // Keep every photograph intact. Credits and the date occupy a separate
  // velvet strip beneath it. The archive supplies the full size and links.
  const canvas=document.createElement('canvas');
  const scale=(navigator.maxTouchPoints?768:1024)/Math.max(w,h+label);
  canvas.width=Math.round(w*scale);canvas.height=Math.round((h+label)*scale);
  const c=canvas.getContext('2d',{alpha:false});
  c.scale(canvas.width/w,canvas.height/(h+label));
  c.fillStyle='#251424';c.fillRect(0,0,w,h+label);
  c.drawImage(image,0,0,w,h);
  c.fillStyle='#efb872';c.fillRect(0,h,w,.012);
  c.translate(0,h);
  c.textBaseline='middle';
  c.fillStyle='#ffe5b0';c.font='bold 120px Georgia,serif';
  c.scale(.001,.001);
  c.fillText('JAY CHOU',68,126,w*590);
  c.textAlign='right';c.fillStyle='#f4c589';c.font='bold 81px sans-serif';
  c.fillText('LIVE   /   '+photo.date.slice(0,4),w*1000-68,126,w*340);
  c.fillStyle='#f0dace';c.font='56px sans-serif';c.textAlign='center';
  const credit=photo.author+(photo.cropBy?'  ·  Crop '+photo.cropBy:'')+'  ·  '+photo.license;
  c.fillText(credit,w*500,243,w*1000-138);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

export function jayGallery(scene){
  const mounted=[],loading=new Set();
  const box=new T.BoxGeometry();
  const metal=new T.MeshStandardMaterial({roughness:.32,metalness:.41});
  function mount(i,index,image){
    const room=salons[i],photo=photos[index],landscape=photo.width>photo.height;
    // Ink Studio and the Tea Room have lower pendant lamps.
    const low=i===1||i===6;
    const h=landscape?1.54:low?1.94:2.14,w=h*photo.width/photo.height,label=.32;
    const y=landscape?3.66:low?3.72:3.86,offset=low?0:.29;
    const radius=3.36+.19*(i%3),height=5.97+.16*(i%3);
    const z=radius-.18;
    const face=new T.PlaneGeometry(w,h+label).translate(0,-label/2,.084);
    // One draw for both sides, with correctly oriented lettering either way.
    const art=new T.Mesh(mergeGeometries([face,face.clone().rotateY(Math.PI)]),
      new T.MeshBasicMaterial({map:print(image,photo,w,h,label),toneMapped:false}));
    art.position.set(room.x+offset,y,room.z+z);
    art.name='Jay Chou · '+room.name;
    art.userData.jayPhoto=index;
    const gold=0xfacd84,bronze=0x9e602c,ink=0x281725,ivory=0xfff3c9;
    const rails=[];
    function bar(color,x,y,z,w,h,d,roll=0){
      const m=new T.Matrix4().makeRotationZ(roll);
      m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
      rails.push([m,new T.Color(color)]);
    }
    bar(ink,0,-label/2,0,w+.14,h+label+.14,.151);
    for(const s of [-1,1]){
      // The two suspension cables terminate on the circular lighting rail.
      const x=s*w*(low?.24:.35),top=height-y,bottom=h/2+.08;
      const anchor=Math.sqrt(radius*radius-(x+offset)**2)-z;
      bar(gold,x,(top+bottom)/2,0,.019,top-bottom,.019);
      bar(bronze,x,top,anchor/2,.05,.05,Math.abs(anchor)+.08);
      bar(gold,x,bottom,0,.106,.107,.104);
      for(const [a,b,d,c] of [[.015,.03,.18,ivory],[.046,.034,.19,bronze],[.079,.032,.205,gold]]){
        bar(c,s*(w/2+a),-label/2,0,b,h+label+2*a,d);
        bar(c,0,s*((h+label)/2+a)-label/2,0,w+2*a+b,b,d);
      }
      for(const side of [-1,1]){
        const x=side*(w/2+.05),y=s*((h+label)/2+.05)-label/2;
        bar(gold,x,y,0,.108,.108,.212,Math.PI/4);
        bar(ink,x,y,0,.055,.055,.22,Math.PI/4);
        bar(ivory,x,y,0,.025,.025,.23,Math.PI/4);
      }
    }
    const frame=new T.InstancedMesh(box,metal,rails.length);
    rails.forEach(([matrix,color],j)=>{frame.setMatrixAt(j,matrix);frame.setColorAt(j,color)});
    art.add(frame);scene.add(art);art.updateMatrixWorld();
    mounted.push(art);
  }
  let start=0;
  function step(camera){
    if(document.body.dataset.ready!=='yes'||!/^https?:$/.test(location.protocol))return;
    if(!start)start=performance.now()+1000;
    if(performance.now()<start)return;
    const room=bayFor(camera.position);
    if(!exhibition.has(room)||loading.has(room))return;
    const index=exhibition.get(room);
    loading.add(room);
    const image=new Image();
    image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';image.decoding='async';
    image.src=photoUrl(index);
    image.decode().then(()=>mount(room,index,image),()=>{/* Leave the salon intact when offline. */});
  }
  function pick(ray){
    for(const {object,distance,point} of ray.intersectObjects(mounted,false)){
      if(arcadeSight(ray.ray.origin,point))return {tab:'photos',index:object.userData.jayPhoto,distance,point};
    }
  }
  return {step,pick};
}
