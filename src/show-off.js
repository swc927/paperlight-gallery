import {Vector3} from 'three';
import {socialRig} from './collection-rig.js';

export {showKinds,showDuration} from './show-kinds.js';

// Groups survive draw-call batching on the rig. Hat and glasses share the
// head mesh on some builds, so distinguish the crown and rim in head space.
function partAt(r,hit){
  for(let node=hit.object;node&&node!==r.root;node=node.parent){
    if(node===r.grip)return 'prop';
    if(node===r.chain)return 'necklace';
    if(node===r.bag)return 'bag';
    if(node===r.shoes[0]||node===r.shoes[1])return 'shoes';
    if(node===r.head){
      const p=r.head.worldToLocal(hit.point.clone());
      return p.y>=.248||p.z<-.16&&p.y>.036?'hat':'glasses';
    }
  }
  return 'coat';
}

// Only on a tap. Cheaply discard distant rigs and misses before intersecting
// visible triangles, including items outside the normal shoulder silhouette.
// Let the local avatar occlude bears behind it, without posing the player.
export function pickShowOff(ray,scene,self,maxDistance=16){
  const center=new Vector3(),hits=[];
  let nearest;
  for(const root of scene.children){
    if(!root.visible||!root.userData.collection)continue;
    const rig=socialRig(root);
    if(!rig)continue;
    root.getWorldPosition(center);
    center.y+=.96;
    if(ray.ray.distanceSqToPoint(center)>4||ray.ray.origin.distanceToSquared(center)>(maxDistance+2)**2)continue;
    root.traverseVisible(m=>{
      if(m.isMesh&&m.material.visible&&m.layers.test(ray.layers))m.raycast(ray,hits);
    });
    for(const hit of hits){
      if(hit.distance>=maxDistance)continue;
      maxDistance=hit.distance;
      nearest={root,hit,rig};
    }
    hits.length=0;
  }
  if(!nearest||nearest.root===self)return null;
  const {root,hit,rig}=nearest;
  return {root,kind:partAt(rig,hit),point:hit.point,distance:hit.distance};
}
