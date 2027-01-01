import * as T from 'three';
import {collectionKit} from './collection-kit.js';
import {collectionFace} from './collection-face.js';
import {collectionHat} from './collection-hats.js';
import {collectionOutfit} from './collection-outfit.js';
import {gestures} from './bear-life.js';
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
  return heldProp(hand,spec,kit);
}

// Keep transient animation handles off userData, so no scene graph cycles
// or uniforms are copied when a mesh is cloned for a reflection.
const jointsByBear=new WeakMap();
export const socialRig=root=>jointsByBear.get(root);

export function dressCollection(joints,spec,{shell,probe,lipSurface,u}){
  const {head,body,arms,paws,legs,shoes,chin}=joints;
  const {fur,coat,accent}=spec;
  joints.root.userData.perform=gestures(joints,spec.seed,u);
  const kit=collectionKit(probe,shell);
  const {box,oval,tube}=kit;
  const skate=spec.traits.Accessories==='SKATEBOARD';
  chin.position.set(0,-.111,.348);
  collectionFace(joints,spec,kit);
  lipSurface(chin,u,true);
  collectionHat(head,spec,kit);
  const outfit=collectionOutfit(joints,spec,kit);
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
  for(const i of [-1,1])oval(loose,i*.054,-.044,.069,.047,.065,.036,fur,.43,0,14);
  const finger=new T.Group();
  finger.name='pointer';finger.position.set(0,-.044,.069);loose.add(finger);
  oval(finger,0,0,0,.047,.065,.036,fur,.43,0,14);
  grip.position.set(skate?.365:.335,skate?.334:.299,skate?-.16:.27);
  const prop=paw(grip,spec,kit);
  kit.finish();
  jointsByBear.set(joints.root,{...joints,grip,u,pointer:finger,type:spec.traits.Accessories,
    headphones:spec.traits.Necklace==='HEADPHONE',
    held:grip.children.find(n=>n.isGroup),chain:body.getObjectByName('chain'),
    bag:body.getObjectByName('casework')});
  // Bend only the sleeve and cuff. Keep the separate prop rigid.
  arms[1].remove(grip);
  elbow(arms[1],grip.position);
  arms[1].add(grip);
  // Keep the grip and fingertips together. A painter sweeps a broad arc,
  // bulky boards rock at the shoulder and balanced props stay level.
  const type=spec.traits.Accessories;
  const fine=['PAINTBRUSH','MICROPHONE','WHIP','NUNCHUCKS'].includes(type);
  const level=['BASKETBALL','HAMBURGER','GOLD INGOT','TEAPOT','BOOMBOX','WINE','ICE CREAM'].includes(type);
  const offset=(spec.seed%127)*.18;
  const arm=arms[1];
  grip.name='grip';
  return (t,pace,phase,speech,lift=0,age=0)=>{
    const time=t+offset,walk=sin(phase)*pace,beat=sin(time*6)*speech;
    const roll=sin(time*2.45),sweep=sin(time*1.77+.71);
    const flourish=lift?sin(age*10.6)*lift:0;
    const tilt=skate?.53:level?.48:1;
    arm.rotation.set(.078*walk+.05*beat+.056*roll+.23*lift,
      -.16*walk-.073*sweep-.24*lift,
      .075*roll+.09*beat+.095*walk+.13*lift+.091*flourish,'ZXY');
    grip.rotation.set(.10*cos(phase)*pace+.072*sweep-.16*lift,
      .125*roll-.058*walk+.37*flourish,
      tilt*((fine?.24:.13)*sweep-.09*beat-.12*walk+.39*flourish)-.55*arm.rotation.z);
    if(level){
      grip.rotation.x=-arm.rotation.x-body.rotation.x+.019*sweep;
      grip.rotation.z=-arm.rotation.z-body.rotation.z+.023*roll;
    }
    // Play to the weight and grip of each prop. Visitors and the player's
    // star control use the same motion, with the paw locked to the handle.
    if(lift){
      const nod=sin(age*14)*lift;
      switch(type){
        case 'MICROPHONE':
          arm.rotation.z+=.29*lift;arm.rotation.y-=.23*lift;
          grip.rotation.z+=.42*lift-.21*flourish;
          head.rotation.y+=.26*lift;head.rotation.x+=.10*nod;
          break;
        case 'PAINTBRUSH':
          arm.rotation.x+=.29*nod;arm.rotation.y+=.27*flourish;
          grip.rotation.z+=.28*flourish;
          break;
        case 'NUNCHUCKS':case 'WHIP':
          arm.rotation.z-=.22*lift;grip.rotation.x+=.42*flourish;
          break;
        case 'SKATEBOARD':
          arm.rotation.y+=.18*lift;grip.rotation.z-=.16*lift;
          break;
        case 'BOOMBOX':
          arm.rotation.z+=.33*lift+.08*nod;head.rotation.x+=.14*nod;
          break;
        case 'BASKETBALL':
          arm.rotation.z+=.16*nod;grip.rotation.z-=.16*nod;
          head.rotation.x-=.17*lift;
          break;
        case 'TEAPOT':case 'WINE':
          grip.rotation.z+=.28*lift;grip.rotation.y+=.57*lift;
          break;
        case 'ICE CREAM':case 'HAMBURGER':case 'PHANTACi BOTTLE':
          arm.rotation.x+=.26*lift;head.rotation.y+=.32*lift;
          grip.rotation.y-=.33*lift;
          break;
        case 'JOKER CARD':case 'PLAYING CARDS':case 'CASH':
          grip.rotation.y+=.69*flourish;
          break;
        case 'MONEY GUN':case 'GOLD INGOT':
          grip.rotation.z+=.21*nod;
          break;
      }
    }
    outfit?.(t,pace,phase,speech);
    prop?.(t,pace,phase,speech,lift,age);
  };
}
