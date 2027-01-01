// The cabinet fits in the existing half-metre wall recess, outside the walking lanes.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {salons} from './arcade-plan.js';
import {printImage} from './collection-view.js';

const face=salons[0].walls[6];
export const boothSpot={x:face.x+.36,z:face.z};
export function boothDoor(scene){
  const root=new T.Group(),parts=[];
  root.name='Sakura Court · Photo booth';
  root.rotation.y=Math.PI/2;root.position.set(face.x+.025,0,face.z);
  const piece=(g,x,y,z,col)=>{
    const rgb=new T.Color(col),tint=[];
    for(let i=0;i<g.attributes.position.count;i++)tint.push(rgb.r,rgb.g,rgb.b);
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    parts.push(g.translate(x,y,z));
  };
  const box=(x,y,z,w,h,d,c)=>piece(new T.BoxGeometry(w,h,d),x,y,z,c);
  const gold=0xffc378,jam=0x662038;
  box(0,1.9,.08,4.1,3.8,.16,0x381d2c);
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const r=.107;
      piece(new T.CylinderGeometry(r,r,3.52,10),s*(.42+i*.154),1.8,.162,i%2?0xb84355:0x902844);
    }
    box(s*1.98,1.95,.213,.094,3.88,.165,gold);
    box(s*1.12,1.04,.27,1.51,.078,.037,gold);
    box(s*.4,1.85,.272,.032,3.58,.029,gold);
  }
  box(0,.113,.16,4.14,.221,.315,gold);
  box(0,3.56,.218,4.08,.64,.181,jam);
  for(const y of [3.26,3.87])box(0,y,.27,4.22,.057,.17,gold);
  box(0,1.69,.257,1.15,2.21,.109,0x441d35);
  for(const s of [-1,1])box(s*.558,1.69,.32,.041,2.2,.032,gold);
  for(const [r,z,c] of [[.402,.322,gold],[.356,.354,0x33152c],[.294,.388,gold],[.253,.41,0x15213a],[.17,.428,0x365371]])
    piece(new T.CylinderGeometry(r,r,.044,32).rotateX(Math.PI/2),0,2.2,z,c);
  piece(new T.SphereGeometry(.055,10,7),-.072,2.28,.438,0xffefd0);
  box(0,1.015,.314,.75,.1,.02,gold);
  box(0,1.015,.329,.683,.056,.016,0x18151d);
  const metal=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.19}));
  root.add(metal);
  for(const g of parts)g.dispose();
  const surface=(width,height,x,y,z,angle,paint)=>{
    const c=document.createElement('canvas');c.width=Math.round(width*300);c.height=Math.round(height*300);
    const g=c.getContext('2d'),map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;
    paint(g,c.width,c.height,map);
    const panel=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}));
    panel.rotation.z=angle;panel.position.set(x,y,z);root.add(panel);
  };
  surface(3.93,.52,0,3.56,.32,0,(g,w,h)=>{
    g.fillStyle='#411829';g.fillRect(0,0,w,h);
    g.font='122px Display';g.textAlign='center';g.fillStyle='#ffedc1';
    g.fillText('Photo Booth',w/2,h*.77,w*.74);
    for(const s of [-1,1])for(let i=-1;i<2;i++){
      g.beginPath();g.arc(w*(.5+.432*s),h*(.5+.293*i),11,0,Math.PI*2);g.fill();
    }
  });
  surface(.94,.428,0,1.458,.323,0,(g,w,h)=>{
    g.fillStyle='#fff3d4';g.fillRect(0,0,w,h);g.textAlign='center';
    g.font='900 47px Nunito';g.fillStyle='#762644';g.fillText('TAP HERE',w/2,55,w*.9);
    g.font='bold 39px sans-serif';g.fillText('点击拍照',w/2,106);
  });
  for(const s of [-1,1])surface(.736,2.09,s*1.24,2.02,.341,s*.121,(g,w,h,map)=>{
    g.fillStyle='#fff4d7';g.fillRect(0,0,w,h);
    for(let i=0;i<3;i++){
      const im=new Image();
      im.onload=()=>{g.drawImage(im,16,15+i*201,w-32,w-32);map.needsUpdate=true};
      im.src=printImage(i+(s>0?3:0));
    }
  });
  scene.add(root);
  return {root,pick:ray=>root.visible&&ray.intersectObject(metal,false)[0]};
}
