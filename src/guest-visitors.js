import {DataTexture,LinearFilter,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';
import {makeBear} from './bear-rig.js';

const {PI,sin,cos,atan2,hypot}=Math;
const clamp=t=>Math.min(1,Math.max(0,t));

// Leave space for the ropes and the settees. The inner visitors can study
// either end of the salon. The outer pair walk from diagonal to side frames.
const routes=[
  {side:-1,inner:true,offset:.39,period:23.2,pick:28},
  {side:1,inner:true,offset:.03,period:26.8,pick:15},
  {side:1,inner:false,offset:.74,period:16.7,pick:39},
  {side:-1,inner:false,offset:.13,period:19.8,pick:16}
];
const compact=/MICROPHONE|CARD|CASH|GOLD INGOT|ICE CREAM|TEAPOT|HAMBURGER|BASKETBALL/;
const frames=routes.map(({inner,side})=>inner?
  [{x:0,y:2.45,z:-6.1},{x:0,y:2.45,z:6.1}]:
  [{x:side*4.31,y:2.45,z:-4.31},{x:side*6.1,y:2.45,z:0}]);

export function salonReaders(bears,exclude=[]){
  const used=new Set(exclude.map(i=>bears[i]?.number));
  const result=[];
  for(const {pick} of routes){
    const choices=bears.filter(b=>b?.traits&&!used.has(b.number));
    if(!choices.length)break;
    const spec=choices.find(b=>b.seed===1+pick*67)??choices.find(b=>compact.test(b.traits.Accessories))??choices[0];
    result.push(spec);used.add(spec.number);
  }
  return result;
}

export function salonPose(i,elapsed){
  const {side,inner,offset,period}=routes[i];
  const phase=(offset+elapsed/period)%1,back=phase>=.5;
  const t=(phase%0.5)*2,progress=clamp((t-.38)/.53);
  // Ease in and out at the end of each stride. The long central aisle
  // curves slightly, so the two directions have different silhouettes.
  const ease=progress*progress*(3-2*progress),u=back?1-ease:ease;
  const x=side*(inner?1.69-.60*u-.15*sin(PI*u):3.43+.19*u+.10*sin(PI*u));
  const z=inner?-3.8+4.04*u:-2.90+2.63*u;
  const travel=atan2(side*(inner?-.60-.15*PI*cos(PI*u):.19+.10*PI*cos(PI*u)),inner?4.04:2.63)+(back?PI:0);
  const target=frames[i][(progress<.5)===back?1:0];
  const looking=atan2(target.x-x,target.z-z);
  const stride=clamp(Math.min((t-.27)/.14,(1-t)/.11));
  const weight=stride*stride*(3-2*stride);
  const yaw=looking+atan2(sin(travel-looking),cos(travel-looking))*weight;
  return {x,z,yaw,attention:1-weight,target};
}

function shadeMap(){
  const pixels=new Uint8Array(64*64*4);
  for(let i=0;i<64*64;i++){
    const r=hypot(i%64-31.5,Math.floor(i/64)-31.5)/31.5;
    pixels[i*4+3]=Math.round(clamp(1-r*r)**3*165);
  }
  const texture=new DataTexture(pixels,64,64);
  texture.magFilter=texture.minFilter=LinearFilter;texture.needsUpdate=true;
  return texture;
}

export function createGuestVisitors({scene,camera,bears=[],exclude=[]}){
  const map=shadeMap(),ground=new PlaneGeometry(1.33,.96);
  const shade=new MeshBasicMaterial({map,transparent:true,depthWrite:false});
  const people=salonReaders(bears,exclude).map((spec,i)=>{
    // The portrait studio's render targets live in a different WebGL context.
    const actor=makeBear(spec);
    actor.root.userData.spectator=true;
    actor.root.scale.setScalar(.86);
    const shadow=new Mesh(ground,shade);
    shadow.rotation.x=-PI/2;
    const pose=salonPose(i,0);
    actor.root.position.set(pose.x,0,pose.z);
    scene.add(actor.root,shadow);
    return {actor,shadow};
  });
  let elapsed=0;
  function step(time,dt,index){
    elapsed+=dt;
    for(const [i,{actor,shadow}] of people.entries()){
      const {x,z,yaw,attention,target}=salonPose(i,elapsed);
      const dx=x-camera.position.x,dz=z-camera.position.z;
      const p=actor.root.position;
      const speed=dt>0?hypot(x-p.x,z-p.z)/dt:0;
      p.set(x,0,z);
      actor.root.rotation.y=yaw;
      shadow.position.set(x,.009,z);
      // Keep the visitor out of a close-up and clear of the camera near plane.
      const a=camera.rotation.y,forward=-dx*sin(a)-dz*cos(a),across=dx*cos(a)-dz*sin(a);
      const visible=hypot(dx,dz)>1.07&&!(index>=0&&forward>0&&Math.abs(across)<1.77);
      actor.root.visible=shadow.visible=visible;
      actor.update(elapsed,speed/.86,false,false,false,{
        target,phase:attention===1&&speed<.001?'view':'walk',
        tilt:attention*(.53+.12*sin(elapsed*1.5+i)),
        lookX:attention*.16*cos(elapsed*.91+i),lookY:.54*attention
      });
    }
  }
  function dispose(){
    for(const {actor,shadow} of people){actor.dispose();shadow.removeFromParent()}
    people.length=0;ground.dispose();shade.dispose();map.dispose();
  }
  return {step,dispose};
}
