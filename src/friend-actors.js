import {clearSpace} from './crowd.js';
import {sampleYaw} from './walk-direction.js';
import {isSeated} from './lounge-life.js';
import {Vector3} from 'three';
import {waterActor,splash} from './swimming.js';
import {makeBear} from './bear-rig.js';
import {halls,hallBoom} from './plan.js';
import {arcadeSight} from './arcade-plan.js';
import {clamp} from './world.js';

// The six bays belong to one continuous promenade. Crossing an arch should
// neither respawn a bear nor lose sight of friends still in the previous bay.
const promenade=wing=>wing>=0&&wing<halls.length;
const sameRoom=(a,b)=>a===b||promenade(a)&&promenade(b);

function spawn(guest,spec,studio,scene,shadow){
  const actor=makeBear(spec,studio);
  const contact=shadow.clone();
  // The local player owns the shared plane and its texture. Their opacity
  // can change during a portrait reveal, so give each guest its own material.
  contact.material=shadow.material.clone();
  contact.material.opacity=.78;
  scene.add(actor.root,contact);
  const tag=document.createElement('span'),number=document.createElement('span');
  tag.className='friend-tag';
  tag.dataset.friend=guest.id;
  tag.hidden=true;
  number.textContent='#'+spec.number;
  tag.append(spec.name+' ',number);
  document.getElementById('hud').prepend(tag);
  return {actor,contact,tag,bear:guest.bear,gesture:guest.gesture,glow:0,snap:true};
}
function dispose({actor,contact,tag}){
  actor.dispose();
  contact.removeFromParent();
  contact.material.dispose();
  tag.remove();
}

// The upper gesture bit means "point". The lower seven bits still sequence
// repeated presses. Resolve the shared hanging from the validated player
// pose, without transmitting positions or accepting external scene objects.
export function pointedFrame({x,z,yaw},frames=[]){
  const dx=Math.sin(yaw),dz=Math.cos(yaw);
  let target=null,best=.999,distance=Infinity;
  for(const {point:p} of frames){
    if(!p)continue;
    const u=p.x-x,v=p.z-z,d=Math.hypot(u,v);
    if(!d)continue;
    const cosine=(u*dx+v*dz)/d;
    if(cosine>best+1e-8||Math.abs(best-cosine)<1e-8&&d<distance){
      best=cosine;distance=d;target=p;
    }
  }
  return target??{x:x+4*dx,y:2.25,z:z+4*dz};
}

function animate(friend,guest,dt,elapsed,frames,occupied,limit){
  const {actor,contact}=friend,root=actor.root,p=root.position;
  const dx=guest.x-p.x,dz=guest.z-p.z,gap=Math.hypot(dx,dz);
  const ox=p.x,oz=p.z,seated=isSeated(guest.pose);
  let speed=0;
  if(friend.snap||gap>1.8){
    p.set(guest.x,0,guest.z);
    if(!seated)clearSpace(p,occupied,1.14,limit);
    root.rotation.y=guest.yaw;
    friend.snap=false;
  }else{
    // Ease towards sparse samples, turning via the shortest arc. The feet
    // follow distance actually covered and settle if the stream pauses.
    const blend=1-Math.exp(-dt*(10+clamp(guest.speed,0,4)));
    p.x+=dx*blend;p.z+=dz*blend;
    // Packets are already steered by the sender. Interpolating a corner
    // can still cut across another player, so protect the rendered step.
    if(!seated)clearSpace(p,occupied,1.14,limit);
    const angle=guest.yaw-root.rotation.y;
    const idle=root.rotation.y+Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*16));
    root.rotation.y=seated?idle:sampleYaw(root.rotation.y,p.x-ox,p.z-oz,dt,idle,guest.speed,gap);
    if(dt>0)speed=Math.min(4.1,Math.hypot(p.x-ox,p.z-oz)/dt);
  }
  p.y=guest.y||0;
  root.userData.pose=guest.pose==='runway'?'glasses':guest.pose||'';
  if(guest.wing===8)waterActor(root,speed,elapsed,dt);
  contact.position.set(p.x,p.y+.008,p.z);
  if(guest.gesture!==friend.gesture){
    friend.aim=null;
    if(guest.gesture!=null&&friend.gesture!=null){
      if(guest.gesture&128)friend.aim=pointedFrame(guest,frames);
      else if(root.userData.swimming)splash(root,elapsed);
      else actor.flourish?.(elapsed);
      friend.glow=elapsed+1.7;
    }
    friend.gesture=guest.gesture;
  }
  // A remote body may still be turning towards the requested print.
  if(friend.aim&&(elapsed>friend.glow-1.1||actor.point?.(elapsed,friend.aim)))friend.aim=null;
  friend.tag.classList.toggle('flourish',elapsed<friend.glow);
  actor.update(elapsed,guest.action?.kind==='skate'?0:speed);
}

