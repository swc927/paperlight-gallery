import {Vector3,Quaternion} from 'three';

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const pointWeight=t=>smooth(t/.42)*smooth((1.92-t)/.52);
const propWeight=t=>t>0&&t<1.7?Math.sin(Math.PI*t/1.7)**2:0;
// Shoulder to the tip of the extended finger, before posing the arm.
const down=new Vector3(0,-.39-.097-.065*1.76,.018+.069).normalize();

// A visitor stops, looks at the picture and alternates a gesture with the
// free paw and a trick with the other. Walking out of a pose lowers both.
export function collectionActions({root,head,body,arms,paws},seed){
  const arm=arms[0],hand=paws[0],finger=hand.getObjectByName('pointer');
  const target=new Vector3(),aim=new Vector3(),rotation=new Quaternion();
  const pose={play:0,age:0};
  let manual=-Infinity,indicate=false,watchStart=0,last=null,turn=seed;
  let reach=0,idleSince;
  function facing(at){
    const x=at.x-root.position.x,z=at.z-root.position.z,yaw=root.rotation.y;
    return x*Math.sin(yaw)+z*Math.cos(yaw)>.91*Math.hypot(x,z);
  }
  function point(t,at){
    if(!at||!Number.isFinite(at.y)||!facing(at))return false;
    target.copy(at);manual=t;indicate=true;
    return true;
  }
  function flourish(t){manual=t;indicate=false}
  function step(t,dt,acting,close,speaking,pace){
    const at=!close&&!speaking&&acting.phase==='view'&&acting.target;
    if(at!==last){
      // When entering a room its existing viewers are mid-visit.
      watchStart=last===null?t-(seed%17)*.16:t;
      last=at;
      if(at)turn++;
    }
    let age=t-manual,show=0,lift=0;
    if(close||speaking||pace>.03||acting.phase||age<1.92)idleSince=undefined;
    if(age>=0&&age<1.92){
      if(!indicate)show=propWeight(age);
      else if(facing(target))lift=pointWeight(age)*(1-pace);
    }else if(at&&facing(at)){
      const beat=t-watchStart-.04*(seed%11),span=2.26+.025*(seed%9);
      age=beat%span;
      if((turn+Math.floor(beat/span))%2)show=propWeight(age);
      else if(age>=0){target.copy(at);lift=pointWeight(age)}
    }else if(!close&&!speaking&&pace<=.03&&!acting.phase){
      idleSince??=t;
      age=(t-idleSince)%(8.4+.28*(seed%9))-3.8;
      show=.67*propWeight(age);
    }
    reach=Math.max(lift,reach-4*dt);
    pose.play=Math.max(show,pose.play-4*dt);
    if(show||!pose.play)pose.age=show?age:0;
    // Bring the shoulder forward for clearance under the cheek. Solve the
    // arm in body space, including a scaled actor in the smaller VVIP salon.
    if(reach>0){
      body.rotation.y+=.37*reach;
      head.rotation.y-=.37*reach;
      const direction=body.worldToLocal(aim.copy(target)).sub(arm.position).normalize();
      if(!at)head.rotation.x-=Math.min(.32,.57*direction.y)*reach;
      arm.quaternion.slerp(rotation.setFromUnitVectors(down,direction),reach);
      hand.rotation.x*=1-reach;
      hand.rotation.y*=1-reach;
    }
    // A prop flourish also turns the torso. Fade it out as the other paw
    // frames a photograph, so the follow-up turn cannot spoil the aim.
    const occupied=root.userData.perform?.(t,dt,acting,close,speaking,pace,at,watchStart,turn,t-manual<1.92)??0;
    pose.play*=1-occupied;
    finger.position.y=-.044-.053*reach*(1-occupied);
    finger.scale.y=1+.76*reach*(1-occupied);
    return pose;
  }
  return {point,flourish,step};
}
