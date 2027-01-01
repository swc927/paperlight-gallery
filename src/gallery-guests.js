import {Vector3} from 'three';
import {arcadeSight,bayFor,salons,salonReadersFor,theatreReaders} from './arcade-plan.js';
import {makeBear} from './bear-rig.js';

// Reserve the six local cast slots and every real visitor. Only replace a
// gallery guest when someone picks its look. Keep all the other routes.
export function guestSelection(count,size,cast,friends,previous){
  const used=new Set([...cast,...friends.map(f=>f.bear)]);
  const ids=Array.from({length:size},(_,i)=>{
    const id=previous[i];
    if(!Number.isInteger(id)||id<0||id>=count||used.has(id))return null;
    used.add(id);
    return id;
  });
  if(used.size+ids.filter(id=>id===null).length>count)throw Error('Not enough distinct companions');
  return ids.map((id,i)=>{
    if(id!==null)return id;
    let pick=(17+37*i)%count;
    while(used.has(pick))pick=(pick+1)%count;
    used.add(pick);
    return pick;
  });
}

// The theatre has eleven extra readers plus the five inactive cast members.
// Reserve both buildings together, including the room that is currently hidden.
// Online, the host roster replaces the local cast. Start from a common
// assignment on every peer so arriving in a different order cannot change it.
export function makeAudience(count,displays=count,teapot=-1){
  const split=salonReadersFor(displays,count).reduce((a,b)=>a+b),size=split+theatreReaders;
  const seed=guestSelection(count,size,[],[],[]);
  // Place the actual teapot on a walking route in the Tea Room. Swap two
  // assignments before reserving the player's wardrobe, never clone a bear.
  const tea=salons.find(s=>s.name==='Tea Room');
  if(tea&&teapot>=0&&teapot<count){
    const index=salonReadersFor(displays,count).slice(0,tea.i).reduce((a,b)=>a+b,0)+1;
    const old=seed.indexOf(teapot);
    if(old>=0)seed[old]=seed[index];
    seed[index]=teapot;
  }
  let solo=seed;
  return (cast,friends,salons)=>{
    // Players beyond the six local roles can fill the last theatre places.
    // Keep the route array stable while its empty positions have no rig.
    const n=Math.min(size,count-friends.length);
    const ids=friends.length?guestSelection(count,n,[],friends,seed):
      (solo=guestSelection(count,size,cast,[],solo));
    while(ids.length<size)ids.push(null);
    return salons?ids.slice(0,split):ids.slice(split);
  };
}

// In the first-person entrance view keep the two doormen in sight.
// Cull only foreground extras on this screen. Never move a shared actor.
export function obscuresEntrance(p,camera,door){
  if(!door||p.z<=camera.z||p.z>door.z||camera.z>=door.z)return false;
  const t=(p.z-camera.z)/(door.z-camera.z);
  return Math.abs(p.x-camera.x-(door.x-camera.x)*t)<.97+2.9*t;
}

// A reader can linger at a print between the player and a third-person
// camera. Hide only that rig, without changing shared routes or identities.
export function obscuresPlayer(p,camera,player){
  if(!player||camera.y>3.1)return false;
  const x=player.x-camera.x,z=player.z-camera.z,len=x*x+z*z;
  if(len<.5||len>35)return false;
  const dx=p.x-camera.x,dz=p.z-camera.z,along=dx*x+dz*z;
  return along>0&&along<len&&(dx*z-dz*x)**2<len*1.04;
}

