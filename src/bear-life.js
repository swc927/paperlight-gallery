import {served,serviceSeconds} from './salon-service.js';
import {isSeated} from './lounge-life.js';
// Extra hand props are scratch-built, shared and made only when first seen.
// Each finished prop is a single draw and follows the free paw in body space.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math;
const ink=0x171424,gold=0xffc15d,cream=0xfff1d3,rose=0xe64a83;
const samples={};
const sat=x=>Math.min(1,Math.max(0,x));
const smooth=x=>(x=sat(x),x*x*(3-2*x));

// One shared, depth-tested glint at the flash window. A billboard stays
// legible from the side without adding a real light or brightening the room.
let flashMaterial;
function cameraFlash(camera){
  if(!flashMaterial){
    const n=64,data=new Uint8Array(n*n*4);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(2*i+1)/n-1,y=(2*j+1)/n-1,r=Math.hypot(x,y);
      const rays=Math.exp(-50*Math.min(Math.abs(x),Math.abs(y)))+
        .57*Math.exp(-46*Math.abs(Math.abs(x)-Math.abs(y)));
      const alpha=sat(1.5*Math.exp(-90*r*r)+.52*Math.exp(-6*r*r)+rays*sat(1-r));
      data.set([230,245,255,Math.round(alpha*255)],4*(j*n+i));
    }
    const map=new T.DataTexture(data,n,n);
    map.minFilter=map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    flashMaterial=new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    flashMaterial.userData.keep=map.userData.keep=true;
  }
  const light=new T.Sprite(flashMaterial);
  light.name='Gallery camera flash';
  light.position.set(.004,.118,.073);
  light.raycast=()=>{};
  camera.add(light);
  return light;
}

