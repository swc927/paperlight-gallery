import {Vector3} from 'three';
import {arcadeSight,bayFor,salonReadersFor,theatreReaders} from './arcade-plan.js';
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
export function makeAudience(count,displays=count){
  const split=salonReadersFor(displays,count).reduce((a,b)=>a+b),size=split+theatreReaders;
  const seed=guestSelection(count,size,[],[],[]);
  let solo=seed;
  return (cast,friends,salons)=>{
    const ids=friends.length?guestSelection(count,size,[],friends,seed):
      (solo=guestSelection(count,size,cast,[],solo));
    return salons?ids.slice(0,split):ids.slice(split);
  };
}

// Keep a persistent route and reserved identity for every reader. Only nearby
// readers need a fully articulated rig, textures and a separate contact shadow.
export function galleryGuests(scene,studio,bears,shadow,size,audience,large){
  const guests=Array.from({length:size},()=>({
    root:{position:new Vector3(),rotation:{y:0}},height:1.7,speed:0,rig:null
  }));
  let roster=[];
  function release(g){
    if(!g.rig)return;
    g.rig.dispose();
    g.rig.shadow.removeFromParent();
    g.rig.shadow.material.dispose();
    g.rig=null;
  }
  function reserve(cast,friends){
    const ids=audience(cast,friends,large);
    if(ids.length!==size)throw Error('Visitor routes and roster disagree');
    for(const [i,id] of ids.entries())if(roster[i]!==id)release(guests[i]);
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
  function step(time,walking,show,camera){
    for(const [i,g] of guests.entries()){
      const p=g.root.position,d=Math.hypot(camera.x-p.x,camera.z-p.z);
      if(large&&d>27){release(g);continue}
      const visible=show&&d>.79&&(!large||bayFor(camera)===bayFor(p)||arcadeSight(camera,p));
      if(!visible&&!g.rig)continue;
      const a=g.rig??=spawn(roster[i]);
      a.root.visible=a.shadow.visible=visible;
      if(!visible)continue;
      a.root.position.copy(p);
      a.root.rotation.y=g.root.rotation.y;
      a.shadow.position.set(p.x,.008,p.z);
      a.update(time,walking?g.speed:0,false,false,false,g.visit);
    }
  }
  function dispose(){
    guests.forEach(release);
    guests.length=roster.length=0;
  }
  return {guests,reserve,step,dispose};
}