// Keep a persistent route and reserved identity for every reader. Only nearby
// readers need a fully articulated rig, textures and a separate contact shadow.
export function galleryGuests(scene,studio,bears,shadow,size,audience,large){
  // Routes are grouped by room. Seat the last Tea Room reader at the centre
  // stool, leaving the first route free for a guide in every salon. Keep the
  // route proxy untouched so the crowd solver never pushes a stool into traffic.
  const tea=large&&salons.find(room=>room.name==='Tea Room');
  const seat=tea&&new Vector3(tea.x,.16,tea.z+1.86);
  const sitter=tea?salons.slice(0,tea.i+1).reduce((sum,r)=>sum+r.readers,0)-1:-1;
  const guests=Array.from({length:size},(_,i)=>({
    root:{position:new Vector3(),rotation:{y:0}},height:1.7,speed:0,rig:null,
    seated:i===sitter,phase:(i*.618034)%1,rate:0,tick:-1
  }));
  let roster=[];
  function release(g){
    if(!g.rig)return;
    g.rig.dispose();
    g.rig.shadow.removeFromParent();
    g.rig.shadow.material.dispose();
    g.rig=null;g.pointTime=undefined;
  }
  function reserve(cast,friends){
    const ids=audience(cast,friends,large);
    if(ids.length!==size)throw Error('Visitor routes and roster disagree');
    for(const [i,id] of ids.entries())if(roster[i]!==id)release(guests[i]);
    for(const [i,id] of ids.entries())guests[i].bear=id;
    roster=ids;
  }
  function spawn(id){
    const a=makeBear(bears[id],studio);
    a.root.userData.spectator=true;
    a.shadow=shadow.clone();
    a.shadow.material=shadow.material.clone();
    a.shadow.material.opacity=.72;
    scene.add(a.root,a.shadow);
    return a;
  }
  function draw(i,time,walking,d2,low,visitor){
    const g=guests[i],fresh=!g.rig?.root.visible,a=g.rig??=spawn(roster[i]);
    // nearGuide positions its presenter after step. During the point keep
    // that transform for the arm solver instead of targeting from the route.
    const pointing=g.stride==null&&!fresh&&g.pointTime!=null&&time-g.pointTime<1.92;
    a.root.visible=a.shadow.visible=true;
    if(!pointing){
      a.root.position.copy(g.seated?seat:g.root.position);
      a.root.rotation.y=g.seated?Math.PI:g.root.rotation.y;
    }
    a.root.userData.roomStride=g.stride;
    a.root.userData.pose=g.seated?'sitCoffee':g.encounter?.pose||'';
    if(!g.seated&&!g.encounter&&large&&visitor&&i%3===1){
      const here=a.root.position,dx=visitor.x-here.x,dz=visitor.z-here.z;
      const near=dx*dx+dz*dz<5.7&&visitor.y<1&&!pointing;
      if(near&&!g.near&&time>(g.until??-12)+7)g.until=time+1.7;
      g.near=near;
      const waving=near&&time<g.until&&g.speed<.15;
      a.root.userData.pose=waving?'wave':'';
      if(waving){
        const w=Math.sin(Math.PI*(g.until-time)/1.7),r=a.root.rotation;
        const delta=Math.atan2(dx,dz)-r.y;
        r.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*w;
      }
    }
    a.shadow.position.set(a.root.position.x,.008,a.root.position.z);
    // Always move the root and contact shadow at display rate. Stagger only
    // distant joint updates. 12 Hz stays within the animator's 85 ms step.
    const rate=low&&!pointing?(d2>144?12:d2>36?20:0):0;
    const tick=Math.floor(time*rate+g.phase);
    if(!fresh&&rate&&rate===g.rate&&tick===g.tick)return;
    g.rate=rate;g.tick=tick;
    const routed=!g.seated&&!pointing;
    a.update(time,walking&&routed&&!g.encounter?.skate?g.speed:0,false,false,false,routed&&!g.encounter?g.visit:undefined);
  }
  function step(time,walking,show,camera,low=false,visitor,playing=false,focus=null,door=null,quiet=false){
    const here=large?bayFor(camera):-1;
    let next=-1,nextD2=0,rank=Infinity,lead=true,releases=0;
    for(let i=0;i<guests.length;i++){
      if(roster[i]==null)continue;
      const g=guests[i],p=g.seated?seat:g.root.position;
      const dx=camera.x-p.x,dz=camera.z-p.z,d2=dx*dx+dz*dz;
      const far=large&&d2>27*27;
      const home=!large||!far&&here===bayFor(p);
      // A nearby trick keeps running, but cannot cover the entrance handsets.
      if(!show||g.offstage||far||d2<.79*.79||obscuresEntrance(p,camera,door)||(!g.encounter&&obscuresPlayer(p,camera,focus))||playing&&!g.encounter&&d2<2.85**2||(!home&&!arcadeSight(camera,p))){
        if(g.rig){
          g.rig.root.visible=g.rig.shadow.visible=false;
          if(far&&(!low||releases++<2))release(g);
        }
        continue;
      }
      if(g.visit)g.visit.quiet=quiet;
      // A teleport can expose two salons at once. Build just one new rig
      // per mobile frame, starting with the first guide, then near faces.
      if(low&&!g.rig){
        const priority=large&&home&&lead&&!g.seated?-1:d2+(home?0:1000);
        if(priority<rank){next=i;nextD2=d2;rank=priority}
      }else draw(i,time,walking,d2,low,visitor);
      if(home&&!g.seated)lead=false;
    }
    if(next>=0)draw(next,time,walking,nextD2,low);
  }
  function dispose(){
    guests.forEach(release);
    guests.length=roster.length=0;
  }
  return {guests,reserve,step,dispose};
}