export function friendActors(bears,studio){
  const friends=new Map(),anchor=new Vector3(),labels=[];
  const ground=[],bridge=[];
  let frame=0;
  function clear(){
    for(const friend of friends.values())dispose(friend);
    friends.clear();labels.length=ground.length=bridge.length=0;
  }
  function step({guests,scene,wing,camera,dt,elapsed,show,shadow,host,frames,local,groundLimit,bridgeLimit}){
    frame++;labels.length=ground.length=bridge.length=0;
    if(local)(wing===7&&local.y>1.5?bridge:ground).push(local);
    for(const g of guests){
      if(typeof g?.id!=='string'||!Number.isInteger(g.bear)||!bears[g.bear]||
         !Number.isInteger(g.wing)||!sameRoom(g.wing,wing)||
         ![g.x,g.z,g.yaw,g.speed].every(Number.isFinite))continue;
      let f=friends.get(g.id);
      if(f?.frame===frame)continue;
      if(f&&(f.bear!==g.bear||f.actor.root.parent!==scene)){
        dispose(f);friends.delete(g.id);f=null;
      }
      if(!f){
        if(!show)continue;
        f=spawn(g,bears[g.bear],studio,scene,shadow);
        friends.set(g.id,f);
      }
      f.frame=frame;
      const {actor,contact,tag}=f,root=actor.root;
      if(!show){
        root.visible=contact.visible=false;
        f.gesture=g.gesture;f.aim=null;
        tag.hidden=f.snap=true;
        continue;
      }
      const upstairs=wing===7&&g.y>1.5,occupied=upstairs?bridge:ground;
      animate(f,g,dt,elapsed,frames,occupied,upstairs?bridgeLimit:groundLimit);
      occupied.push(root.position);
      const p=root.position,eye=camera.position,dx=p.x-eye.x,dz=p.z-eye.z;
      const distance=Math.hypot(dx,dz);
      root.visible=distance>.44;contact.visible=root.visible&&!root.userData.swimming&&!isSeated(g.pose);
      // Project just above the tallest hat, without following the gait bob.
      anchor.set(p.x,p.y+actor.height+.29,p.z).project(camera);
      if(document.body.dataset.hideTags||!root.visible||Math.abs(anchor.x)>=1||Math.abs(anchor.y)>=1||Math.abs(anchor.z)>=1||
         wing===7&&!arcadeSight(eye,p)||
         promenade(wing)&&hallBoom(eye,dx/distance,dz/distance,distance)<distance-.05){
        tag.hidden=true;
        continue;
      }
      if(f.host!==(host===g.id)){
        f.host=host===g.id;
        tag.classList.toggle('is-host',f.host);
        tag.setAttribute('aria-label',(f.host?'Host, ':'')+tag.textContent);
      }
      f.x=clamp((anchor.x+1)*innerWidth*.5,66,innerWidth-66);
      f.y=(1-anchor.y)*innerHeight*.5-6;
      labels.push(f);
    }
    for(const [id,f] of friends){
      if(f.frame===frame)continue;
      dispose(f);friends.delete(id);
    }
    // If friends gather together, stack the markers above their heads.
    // Use fixed clearance to avoid forcing a layout read every frame.
    labels.sort((a,b)=>b.y-a.y);
    for(let i=0;i<labels.length;i++){
      const f=labels[i];
      for(let j=0;j<i;j++){
        const other=labels[j];
        if(Math.abs(f.x-other.x)<124&&Math.abs(f.y-other.y)<31)f.y=other.y-31;
      }
      f.tag.hidden=f.y<28;
      f.tag.style.transform=`translate3d(${Math.round(f.x)}px,${Math.round(f.y)}px,0) translate(-50%,-100%)`;
    }
  }
  return {step,clear,ground,bridge};
}
