import {friendTag,projectTag,arrangeTags} from './friend-labels.js';
import {served,serving,serveBear} from './salon-service.js';
import {clearSpace} from './crowd.js';
import {walkYaw,sampleYaw} from './walk-direction.js';
import {CircleGeometry,Mesh,MeshBasicMaterial,Vector3} from 'three';
import {makeBear} from './bear-rig.js';
import {makeProps} from './social-play.js';
import {wealthTrait} from './wealth.js';
import {words as w} from './social-menu.js';

const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
// Arrival spots look down the main aisle. Pick a vacant spot on entry only.
// Reordering the room or promoting a new host must never move a walking bear.
export function arrival(rows,id){
  const here=rows.filter(r=>r.id!==id&&r.privateSalon&&r.salon);
  // Reserve the rear aisle, clear of the side tables, couches and readers.
  // Simultaneous arrivals can see an empty room. Start the search at their
  // roster seat so neither has to wait for a packet to avoid the same spot.
  const points=[[-.72,2.62],[.92,1.9],[.67,3.65],[-1.48,1.56],[-1.99,3.03],[1.81,2.86],
    [-.29,1.41],[-.65,3.82],[0,4.85],[2.13,4.08],[-2.02,4.24],[1.20,4.74]];
  const seat=Math.max(0,rows.findIndex(r=>r.id===id))%points.length;
  const options=points.slice(seat).concat(points.slice(0,seat));
  const [x,z]=options.find(([x,z])=>here.every(r=>Math.hypot(x-r.salon.x,z-r.salon.z)>1.09))||options[0];
  return {x,z,yaw:0,pitch:-.12};
}
export function salonParty({scene,camera,bears,canvas,eye,me,visit,face,music,openTools,closeTools,walk,constrain,frames,art}){
  const hud=canvas.closest('.gSalon'),layer=hud.querySelector('#gLabels'),mobile=matchMedia('(pointer:coarse)').matches;
  const shape=new CircleGeometry(.56,22),material=new MeshBasicMaterial({color:0x100617,transparent:true,opacity:.38,depthWrite:false});
  const peers=new Map(),anchor=new Vector3(),first=visit.active?arrival(visit.rows,visit.mine().id):{x:0,z:2.65,yaw:0,pitch:-.1};
  Object.assign(eye,first);
  const motion={x:eye.x,z:eye.z,yaw:Math.PI,speed:0};
  const positions=[motion];
  let frame=0,forced=0,bubble,service,artView,selfTag;
  const labels=[];
  function spawn(i,id){
    const actor=makeBear(bears[i]),shadow=new Mesh(shape,material);
    actor.root.userData.salonMember=id||'self';
    actor.root.scale.setScalar(.86);
    shadow.rotation.x=-Math.PI/2;
    scene.add(actor.root,shadow);
    const tag=id?friendTag(layer,id):null;
    return {actor,shadow,tag,i,placed:false};
  }
  function release({actor,shadow,tag}){
    actor.dispose();shadow.removeFromParent();tag?.remove();
  }
  const self=spawn(me),root=self.actor.root;
  root.position.set(eye.x,0,eye.z);root.rotation.y=Math.PI;
  const notice=hud.querySelector('#gNotice');
  function notify(text){
    clearTimeout(bubble);notice.textContent=text;notice.hidden=false;
    bubble=setTimeout(()=>{notice.hidden=true},2800);
  }
  const props=makeProps({bears,hud,face,music,notify,menu:openTools,close:'',exit:closeTools,
    change:()=>{},context:()=>({scene,root,me,visit,wing:9,frames,art,moving:motion.speed>.04}),
    stage(kind,target,point,choice){
      cancelService(true);
      walk();
      if(point){
        motion.yaw=Math.atan2(point.x-eye.x,point.z-eye.z);
        const side=choice===3?-Math.PI+.35:choice===2?-.28:-.59;
        for(const offset of [side,-side,-1.2,1.2,Math.PI]){
          artView=motion.yaw+offset;
          if(eye.x*Math.sin(artView)+eye.z*Math.cos(artView)<3.2)break;
        }
      }
      if(target){
        forced=performance.now()+2900;
        motion.yaw=Math.atan2(target.position.x-eye.x,target.position.z-eye.z);
      }
    }});
  function cancelService(replacing=false){
    if(artView!=null&&!replacing)props.stop();
    service=null;artView=null;forced=0;
    delete motion.serve;
    delete hud.dataset.serving;
  }
  function serve(kind){
    if(!served(kind)||!wealthTrait(bears[me]))return false;
    props.stop();walk();
    // Frame the free paw from the front. When near a wall, turn toward
    // the clearer side. The short cutaway never moves the bear's feet.
    let yaw=eye.yaw;
    if(eye.x*Math.sin(yaw)+eye.z*Math.cos(yaw)>2.7)yaw=Math.atan2(-eye.x,-eye.z);
    service={kind,yaw,start:performance.now()};
    motion.serve=serving(kind,0);
    hud.dataset.serving=kind;
    return true;
  }
  const button=hud.querySelector('#gProps');
  button.onclick=()=>props.open();
  button.textContent=w('Props','道具');
  hud.querySelector('#gCamera').onclick=()=>{cancelService();third=!third;walk();label()};
  let third=visit.active;
  function label(){
    const b=hud.querySelector('#gCamera');
    b.textContent=third?w('First person','第一人称','第一人稱'):w('See my bear','看我的熊');
    b.setAttribute('aria-pressed',String(third));
  }
  label();
  // Clip the follow camera against the actual eight walls. A close-up
  // changes the local view only, leaving the other players in place.
  function position(index,dt,walking){
    frame++;
    props.reset();
    if(artView!=null&&(index>=0||walking||props.packet(me,9)?.kind!=='appraise')){
      artView=null;props.stop();
    }
    if(service){
      const n=serving(service.kind,(performance.now()-service.start)/1000);
      if(!n||index>=0||walking)cancelService();
      else motion.serve=n;
    }
    const speed=Math.hypot(eye.x-motion.x,eye.z-motion.z)/Math.max(.001,dt);
    motion.speed=walking?Math.min(2.88,speed):0;
    if(motion.speed>.04){
      forced=0;motion.yaw=Math.atan2(eye.x-motion.x,eye.z-motion.z);
    }else if(service)motion.yaw=service.yaw;
    else if(artView==null&&performance.now()>forced)motion.yaw=eye.yaw+Math.PI;
    // A frame close-up only moves the camera. Keep one physical position
    // for the other visitors and the pose broadcast to the room.
    if(index<0){motion.x=eye.x;motion.z=eye.z}
    const yaw=artView??service?.yaw??eye.yaw;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    let d=artView!=null?2.42:service?2.14:third&&index<0?3.16:0;
    for(let j=0;j<8&&d>0;j++){
      const x=Math.sin(j*Math.PI/4),z=Math.cos(j*Math.PI/4),along=x*s+z*c;
      if(along>.01)d=Math.min(d,Math.max(0,(5.81-x*eye.x-z*eye.z)/along));
    }
    if(d<1.42)d=0;
    const detail=artView!=null&&props.packet(me,9)?.variant===3;
    const pitch=detail?-.03:artView!=null?-.12:service?-.13:d?Math.min(.45,eye.pitch):eye.pitch;
    camera.position.set(eye.x+d*s,detail?1.48:service||artView!=null?1.21:d?Math.max(.8,Math.min(4.8,2.05-d*Math.sin(pitch))):1.62,eye.z+d*c);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    if(detail&&d){
      const lead=Math.min(.84,.108*d/Math.max(.1,Math.abs(Math.sin(yaw-motion.yaw))));
      camera.lookAt(eye.x+Math.sin(motion.yaw)*lead,1.34,eye.z+Math.cos(motion.yaw)*lead);
    }
    camera.updateMatrixWorld();
    labels.length=0;
    draw(self,motion,dt,index,!!d,visit.mine());
    const others=visit.others();
    for(const [id,g] of peers)if(!others.some(r=>r.id===id&&r.bear===g.i&&r.privateSalon&&r.salon)){
      release(g);peers.delete(id);
    }
    positions.length=1;
    let builds=mobile?1:3;
    for(const r of others){
      if(!r.privateSalon||!r.salon||!wealthTrait(bears[r.bear])||r.bear===me)continue;
      let g=peers.get(r.id);
      if(!g){
        if(builds--<=0)continue;
        peers.set(r.id,g=spawn(r.bear,r.id));
      }
      draw(g,r.salon,dt,index,true,r);
      positions.push(g.actor.root.position);
    }
    arrangeTags(labels);
    const count=String(peers.size+1);
    if(hud.dataset.players!==count)hud.dataset.players=count;
  }
  function draw(g,p,dt,index,show,player){
    const {actor,tag,shadow}=g,body=actor.root,q=body.position;
    const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz),snap=!g.placed||d>2.1;
    const k=snap||!tag?1:1-Math.exp(-dt*13);
    const oldX=q.x,oldZ=q.z;
    q.x+=dx*k;q.z+=dz*k;
    // Interpolating two otherwise valid samples can cut through the inside
    // of a corner or another player. Correct the displayed rig only.
    if(tag)clearSpace(q,positions,1.04,constrain);
    const idle=turn(body.rotation.y,p.yaw,snap?1:Math.min(1,dt*12));
    const speed=tag?(snap||!dt?0:Math.min(3,Math.hypot(q.x-oldX,q.z-oldZ)/dt)):p.speed;
    if(tag&&!snap)body.rotation.y=sampleYaw(body.rotation.y,q.x-oldX,q.z-oldZ,dt,idle,p.speed,d);
    else body.rotation.y=speed>.035?walkYaw(body.rotation.y,q.x-oldX,q.z-oldZ,dt,idle):idle;
    g.placed=true;
    const distance=q.distanceToSquared(camera.position);
    anchor.set(q.x,1.87,q.z).project(camera);
    const centered=index>=0&&Math.abs(anchor.x)<.66;
    const visible=show&&distance>1&&(!tag||Math.hypot(q.x-camera.position.x,q.z-camera.position.z)>.74)&&!centered;
    body.visible=shadow.visible=visible;
    shadow.position.set(q.x,.014,q.z);
    const inFrame=visible&&anchor.z>0&&anchor.z<1&&Math.abs(anchor.x)<1.18&&Math.abs(anchor.y)<1.2;
    const spoken=player&&visit.speech?.(player.id);
    if(inFrame&&index<0&&Math.abs(anchor.x)<1&&Math.abs(anchor.y)<1&&(tag||spoken)){
      projectTag(tag||(selfTag??=friendTag(layer)),player,bears[g.i],anchor,spoken,labels);
    }else if(tag)tag.hidden=true;
    else if(selfTag){selfTag.remove();selfTag=null}
    serveBear(body,p.serve);
    if(!mobile||!tag||inFrame&&distance<29||(frame+g.i)%(inFrame?2:4)===0)
      actor.update(performance.now()/1000,speed/.86);
  }
  return {root,motion,first,position,positions,serve,reset:()=>{cancelService();motion.speed=0},get action(){return props.packet(me,9)},
    apply:(dt,time,actions)=>props.step(dt,time,actions),
    dispose(){
      clearTimeout(bubble);props.clear();release(self);selfTag?.remove();peers.forEach(release);
      shape.dispose();material.dispose();
    }};
}