function prop(type){
  if(samples[type])return samples[type].clone();
  const pieces=[];
  function add(shape,color,x,y,z){
    const geo=(shape.index?shape.toNonIndexed():shape).translate(x,y,z);
    geo.deleteAttribute('uv');
    const n=geo.attributes.position.count,values=new Float32Array(3*n),rgb=new T.Color(color);
    for(let i=0;i<n;i++)rgb.toArray(values,3*i);
    geo.setAttribute('color',new T.BufferAttribute(values,3));
    pieces.push(geo);
  }
  if(type==='champagne'){
    // A turned foot, gold stem, crystal bead, gilt rim and etched stripes.
    add(new T.CylinderGeometry(.057,.071,.014,20),gold,0,-.119,0);
    add(new T.CylinderGeometry(.013,.015,.173,10),cream,0,-.036,0);
    add(new T.OctahedronGeometry(.029),gold,0,.038,0);
    add(new T.TorusGeometry(.068,.0045,5,22).rotateX(PI/2),gold,0,.268,0);
    for(const s of [-1,1]){
      add(new T.CylinderGeometry(.0026,.001,.105,5),cream,s*.039,.206,.057);
      add(new T.OctahedronGeometry(.009),cream,s*.039,.243,.057);
    }
  }else if(type==='macaron'){
    // A raspberry macaron with two crinkled shells and a vanilla filling.
    const pink=0xeb537d;
    add(new T.CylinderGeometry(.109,.109,.03,22),cream,0,0,0);
    add(new T.CylinderGeometry(.106,.106,.013,22),0x9f1535,0,-.014,0);
    for(const s of [-1,1]){
      add(new T.SphereGeometry(1,20,10).scale(.115,.047,.115),pink,0,s*.054,0);
      for(let i=0;i<20;i++){
        const a=PI*i/10;
        add(new T.OctahedronGeometry(.015+.002*sin(i*2)),0xff93ac,.1*sin(a),s*.031,.1*cos(a));
      }
    }
    for(let i=0;i<8;i++){
      const r=.023+.007*i;
      add(new T.OctahedronGeometry(.008),i%2?cream:gold,r*sin(i*4),.102-r*r*1.88,r*cos(i*4));
    }
  }else if(type==='tea'){
    // Celadon glaze, turned foot, gilt lip and a tiny blossom on the bowl.
    const jade=0x258579;
    const round=(c,y,a,b,h)=>add(new T.CylinderGeometry(b,a,h,24),c,0,y,0);
    round(gold,-.069,.068,.072,.016);
    round(jade,-.014,.070,.115,.104);
    round(cream,.051,.115,.122,.027);
    round(gold,.067,.123,.123,.008);
    round(0xa95816,.072,.109,.109,.004);
    for(let i=0;i<5;i++){
      const a=i*2*PI/5;
      add(new T.SphereGeometry(.018,9,6),0xffd0ba,.023*cos(a),-.007+.023*sin(a),.097+.008*sin(a));
    }
    add(new T.SphereGeometry(.012,8,6),gold,0,-.007,.114);
  }else if(type==='coffee'){
    const round=(c,y,a,b,h)=>add(new T.CylinderGeometry(b,a,h,24),c,0,y,0);
    round(cream,0,.078,.096,.204);
    round(0x267568,.007,.082,.095,.102);
    round(gold,-.043,.086,.086,.007);
    round(gold,.055,.096,.096,.007);
    round(ink,.11,.108,.107,.026);
    round(ink,.133,.095,.089,.028);
    round(0x684030,.146,.056,.052,.004);
    for(const s of [-1,1]){
      add(new T.SphereGeometry(.032,14,7),gold,0,.011,s*.083);
      add(new T.OctahedronGeometry(.022),cream,0,.011,s*.112);
    }
  }else{
    const box=(x,y,z,w,h,d,c)=>add(new RoundedBoxGeometry(w,h,d,1,.009),c,x,y,z);
    const tube=(z,r,w,c)=>add(new T.CylinderGeometry(r,r,w,22).rotateX(PI/2),c,.018,0,z);
    box(0,0,0,.334,.202,.125,ink);
    box(0,.078,0,.341,.049,.135,0xdec9ac);
    box(0,-.093,0,.329,.014,.141,gold);
    box(0,.121,0,.122,.056,.108,ink);
    box(.004,.118,.049,.08,.031,.028,0xaeebff);
    box(-.143,-.014,.058,.058,.157,.053,0x6a3346);
    box(.116,.114,.015,.052,.024,.062,rose);
    box(.133,.033,.068,.037,.024,.027,cream);
    box(.029,0,-.065,.221,.143,.013,0x93ceec);
    tube(.092,.087,.078,ink);tube(.122,.085,.012,gold);
    tube(.141,.072,.035,ink);tube(.155,.054,.015,0x5b84bb);
    tube(.161,.042,.011,0x181c49);
    add(new T.SphereGeometry(.011,9,5),0xd8f4ff,.001,.025,.169);
  }
  const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x91836d,shininess:44});
  const mesh=new T.Mesh(mergeGeometries(pieces),material);
  mesh.name=type==='tea'?'Tea bowl':type==='coffee'?'Coffee cup':'Gallery camera';
  if(type==='macaron')mesh.name='Raspberry macaron';
  if(type==='champagne'){
    mesh.name='Champagne flute';
    const bowl=(points,options)=>{
      const geo=new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),18);
      const child=new T.Mesh(geo,new T.MeshPhongMaterial({shininess:105,specular:0xfff4db,...options}));
      mesh.add(child);return child;
    };
    const wine=bowl([[.001,0],[.038,.037],[.059,.078],[.062,.142],[0,.142]],{color:0xffab22});
    wine.position.y=.055;
    bowl([[0,.046],[.043,.088],[.066,.13],[.069,.256],[.068,.269]],
      {color:0xe2f5ff,transparent:true,opacity:.31,depthWrite:false,side:T.DoubleSide});
    const bubbles=Array.from({length:8},(_,i)=>new T.OctahedronGeometry(.004+i%3*.001)
      .translate(.049*sin(i*2),i*.012,.035*cos(i*2)));
    mesh.add(new T.Mesh(mergeGeometries(bubbles),new T.MeshBasicMaterial({color:0xfff5cc})));
  }
  mesh.traverse(m=>{m.material.userData.keep=m.geometry.userData.keep=true});
  samples[type]=mesh;
  return mesh.clone();
}

