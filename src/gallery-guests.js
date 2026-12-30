import {makeBear} from './bear-rig.js';

// Reserve the six local cast slots and every real visitor. Only replace a
// gallery guest when someone picks its look. Keep all the other routes.
export function guestSelection(count,size,cast,friends,previous){
  const used=new Set([...cast,...friends.map(f=>f.bear)]);
  const ids=Array.from({length:size},(_,i)=>{
    const id=previous[i];
    if(id===undefined||used.has(id))return null;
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

// These are local spectators, independent of the six voice and network
// seats. A room change releases their geometry and private shadow materials.
export function galleryGuests(scene,studio,bears,shadow,size){
  const guests=[];
  let roster=[];
  function reserve(cast,friends){
    const ids=guestSelection(bears.length,size,cast,friends,roster);
    for(const [i,id] of ids.entries()){
      if(roster[i]===id)continue;
      const old=guests[i],a=makeBear(bears[id],studio);
      a.root.userData.spectator=true;
      a.shadow=old?.shadow??shadow.clone();
      if(!old){
        a.shadow.material=shadow.material.clone();
        a.shadow.material.opacity=.72;
      }else{
        a.root.position.copy(old.root.position);
        a.root.rotation.copy(old.root.rotation);
        a.visit=old.visit;
        old.dispose();
      }
      a.speed=old?.speed??0;
      a.shadow.visible=a.root.visible=false;
      scene.add(a.root,a.shadow);
      guests[i]=a;
    }
    roster=ids;
  }
  function step(time,walking,show,camera){
    for(const a of guests){
      const p=a.root.position;
      a.root.visible=a.shadow.visible=show&&Math.hypot(camera.x-p.x,camera.z-p.z)>.79;
      if(!a.root.visible)continue;
      a.shadow.position.set(p.x,.008,p.z);
      a.update(time,walking?a.speed:0,false,false,false,a.visit);
    }
  }
  function dispose(){
    for(const a of guests){
      a.dispose();
      a.shadow.removeFromParent();
      a.shadow.material.dispose();
    }
    guests.length=roster.length=0;
  }
  return {guests,reserve,step,dispose};
}
