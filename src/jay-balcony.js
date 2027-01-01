// The twelve silk-lined arches remain above the PhantaBear lightboxes.
// Share a single texture across the rails. A ray hit uses the tile's UV
// to distinguish the two sleeves in a paired display.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {photos,photoUrl} from './jay-archive.js';
import {drawSleeve} from './jay-sleeves.js';
import catalogue from './jay-catalog.json';

export function jayBalcony(scene){
  const atlas=document.createElement('canvas');
  atlas.width=2048;atlas.height=1536;
  const c=atlas.getContext('2d',{alpha:false});
  const map=new T.CanvasTexture(atlas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const trim=[],cards=[],frames=[];
  const photosAt=new Map([[1,0],[4,3],[7,2],[10,4]]);
  const pending=[];
  let first=0;
  function mount(slot){
    const a=slot<6?-1:1,z=7.5-3*(slot%6),turn=-a*Math.PI/2;
    const col=slot%4,row=Math.floor(slot/4);
    const entry=photosAt.has(slot)?{tab:'photos',index:photosAt.get(slot)}:{tab:'studio',index:first};
    if(entry.tab==='studio')first+=2;
    cards.push(entry);
    const geom=new T.PlaneGeometry(2.29,2.29).rotateY(turn).translate(6.27*a,6.85,z);
    const uv=geom.attributes.uv;
    for(let j=0;j<4;j++)uv.setXY(j,(col+.003+.994*uv.getX(j))/4,(2-row+.003+.994*uv.getY(j))/3);
    frames.push(geom);
    for(const s of [-1,1]){
      trim.push(new T.BoxGeometry(.14,2.37,.045).translate(6.29*a,6.85,z+s*1.16));
      trim.push(new T.BoxGeometry(.14,.045,2.29).translate(6.29*a,6.85+s*1.16,z));
    }
    function print(image){
      c.save();c.translate(col*512,row*512);
      c.fillStyle='#21151e';c.fillRect(0,0,512,512);
      c.strokeStyle='#e2af67';c.lineWidth=3;c.strokeRect(11,11,490,490);
      c.fillStyle='#ffe0a7';c.textAlign='center';c.font='600 24px Georgia';
      if(entry.tab==='photos'){
        const p=photos[entry.index];
        if(image){
          const k=Math.min(454/image.width,416/image.height);
          c.drawImage(image,256-image.width*k/2,233-image.height*k/2,image.width*k,image.height*k);
        }else c.fillText('JAY CHOU',256,256);
        c.fillText('LIVE   /   '+p.date.slice(0,4)+'    ·    '+p.author,256,478,452);
      }else{
        c.fillText('THE    JAY    COLLECTION',256,66,444);
        for(let j=0;j<2;j++){
          const i=entry.index+j,x=138+j*236;
          c.fillStyle='#cf995b';c.fillRect(x-112,149,224,224);
          c.save();c.translate(x-109,152);c.scale(218/640,218/640);drawSleeve(c,i);c.restore();
          c.fillStyle='#ffe0a7';c.fillText(catalogue.studio[i].year,x,420);
        }
        c.fillText('◆',256,473);
      }
      c.restore();
    }
    print();
    if(entry.tab==='photos')pending.push(async()=>{
      const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
      img.src=photoUrl(entry.index);
      try{await img.decode();print(img);map.needsUpdate=true}catch{/* Caption and link stay available. */}
    });
  }
  for(let i=0;i<12;i++)mount(i);
  const wall=new T.Mesh(mergeGeometries(frames),new T.MeshBasicMaterial({map}));
  wall.name='Jay Collection · Theatre balcony';
  scene.add(wall,new T.Mesh(mergeGeometries(trim),new T.MeshStandardMaterial({
    color:0xd69c54,emissive:0x623f19,roughness:.27,metalness:.61
  })));
  Promise.all(pending.map(load=>load()));
  return ray=>{
    const hit=ray.intersectObject(wall,false)[0];
    if(!hit)return;
    const {tab,index}=cards[Math.floor(hit.faceIndex/2)];
    return {tab,index:index+Number(tab==='studio'&&hit.uv.x*4%1>.5)};
  };
}
