import {MathUtils,Vector3,Quaternion} from 'three';

const {sin,cos,PI}=Math;
const {clamp,smoothstep}=MathUtils;

// This is the actual opening in the deck mesh, in rooftop coordinates.
// The first 85 cm is a submerged shelf. Walking out works on every side.
export function waterDepth(p){
  return smoothstep(Math.min(9-Math.abs(p.x),6-Math.abs(p.z+4)),0,.85);
}
export function poolTarget(p,out){
  if(out){
    // Use the broad stairs along the near rim. Keep the path clear of the
    // brass lamps at x = ±4.16 and ±8.36, even if the player starts beside one.
    const x=Math.sign(p.x)*Math.min(6.6,Math.abs(p.x));
    const landing=Math.abs(x)>4.16?Math.max(5.15,Math.abs(x)):Math.min(3.12,Math.abs(x));
    const step=new Vector3(Math.sign(x)*landing,0,1.41);
    step.next=new Vector3(step.x,0,3.53);
    return step;
  }
  return new Vector3(clamp(p.x*.76,-6.2,6.2),0,clamp(p.z-5,-7.6,-1.65));
}

// All peers derive the water level from the same bounded XZ samples.
// Neither elevation nor splash strength comes from the network.
export function waterActor(root,speed,t,dt,floating=false,phase){
  const d=root.userData,p=root.position,depth=waterDepth(p);
  if(!depth){
    if(d.swim){p.y=0;d.swim=null;d.swimming=false}
    return;
  }
  const s=d.swim??={phase:(Number(d.bearNumber)||0)%17,pace:0,depth:0,impact:0};
  const rate=Math.min(1,Math.max(0,speed)/1.54);
  s.pace+=(rate-s.pace)*(1-Math.exp(-8*dt));
  s.phase=phase??s.phase+dt*(2.36+3.35*s.pace+.55*Math.max(0,speed-1.54));
  s.impact=+(depth>=.47&&s.depth<.47&&speed>.22);
  if(s.splash){
    s.splash=false;s.impact=1;s.splashTime=t;
  }
  s.sweep=Math.max(0,1-(t-(s.splashTime??-2))/.63);
  s.depth=depth;s.floating=floating;s.speed=speed;
  d.swimming=true;
  const roll=.023*sin(t*2.8+p.x*.57)+.018*sin(t*2.23+p.z);
  p.y=depth*((floating?-.62:-.815)+roll+.036*s.pace*sin(2*s.phase-.56));
  return s;
}
export function splash(root,t){
  const s=root.userData.swim;
  if(!s||s.depth<.25||t-(s.splashTime??-2)<.78)return false;
  s.splash=true;return true;
}
export function dryActor(root){
  if(!root.userData.swim)return;
  root.userData.swimming=false;root.userData.swim=null;
  root.position.y=0;
}
const down=new Vector3(0,-1,0),direction=new Vector3(),inverse=new Quaternion(),turn=new Quaternion();

// The prop hand on land is permanently bent at the elbow. For swimming,
// mirror the bear's free sleeve and paw, sharing its own cloth and mesh data.
export function aquaticPose(body,head,arms,legs,shoes){
  let free;
  return data=>{
    const s=data.swim;
    if(!s){
      if(free){free.visible=false;arms[1].visible=true}
      return;
    }
    if(!free){
      free=arms[0].clone();
      free.position.x=-arms[0].position.x;
      free.scale.x=-1;free.name='Swimming paw';body.add(free);
    }
    arms[1].visible=false;free.visible=true;
    const {depth,phase,pace}=s,d=depth,move=s.floating?0:pace;
    const lean=d*(s.floating?-.23:.055+move*.49);
    body.position.y+=d*(.05+move*.052);
    const burst=sin(PI*s.sweep);
    body.rotation.x+=lean+.16*burst;
    body.rotation.z+=d*(.038+.104*move)*sin(phase);
    body.rotation.y+=d*.116*move*cos(phase);
    head.rotation.x-=lean*.98;head.rotation.z-=body.rotation.z*.56;
    head.rotation.y-=.11*move*sin(phase);
    inverse.copy(body.quaternion).invert();
    for(let i=0;i<2;i++){
      const side=i?1:-1,a=phase+(i?0:PI),arm=i?free:arms[0];
      const scull=sin(a),pull=cos(a);
      // The paw enters at a=0, pushes back under the surface and recovers.
      direction.set(side*(.79-.25*move*pull+.09*scull),
        s.floating?-.15:-.21-.18*scull-move*(.48*scull+.11),
        .16+.24*pull+move*(.57*pull-.12)).normalize().applyQuaternion(inverse);
      // Leave one paw free for a deliberate wave, shared high five or photo.
      if(s.sweep>0)direction.y+=1.4*burst;
      if(i||!data.pose||move>.2||s.sweep>0){
        if(i)arm.quaternion.copy(arms[0].quaternion);
        arm.quaternion.slerp(turn.setFromUnitVectors(down,direction.normalize()),d);
      }
      const ankle=shoes[i],leg=legs[i],kick=sin(2*phase+side*1.57);
      const back=(s.floating?-.24:.13+.36*move)+.11*kick;
      ankle.position.z+=(.018-back-ankle.position.z)*d;
      ankle.position.y+=d*(.075+.18*move+.075*kick);
      const dy=body.position.y-.21-ankle.position.y;
      leg.position.set(ankle.position.x,(body.position.y-.21+ankle.position.y)*.5,ankle.position.z*.5);
      leg.rotation.x=-Math.atan2(ankle.position.z,dy);leg.scale.y=Math.hypot(dy,ankle.position.z)/.354;
      ankle.rotation.x=d*(.28+.34*kick);
    }
  };
}
