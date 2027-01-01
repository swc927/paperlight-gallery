import {DataTexture,LinearFilter,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';
import {makeBear} from './bear-rig.js';
import {handheld,durations} from './social-actions.js';
import {createSocialFX} from './social-fx.js';
import {visitorMode} from './visitor-invites.js';
import {serveBear} from './salon-service.js';
import {salonReaders,salonPose,readerServing,salonMeeting,salonClock,walkSalon} from './salon-tracks.js';
export {salonReaders,salonPose};

const {PI,sin,cos,hypot}=Math;
const clamp=t=>Math.min(1,Math.max(0,t));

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
    return {actor,shadow,spec,id:bears.indexOf(spec),p:actor.root.position,clock:0,rate:1,speed:0};
  });
  const positions=shared?.roster&&shared.actor?[]:people.map(person=>person.p);
  let elapsed=0,play,fx,ready=1.8,first=1,turn=0;
  let eyeX,eyeZ,yaw,pitch,aspect;
  function mingle(dt,index,roomTime){
    if(roomTime!=null){
      // A camera movement cannot restart the room's performance. A close-up
      // hides the effect locally, then rejoins the other screens in progress.
      const meeting=index<0&&salonMeeting(people,roomTime);
      if(!meeting){play=null;return}
      const {source,target,kind,age,duration,variant}=meeting;
      play={source,target,action:{source:source.actor.root,target:target.actor.root,
        kind,age,duration,variant,ambient:true}};
      return;
    }
    const {position,rotation}=camera;
    // A return to the entrance eases towards zero for many frames.
    const moving=aspect!==camera.aspect||Math.abs(eyeX-position.x)+Math.abs(eyeZ-position.z)+
      Math.abs(yaw-rotation.y)+Math.abs(pitch-rotation.x)>.0001;
    eyeX=position.x;eyeZ=position.z;yaw=rotation.y;pitch=rotation.x;aspect=camera.aspect;
    if(index>=0||moving){
      play=null;ready=Math.max(ready,elapsed+1.8);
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
    const roomTime=shared?.time,online=!!(shared?.roster&&shared.actor);
    const clock=roomTime??elapsed;
    if(online){
      // Use the host's interpolated track for collisions and rendering.
      // Leave late arrivals off the floor until their first sample.
      const here=!shared.controls||shared.controls(-3);
      positions.length=0;
      for(const person of people){
        const sample=here&&shared.actor(person.id);
        if(sample){
          person.p.set(sample.x,0,sample.z);
          person.actor.root.rotation.y=sample.yaw;
          person.actor.root.userData.roomStride=sample.stride;
          person.speed=sample.speed;
          person.placed=true;
        }else person.speed=0;
        if(person.placed)positions.push(person.p);
      }
    }else if(positions.length!==people.length){
      positions.length=0;
      for(const person of people)positions.push(person.p);
    }
    if(mode!=='quiet'&&people.length>=2&&(!online||roomTime!=null&&positions.length===people.length))
      mingle(dt,index,roomTime);
    else play=null;
    for(const [i,person] of people.entries()){
      const {actor,shadow,p}=person;
      if(online&&!person.placed){actor.root.visible=shadow.visible=false;continue}
      const partner=play?.source===person?play.target:play?.target===person?play.source:null;
      if(roomTime==null){
        person.rate+=Math.max(-4*dt,Math.min(4*dt,(partner?0:1)-person.rate));
        person.clock+=dt*person.rate*.74;
      }else person.clock=salonClock(i,roomTime);
      const goal=salonPose(i,person.clock);
      const {attention,target}=goal;
      if(!online){
        if(roomTime==null)person.placed=true;
        actor.root.userData.roomStride=null;
        person.yaw=actor.root.rotation.y;
        walkSalon(person,i,goal,positions,crew?.positions??[],partner?.p,dt,constrain);
        actor.root.rotation.y=person.yaw;
      }
      const {x,z}=p,{speed}=person;
      const dx=x-camera.position.x,dz=z-camera.position.z;
      shadow.position.set(x,.009,z);
      // Keep the visitor out of a close-up and clear of the camera near plane.
      const a=camera.rotation.y,forward=-dx*sin(a)-dz*cos(a),across=dx*cos(a)-dz*sin(a);
      const visible=hypot(dx,dz)>1.07&&!(index>=0&&forward>0&&Math.abs(across)<1.77);
      actor.root.visible=shadow.visible=visible;
      const respond=person===play?.target&&play.action.age>play.action.duration*.64;
      const snack=!partner&&speed<.045&&mode!=='quiet'&&readerServing(i,person.clock);
      serveBear(actor.root,snack);
      if(!snack)actor.root.userData.pose=respond&&['mic','cards','radio'].includes(play.action.kind)?'cheer':'';
      actor.update(clock,speed/.86,false,false,false,snack?{
        phase:'refreshment',mood:'smile',lookX:-.18,lookY:-.12
      }:partner?{
        phase:'social',mood:respond?'laugh':'smile',lookX:0,lookY:.03,tilt:.04*sin(clock*3+i)
      }:{
        target,phase:attention===1&&speed<.001?'view':'walk',
        artAge:mode==='quiet'?-1:goal.artAge,artStyle:goal.artStyle,
        tilt:attention*(.53+.12*sin(clock*1.5+i)),
        lookX:attention*.16*cos(clock*.91+i),lookY:.54*attention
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
