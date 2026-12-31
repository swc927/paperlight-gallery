// Shared silhouettes, one instanced draw per active shape across the room.
// Positions are in world space. The player and all guests use the same pool.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math;
const ivory=0xfff6dd,gold=0xffb329,rose=0xff246f,blue=0x144565;
function model(type){
  const parts=[];
  function add(g,c=0xffffff,x=0,y=0,z=0){
    const part=(g.index?g.toNonIndexed():g).translate(x,y,z);
    part.deleteAttribute('uv');
    const n=part.attributes.position.count,rgb=new T.Color(c),colors=new Float32Array(n*3);
    for(let i=0;i<n;i++)rgb.toArray(colors,i*3);
    part.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(part);
  }
  const bar=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
  const band=(r,d,y,c)=>add(new T.TorusGeometry(r,d,5,24).rotateX(PI/2),c,0,y);
  function badge(r,inner,count,h,c,x=0,y=0,z=0){
    const shape=new T.Shape();
    for(let i=0;i<2*count;i++){
      const a=i*PI/count,d=i%2?inner:r;
      shape[i?'lineTo':'moveTo'](d*sin(a),d*cos(a));
    }
    add(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).translate(0,0,-h/2),c,x,y,z);
  }
  function heart(s,c,x=0,y=0,z=0){
    const p=new T.Shape();
    p.moveTo(0,.46);p.bezierCurveTo(-.67,1.44,-1.8,.46,0,-.93);
    p.bezierCurveTo(1.8,.46,.67,1.44,0,.46);
    add(new T.ExtrudeGeometry(p,{depth:.2,curveSegments:9,bevelEnabled:false})
      .translate(0,0,-.1).scale(s,s,s),c,x,y,z);
  }
  switch(type){
    case 'star':badge(1,.53,5,.3,gold);badge(.78,.4,5,.33,0xffed7a);break;
    case 'heart':heart(1,rose);heart(.76,0xff7390,0,.036,.038);break;
    case 'glint':badge(1,.18,4,.07);break;
    case 'drop':add(new T.SphereGeometry(1,10,6));break;
    case 'ring':band(1,.015,0);break;
    case 'gem':add(new T.OctahedronGeometry(1).scale(.8,1,.8),0x3cd4ff);band(.82,.036,0,ivory);break;
    case 'coin':
      add(new T.CylinderGeometry(.85,.85,.21,24).rotateX(PI/2),gold);
      add(new T.TorusGeometry(.71,.1,7,22),0xffee8a,0,0,.061);
      badge(.56,.32,5,.3,ivory);break;
    case 'cup':
      add(new T.LatheGeometry([[0,-.56],[.57,-.56],[.98,.56],[.90,.56],[.50,-.49],[0,-.49]]
        .map(([r,y])=>new T.Vector2(r,y)),24),ivory);
      band(.98,.057,.565,gold);band(.58,.073,-.55,gold);band(.81,.072,.084,blue);
      add(new T.TorusGeometry(.372,.077,5,16),gold,.97,0);
      break;
    case 'note':
      for(const [x,y] of [[-.61,-.56],[.32,-.24]]){
        add(new T.SphereGeometry(.34,10,6).scale(1,.72,.53).rotateZ(.43),undefined,x,y);
        bar(x+.254,y+.643,0,.154,1.37,.14);
      }
      add(new T.BoxGeometry(1.11,.32,.141).rotateZ(.319),undefined,.112,.782);break;
    case 'card':
      bar(0,0,0,1.37,1.91,.071,ivory);
      bar(0,0,-.043,1.23,1.75,.019,blue);
      badge(.49,.24,5,.022,gold,0,0,-.06);
      heart(.51,rose,0,0,.063);
      for(const s of [-1,1])heart(.128,rose,s*.433,s*.68,.05);
      break;
    case 'bill':
      bar(0,0,0,1.8,.88,.03,ivory);bar(0,0,0,1.67,.73,.046,0x6bb591);
      badge(.31,.17,5,.058,ivory);
      for(const s of [-1,1])bar(s*.64,0,0,.16,.53,.054,0x236c6c);
      break;
    case 'stream':add(new T.CylinderGeometry(1,1,1,6,1,true));break;
  }
  const geometry=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  return geometry;
}

export function propInstances(scene){
  const pool=new Map(),dummy=new T.Object3D(),tint=new T.Color();
  function add(type,p,c,size,w=1,h=1,d=1,x=0,y=0,z=0){
    if(size<=.0001)return;
    let m=pool.get(type);
    if(!m){
      const bright=['note','glint','ring','stream'].includes(type);
      const material=bright?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
        new T.MeshPhongMaterial({vertexColors:true,emissive:0x100d13,specular:0x827867,shininess:40});
      m=new T.InstancedMesh(model(type),material,384);
      m.name='Social · '+type;m.count=0;m.frustumCulled=false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      pool.set(type,m);scene.add(m);
    }
    if(m.count>=m.instanceMatrix.count)return;
    dummy.position.copy(p);
    dummy.scale.set(w*size,h*size,d*size);
    if(x.isQuaternion)dummy.quaternion.copy(x);
    else dummy.rotation.set(x,y,z,'YXZ');
    dummy.updateMatrix();
    m.setMatrixAt(m.count,dummy.matrix);
    m.setColorAt(m.count++,tint.set(c));
  }
  function reset(){
    for(const m of pool.values()){m.visible=false;m.count=0}
  }
  function finish(){
    for(const m of pool.values())if(m.count){
      m.visible=true;
      for(const attribute of [m.instanceMatrix,m.instanceColor]){
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0,m.count*attribute.itemSize);
        attribute.needsUpdate=true;
      }
    }
  }
  function clear(){
    for(const m of pool.values()){
      m.removeFromParent();m.dispose();m.material.dispose();m.geometry.dispose();
    }
    pool.clear();
  }
  return {add,reset,finish,clear};
}