const down=new T.Vector3(0,-.39,.018).normalize();
const items=['camera','glasses','coffee','wave','hat','lapel'];
export function gestures({root,body,head,arms,paws,legs,shoes},seed,face){
  const angle=new T.Quaternion(),aim=new T.Vector3();
  const arm=arms[0],hand=paws[0],extras={};
  let kind='',amount=0,liftedAt=0;
  let light,motion,pending=false,fireAt=-Infinity;
  // Photo studio can request another exposure while holding a pose.
  root.userData.shutter=()=>{if(root.userData.pose==='camera')pending=true};
  // Match the held object's base to the hand at the tip of the moving sleeve.
  function held(item,dx,dy,dz){
    if(!extras[item]){
      extras[item]=prop(item);body.add(extras[item]);
    }
    const obj=extras[item];
    obj.visible=true;
    obj.scale.setScalar(smooth(amount*2.5));
    obj.position.copy(hand.position).applyQuaternion(arm.quaternion).add(arm.position);
    obj.position.x+=dx;
    obj.position.y+=dy;
    obj.position.z+=dz;
    return obj;
  }
  return (t,dt,acting,close,speaking,pace,at,watchStart,turn,manual)=>{
    if(light)light.visible=false;
    arm.position.z=0;
    if(extras.champagne)extras.champagne.visible=false;
    if(extras.macaron)extras.macaron.visible=false;
    if(root.userData.pose!=='camera')pending=false;
    if(root.userData.swimming&&(!root.userData.pose||root.userData.swim.pace>.2)){
      if(extras.camera)extras.camera.visible=false;
      if(extras.coffee)extras.coffee.visible=false;
      if(extras.tea)extras.tea.visible=false;
      kind='';amount=0;
      return 1;
    }
    const specified=root.userData.pose;
    const concert=root.parent?.userData?.concert;
    const seated=isSeated(specified);
    let next='',weight=0;
    if(specified){
      next=specified==='sitCoffee'?'coffee':specified==='sitTea'?'tea':specified;
      weight=1;
      if(served(specified)){
        const age=root.userData.serveAge;
        weight=smooth(age/.49)*smooth((serviceSeconds-age)/.43);
      }
    }else if(root.parent&&!close&&!speaking&&pace<.12&&!manual){
      if(at&&concert?.cheer>.001){
        next='cheer';weight=concert.cheer;
      }else if(at){
        // Let many visitors simply point and look. The others take turns
        // photographing the work, adjusting their frames or taking a sip.
        const slot=Math.abs(turn+seed)%9;
        const age=t-watchStart;
        if(slot<items.length&&age>=0&&age<2.76){
          next=items[slot];
          weight=smooth(age/.56)*smooth((2.76-age)/.57);
        }
      }else if(!acting.phase){
        const age=(t+seed*.043)%21-11;
        if(age>0&&age<2.54){next='glasses';weight=smooth(age/.56)*smooth((2.54-age)/.54)}
      }
    }
    if(manual&&!specified){next='';weight=0}
    if(next!==kind&&amount>0)amount=Math.max(0,amount-6*dt);
    else {
      if(next!==kind){
        liftedAt=t;
        if(next==='camera')fireAt=t+.72;
      }
      kind=next;
      amount=specified&&kind!=='tea'&&kind!=='coffee'?weight:amount+Math.max(-6*dt,Math.min(6*dt,weight-amount));
    }
    if(extras.camera)extras.camera.visible=false;
    if(extras.coffee)extras.coffee.visible=false;
    if(extras.tea)extras.tea.visible=false;
    if(seated){
      for(let i=0;i<2;i++){
        const leg=legs[i],foot=shoes[i],s=i?1:-1;
        leg.position.set(s*.134,.416,.132);
        leg.scale.y=.87;leg.rotation.x=-1.31;
        foot.position.set(s*.137,.297,.353);
        foot.rotation.x=-.34+.07*sin(2.98*t+s);
      }
      body.rotation.x+=.063;head.rotation.x-=.05;
    }
    if(amount<=0||!kind||kind==='sit')return amount;
    const wave=sin(8.4*t+seed*.02),phase=(t-liftedAt)%4.9;
    const sip=smooth((phase-.22)/.71)*smooth((2.18-phase)/.73);
    const tasting=served(kind),age=root.userData.serveAge??0;
    const taste=tasting?smooth((age-.62)/.71)*smooth((2.59-age)/.71):0;
    const second=kind==='macaron'?smooth((age-2.49)/.52)*smooth((3.77-age)/.48):0;
    switch(kind){
      case 'champagne':
      case 'macaron':{
        const sip=kind==='champagne',raise=taste+second;
        const chew=smooth((age-1.4)/.22)*smooth((3.94-age)/.26)*(.5+.5*cos(14*age));
        arm.position.z=.049*raise;
        aim.set(-.066+.18*raise,-.135+(sip?.166:.254)*raise,.366);
        head.rotation.y+=(-.27-head.rotation.y)*amount;
        head.rotation.x+=amount*(.16-(sip?.198:.105)*raise+(sip?0:.044*chew));
        head.rotation.z+=.052*amount*sin(age*2.1);
        face.jaw.value=amount*(sip?.31*raise:.36*raise+.29*chew);
        face.rounding.value=sip?.91:.24;
        face.smile.value=.41+.45*amount;
        break;
      }
      case 'camera':
        aim.set(.079,.207,.411);
        head.rotation.x+=.114*amount;
        head.rotation.y-=.178*amount;
        break;
      case 'coffee':case 'tea':
        // Rest the cup below the chin between sips. Lift, tilt, then lower.
        aim.set(-.065+.18*sip,-.136+(kind==='tea'?.325:.27)*sip,.394);
        head.rotation.y-=.172*amount;
        head.rotation.x+=.128*amount*sip;
        break;
      case 'glasses':
        aim.set(-.182,.309+.028*wave,.243);
        head.rotation.z+=.071*amount;
        head.rotation.y-=.056*amount;
        break;
      case 'hat':
        aim.set(-.138,.47+.013*wave,.167);
        head.rotation.x+=.13*amount;
        head.rotation.z+=.09*amount;
        break;
      case 'lapel':
        aim.set(.14,-.228+.05*wave,.236);
        head.rotation.x+=.27*amount;
        body.rotation.y-=.12*amount;
        break;
      case 'highfive':
        aim.set(.126,.204,.443);
        body.rotation.y+=.52*amount;
        head.rotation.y-=.51*amount;
        break;
      case 'wave':
        aim.set(-.301+.065*wave,.289,.165);
        head.rotation.z+=amount*.123;
        break;
      case 'cheer': {
        const beat=sin((concert?.time??t)*10);
        aim.set(-.165+.053*beat,.352,.093);
        body.position.y+=amount*.066*(.5+.5*beat);
        head.rotation.x+=amount*(-.12+.063*beat);
        head.rotation.z+=amount*.081*beat;
        if(!specified){
          const delta=Math.atan2(-root.position.x,-10.54-root.position.z)-root.rotation.y;
          const turnToStage=T.MathUtils.clamp(Math.atan2(sin(delta),cos(delta)),-.86,.86);
          body.rotation.y+=amount*turnToStage*.6;
          head.rotation.y+=amount*turnToStage*.4;
        }
        break;
      }
      default:return;
    }
    arm.quaternion.slerp(angle.setFromUnitVectors(down,aim.normalize()),amount);
    hand.rotation.x*=1-amount;hand.rotation.y*=1-amount;
    if(kind==='camera'){
      const camera=held('camera',.045,.087,.167);
      camera.rotation.set(-.24,0,.021*wave);
      if(at){
        // Frame the actual hanging, even in a smaller or rotated salon.
        camera.lookAt(at.x,at.y,at.z);
      }
      if(pending){
        if(fireAt>t||t-fireAt>.85)fireAt=t;
        pending=false;
      }
      const age=t-fireAt;
      if(next==='camera'&&age>=0&&age<.28&&amount>.8){
        motion??=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
        if(!motion?.matches){
          light??=cameraFlash(camera);
          light.visible=true;
          light.scale.setScalar(1.04*(1-smooth((age-.068)/.212)));
        }
      }
    }else if(kind==='champagne'){
      const flute=held(kind,.083,.012,.123+.016*taste);
      flute.rotation.set(-.35*taste-body.rotation.x,0,-.026*wave);
      const [wine,,bubbles]=flute.children;
      const level=1-.38*smooth((age-1.38)/.67);
      wine.scale.y=level;
      bubbles.position.y=.074+level*(age*.061%.04);bubbles.scale.y=level;
      bubbles.rotation.y=age*2;
    }else if(kind==='macaron'){
      const cake=held(kind,.083,.094,.12-.013*second);
      cake.rotation.set(.31-.15*(taste+second),.09*wave,-.046*wave);
      // Each bite shrinks the cake while it is against the muzzle.
      cake.scale.multiplyScalar((1-.34*smooth((age-1.48)/.24))*(1-smooth((age-3.04)/.24)));
    }else if(kind==='coffee'||kind==='tea'){
      const cup=held(kind,.112,.046,.126);
      cup.rotation.set(-.59*sip-body.rotation.x,0,-.03*wave);
    }
    return amount;
  };
}
