import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {planWall} from './print-plan.js';

function surface(w,h){
  const sheet=document.createElement('canvas');
  sheet.width=w;sheet.height=h;
  return sheet.getContext('2d');
}
function picture(mesh,canvas){
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.Mesh(mesh,new T.MeshBasicMaterial({map}));
}

// The two triangles of each picture retain their item index after batching.
export async function makeWall(scene,{items,label,series}){
  const {slots,rows,cols,step}=planWall(items.length);
  const cell=192,atlas=surface(cell*cols,cell*rows);
  const width=step*cols,height=step*rows,cy=4.02,gold=0xffca75;
  const bars=new Map(),planes=[];
  function box(x,y,z,w,h,d,color){
    if(!bars.has(color))bars.set(color,[]);
    bars.get(color).push(new T.BoxGeometry(w,h,d).translate(x,y,z));
  }
  function rim(x,y,z,w,h,t,color){
    for(const sign of [-1,1]){
      box(x,y+sign*h/2,z,w+t,t,t,color);
      box(x+sign*w/2,y,z,t,h,t,color);
    }
  }
  box(0,cy,9.94,width+.54,height+.54,.13,0x161427);
  for(const [gap,depth,t,c] of [[.45,9.866,.061,gold],[.32,9.848,.02,0xc17b46],[.16,9.838,.025,gold]])
    rim(0,cy,depth,width+gap,height+gap,t,c);
  const title=surface(2048,320);
  title.fillStyle='#131429';title.fillRect(0,0,2048,320);
  title.textAlign='center';title.fillStyle='#ffcf84';
  title.font='900 43px Nunito';title.letterSpacing='8px';
  title.fillText(label.toUpperCase()+'   /   '+items.length+' PRINTS',1024,83,1700);
  title.fillStyle='#fff0cc';title.font='155px Display, serif';title.letterSpacing='1px';
  title.fillText(series,1024,246,1620);
  for(const sign of [-1,1]){
    title.fillStyle='#edac60';title.fillRect(1024+sign*774-166,192,332,3);
    title.save();title.translate(1024+sign*774,192);title.rotate(Math.PI/4);title.fillRect(-18,-18,36,36);title.restore();
  }
  const banner=picture(new T.PlaneGeometry(7.7,1.2),title.canvas);
  banner.rotation.y=Math.PI;banner.position.set(0,cy+height/2+1.12,9.87);scene.add(banner);
  rim(0,banner.position.y,9.836,7.72,1.22,.033,gold);
  rim(0,banner.position.y,9.842,7.9,1.4,.015,gold);
  atlas.fillStyle='#14152a';atlas.fillRect(0,0,atlas.canvas.width,atlas.canvas.height);
  for(const {row,col,x,y} of slots){
    const w=step*.908;
    const plane=new T.PlaneGeometry(w,w).rotateY(Math.PI).translate(x,y,9.78);
    const uv=plane.attributes.uv;
    for(let v=0;v<4;v++){
      uv.setXY(v,(col+.012+uv.getX(v)*.976)/cols,1-(row+.988-uv.getY(v)*.976)/rows);
    }
    planes.push(plane);
    box(x,y,9.84,w+.05,w+.05,.084,0x441f32);
    rim(x,y,9.788,w+.031,w+.031,.018,0xe2a85c);
  }
  for(const [color,parts] of bars)
    scene.add(new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({color,roughness:.32,metalness:.2})));

  // Decode in small batches and retain one texture for the rear wall.
  async function place(i){
    const {row,col}=slots[i],img=new Image();
    img.src=items[i].image;await img.decode();
    const s=cell/Math.max(img.naturalWidth,img.naturalHeight);
    const w=s*img.naturalWidth,h=s*img.naturalHeight;
    atlas.drawImage(img,col*cell+(cell-w)/2,row*cell+(cell-h)/2,w,h);
    img.removeAttribute('src');
  }
  for(let i=0;i<items.length;i+=6){
    await Promise.all(items.slice(i,i+6).map((_,k)=>place(i+k)));
  }
  const wall=picture(mergeGeometries(planes),atlas.canvas);
  wall.name='Complete print wall';scene.add(wall);
  return wall;
}
