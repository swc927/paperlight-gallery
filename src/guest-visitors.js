import {steer} from './crowd.js';
import {walkYaw} from './walk-direction.js';
import {DataTexture,LinearFilter,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';
import {makeBear} from './bear-rig.js';
import {handheld,durations} from './social-actions.js';
import {createSocialFX} from './social-fx.js';
import {wealthTrait} from './wealth.js';
import {visitorMode} from './visitor-invites.js';

const {PI,sin,cos,atan2,hypot}=Math;
const clamp=t=>Math.min(1,Math.max(0,t));

// Leave space for the ropes and the settees. The inner visitors can study
// either end of the salon. The outer pair walk from diagonal to side frames.
const routes=[
  {side:-1,inner:true,offset:.39,period:23.2,pick:32},
  {side:1,inner:true,offset:.45,period:26.8,pick:41},
  {side:1,inner:false,offset:.74,period:16.7,pick:23},
  {side:-1,inner:false,offset:.13,period:19.8,pick:11}
];
const compact=/MICROPHONE|CARD|CASH|GOLD INGOT|ICE CREAM|TEAPOT|HAMBURGER|BASKETBALL/;
const frames=routes.map(({inner,side})=>inner?
  [{x:0,y:2.45,z:-6.1},{x:0,y:2.45,z:6.1}]:
  [{x:side*4.31,y:2.45,z:-4.31},{x:side*6.1,y:2.45,z:0}]);

export function salonReaders(bears,exclude=[]){
  const used=new Set(exclude.map(i=>bears[i]?.number));
  const result=[];
  for(const {pick} of routes){
    const choices=bears.filter(b=>wealthTrait(b)&&!used.has(b.number));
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

// Only pair visitors already near one another and in view. Changing their
// route clocks lets them stop for a trick without cutting across the ropes.
function encounter(people,camera,first,turn){
  const {y:a,x:pitch}=camera.rotation,span=Math.tan(camera.fov*PI/360);
  function inView({actor}){
    if(!actor.root.visible)return false;
    const dx=actor.root.position.x-camera.position.x,dz=actor.root.position.z-camera.position.z;
    const forward=-dx*sin(a)-dz*cos(a),dy=1-camera.position.y;
    const depth=forward*cos(pitch)+dy*sin(pitch),up=dy*cos(pitch)-forward*sin(pitch);
    return forward>1.5&&Math.abs(up)<span*depth*.9&&
      Math.abs(dx*cos(a)-dz*sin(a))<span*depth*camera.aspect*.9;
  }
  for(let n=0;n<people.length;n++){
    const i=(first+n)%people.length,source=people[i];
    if(!inView(source))continue;
    let target,best=3.45;
    for(const other of people){
      if(other===source||!inView(other))continue;
      const d=source.actor.root.position.distanceTo(other.actor.root.position);
      if(d<best){best=d;target=other}
    }
    if(!target)continue;
    // Keep skating on the gallery floor. There is no run-up in this salon.
    const tool=handheld(source.spec);
    const kind=tool&&tool!=='skate'&&turn%5!==4?tool:turn%2?'necklace':'bag';
    return {source,target,next:i+1,action:{source:source.actor.root,target:target.actor.root,
      kind,age:-.8,duration:durations[kind],variant:turn%(kind==='radio'?3:4)}};
  }
}

export function createGuestVisitors({scene,camera,bears=[],exclude=[],shared,constrain,mode=visitorMode()}){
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
    actor.root.rotation.y=pose.yaw;
    scene.add(actor.root,shadow);
    return {actor,shadow,spec,clock:0,rate:1};
  });
  const positions=people.map(p=>p.actor.root.position);
  let elapsed=0,play,fx,ready=1.8,first=1,turn=0;
  let eyeX,eyeZ,yaw,pitch,aspect;
  function mingle(dt,index,roomTime){
    const {position,rotation}=camera;
    // A return to the entrance eases towards zero for many frames.
    const moving=aspect!==camera.aspect||Math.abs(eyeX-position.x)+Math.abs(eyeZ-position.z)+
      Math.abs(yaw-rotation.y)+Math.abs(pitch-rotation.x)>.0001;
    eyeX=position.x;eyeZ=position.z;yaw=rotation.y;pitch=rotation.x;aspect=camera.aspect;
    if(index>=0||moving){
      play=null;ready=Math.max(ready,elapsed+1.8);
    }else if(roomTime!=null){
      // The same pair meets on the central aisle even for late arrivals.
      const cycle=Math.floor(roomTime/42),age=roomTime%42-1;
      const source=people[cycle%2],target=people[1-cycle%2];
      const tool=handheld(source.spec);
      const kind=tool&&tool!=='skate'&&cycle%3!==2?tool:cycle%2?'necklace':'bag';
      play=elapsed>=ready&&age<durations[kind]?{source,target,action:{
        source:source.actor.root,target:target.actor.root,kind,age,duration:durations[kind],
        variant:cycle%(kind==='radio'?3:4),ambient:true}}:null;
    }else if(play){
      play.action.age+=dt;
      if(play.action.age>=play.action.duration){
        play=null;ready=elapsed+18+(turn%5);
      }
    }else if(elapsed>=ready){
      play=encounter(people,camera,first,turn);
      if(play){first=play.next;turn++}
      else ready=elapsed+.5;
    }
  }
  function step(time,dt,index,crew){
    elapsed+=dt;
    fx?.reset();
    const roomTime=shared?.time;
    if(mode!=='quiet'&&people.length>=2)mingle(dt,index,roomTime);
    for(const [i,person] of people.entries()){
      const {actor,shadow}=person;
      const partner=play?.source===person?play.target:play?.target===person?play.source:null;
      person.rate+=Math.max(-4*dt,Math.min(4*dt,(partner?0:1)-person.rate));
      if(roomTime==null)person.clock+=dt*person.rate*.74;
      else if(i<2){
        // Dwell for seven seconds, then make a complete return trip.
        const lap=Math.floor(roomTime/42)+Math.max(0,roomTime%42-7)/35;
        person.clock=routes[i].period*(lap+.5-routes[i].offset);
      }else person.clock=roomTime*.64;
      const goal=salonPose(i,person.clock);
      const p=actor.root.position;
      const others=positions.filter(q=>q!==p);
      // Start bending the route before meeting a stationary guest. Aim at
      // the open aisle between the inner and outer lanes in a head-on tie.
      const {side,inner}=routes[i];
      let closest=Infinity,bend=0;
      for(const q of crew?.positions??[]){
        others.push(q);
        const dx=side*(goal.x-q.x),dz=Math.abs(goal.z-q.z);
        if(Math.abs(dx)>=1.13||dz>=1.85||q.z>(inner?1.34:.83))continue;
        const distance=dx*dx+dz*dz;
        if(distance>=closest)continue;
        closest=distance;
        const t=clamp((1.85-dz)/1.45);
        const pass=side*q.x<(inner?1.69:3.43)?1:-1;
        bend=side*(pass*1.13-dx)*t*t*(3-2*t);
      }
      goal.x+=bend;
      const destination={x:goal.x,z:goal.z};
      // Keep the original route clock, including the shared performance
      // timing. Limit how fast a displaced visitor returns to the route.
      if(person.placed||roomTime==null){
        const dx=goal.x-p.x,dz=goal.z-p.z,d=hypot(dx,dz),limit=1.23*dt;
        if(d>limit){goal.x=p.x+dx*limit/d;goal.z=p.z+dz*limit/d}
      }
      const {x,z,yaw,attention,target}=steer(goal,p,others,1.1,dt,constrain,destination);
      person.placed=true;
      const dx=x-camera.position.x,dz=z-camera.position.z;
      const stepX=x-p.x,stepZ=z-p.z;
      const speed=dt>0?hypot(stepX,stepZ)/dt:0;
      p.set(x,0,z);
      const other=partner?.actor.root.position;
      const diff=(other?atan2(other.x-x,other.z-z):yaw)-actor.root.rotation.y;
      const idle=actor.root.rotation.y+Math.max(-4.6*dt,Math.min(4.6*dt,atan2(sin(diff),cos(diff))));
      actor.root.rotation.y=speed>3?yaw:walkYaw(actor.root.rotation.y,stepX,stepZ,dt,idle);
      shadow.position.set(x,.009,z);
      // Keep the visitor out of a close-up and clear of the camera near plane.
      const a=camera.rotation.y,forward=-dx*sin(a)-dz*cos(a),across=dx*cos(a)-dz*sin(a);
      const visible=hypot(dx,dz)>1.07&&!(index>=0&&forward>0&&Math.abs(across)<1.77);
      actor.root.visible=shadow.visible=visible;
      const respond=person===play?.target&&play.action.age>play.action.duration*.64;
      actor.root.userData.pose=respond&&['mic','cards','radio'].includes(play.action.kind)?'cheer':'';
      actor.update(elapsed,speed>3?0:speed/.86,false,false,false,partner?{
        phase:'social',mood:respond?'laugh':'smile',lookX:0,lookY:.03,tilt:.04*sin(elapsed*3+i)
      }:{
        target,phase:attention===1&&speed<.001?'view':'walk',
        tilt:attention*(.53+.12*sin(elapsed*1.5+i)),
        lookX:attention*.16*cos(elapsed*.91+i),lookY:.54*attention
      });
    }
    const active=play&&play.action.age>=0?[play.action]:[];
    if(index<0)shared?.layers(scene,crew?.root,-3,active);
    if(crew)return active;
    if(active.length){
      fx??=createSocialFX(scene);
      fx.step(active);
    }
  }
  function dispose(){
    fx?.clear();play=null;
    for(const {actor,shadow} of people){actor.dispose();shadow.removeFromParent()}
    people.length=0;ground.dispose();shade.dispose();map.dispose();
  }
  return {step,dispose,positions};
}
