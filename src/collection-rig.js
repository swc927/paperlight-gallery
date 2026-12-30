import * as T from 'three';
import {collectionKit} from './collection-kit.js';
import {collectionFace} from './collection-face.js';
import {collectionHat} from './collection-hats.js';
import {collectionOutfit} from './collection-outfit.js';
import {heldProp} from './collection-props.js';

const {sin,cos,PI}=Math;
const ink=0x191620,white=0xfff8ee;
const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);

// The raised sleeve follows a curved elbow, leaving the fingers and the
// object in one rigid grip. The cuff, seams and printed fabric share a bend.
function elbow(arm,tip){
  const r=Math.hypot(tip.x,tip.z),dx=tip.x/r,dz=tip.z/r;
  arm.traverse(m=>{
    if(!m.isMesh)return;
    const {position:p,normal:n}=m.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const s=-p.getY(i)/.39,t=Math.max(0,s),u=1-t;
      const a=Math.atan2(2*t*tip.y-.138*u,2*r*u);
      const sn=sin(a),cs=cos(a);
      const v=r*(1-u*u)+Math.min(0,s)*.39;
      const unbend=(x,y,z,shift)=>{
        const h=-x*sn-y*cs+shift*v;
        return [dx*h-dz*z,x*cs-y*sn+shift*(t*t*tip.y-.138*u*t),h*dz+dx*z];
      };
      p.setXYZ(i,...unbend(p.getX(i),0,p.getZ(i),1));
      n.setXYZ(i,...unbend(n.getX(i),n.getY(i),n.getZ(i),0));
    }
    m.geometry.computeBoundingSphere();
  });
}

function paw(hand,spec,kit){
  const type=spec.traits.Accessories,fur=spec.fur;
  const balance=['HAMBURGER','GOLD INGOT','BASKETBALL','TEAPOT','BOOMBOX'].includes(type);
  const {oval,tube}=kit;
  oval(hand,0,-.018,-.014,.126,.122,.101,fur,.38,0,24,2.35);
  if(balance||type==='NUNCHUCKS'){
    const end=balance?[.038,.216,.024]:[.107,.188,.003];
    tube(hand,[[-.03,.033,0],[-.046,.10,0],[-.012,.17,.013],end],.038,fur,.45);
    oval(hand,...end,.039,.039,.039,fur,.41,0,14);
  }
  if(!balance&&type!=='SKATEBOARD'){
    oval(hand,.052,.070,.018,.072,.062,.061,fur,.45,.48,18);
  }
  for(let i=0;i<2;i++){
    oval(hand,.081-i*.018,.018-i*.068,.066,.067,.054,.060,fur,.45,.46,18);
  }
  oval(hand,-.045,.008,.116,.099,.056,.046,fur,.48,-.34,22);
  heldProp(hand,spec,kit);
}

export function dressCollection(joints,spec,{shell,probe,lipSurface,u}){
  const {head,body,arms,paws,legs,shoes,chin}=joints;
  const {fur,coat,accent}=spec;
  const kit=collectionKit(probe,shell);
  const {box,oval,tube}=kit;
  const skate=spec.traits.Accessories==='SKATEBOARD';
  chin.position.set(0,-.111,.348);
  collectionFace(joints,spec,kit);
  lipSurface(chin,u,true);
  collectionHat(head,spec,kit);
  collectionOutfit(joints,spec,kit);
  oval(body,0,.186,0,.17,.104,.167,fur,.48);
  const denim=mix(coat,0x1e1b29,.79);
  oval(body,0,-.266,0,.257,.101,.185,denim,.04,0,20,2.6);
  for(let i=0;i<2;i++){
    const s=i?1:-1,shoe=shoes[i],leg=legs[i];
    oval(leg,0,0,0,.121,.184,.126,denim,.09,0,20,3.8);
    box(leg,s*.115,.008,-.012,.026,.132,.17,denim,.012,.1);
    box(leg,s*.126,.045,-.014,.016,.036,.157,coat,.007,.14);
    box(leg,s*.135,.045,.019,.01,.023,.058,accent,.005,.15);
    box(shoe,0,-.089,.035,.25,.05,.38,ink,.022,.24);
    box(shoe,0,-.054,.035,.255,.060,.38,white,.026,.26);
    box(shoe,0,-.015,.014,.242,.109,.318,coat,.044,.33);
    box(shoe,0,.044,-.026,.24,.16,.226,coat,.041,.28);
    box(shoe,0,.084,-.026,.24,.047,.23,accent,.022,.25);
    box(shoe,0,.071,-.145,.046,.104,.023,accent,.01,.38);
    box(shoe,0,.027,.071,.144,.075,.188,denim,.022,.24,0,.52);
    box(shoe,0,.002,.154,.241,.086,.126,white,.04,.33);
    for(let j=0;j<3;j++){
      const y=.057+j*.015,z=.133-j*.025;
      tube(shoe,[[-.077,y-.012,z],[0,y+.012,z],[.077,y-.012,z]],.007,white,.2,6);
    }
    for(let j=-1;j<=1;j++)box(shoe,s*.117,-.011,.032+j*.036,.013,.058,.017,accent,.004,.36,0,-.46);
  }
  const loose=paws[0],grip=paws[1];
  oval(loose,0,0,0,.118,.125,.105,fur,.45,0,24,2.4);
  oval(loose,.077,.01,.071,.064,.076,.060,fur,.46,-.42,18);
  for(let i=-1;i<=1;i++)oval(loose,i*.054,-.044,.069,.047,.065,.036,fur,.43,0,14);
  grip.position.set(skate?.365:.335,skate?.334:.299,skate?-.16:.27);
  paw(grip,spec,kit);
  kit.finish();
  // Bend only the sleeve and cuff. Keep the separate prop rigid.
  arms[1].remove(grip);
  elbow(arms[1],grip.position);
  arms[1].add(grip);
  // Carry the object above the elbow, following the stride and speech.
  return (t,pace,phase,speech)=>{
    const swing=sin(phase)*pace,gesture=sin(t*6)*speech;
    arms[1].rotation.set(-.032*swing+.046*gesture,.09*swing,
      .025*sin(t*2.1)+.08*gesture+.051*swing,'ZXY');
    grip.rotation.set(.055*cos(phase)*pace,.042*sin(t*2),-.05*gesture-.036*swing);
  };
}
