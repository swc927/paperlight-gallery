import {durations} from './social-actions.js';
import {Vector3,Quaternion} from 'three';

// Free paw only. The other sleeve may be balancing a teapot or gripping a deck.
const {sin,cos,PI,min,max}=Math;
const down=new Vector3(0,-.39,.018).normalize();
const tip=new Vector3(0,-.39-.097-.065*1.76,.018+.069).normalize();
const aim=new Vector3(),rotation=new Quaternion();
const star=Array.from({length:6},(_,i)=>[sin(i*4*PI/5),cos(i*4*PI/5)]);
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c));
// Reuse the same five vertices to draw the player's fading fingertip trail.
export const starProgress=time=>min(5,max(0,(time-.64)*5/2.72));
export function starDirection(v,progress){
  const i=min(4,Math.floor(progress)),f=ease(progress-i),a=star[i],b=star[i+1];
  return v.set(.02+.31*(a[0]+(b[0]-a[0])*f),.11+.305*(a[1]+(b[1]-a[1])*f),.55);
}
const plain=node=>node;
const raise=(uniform,value)=>{uniform.value=max(uniform.value,value)};
const artSeconds=durations.appraise;

// For ambient viewers this is part of the normal joint update. For a player's
// temporary action the social layer saves each changed joint before posing it.
export function artGesture(rig,kind,time,at,hold=plain,express=raise){
  const w=pulse(time,0,.61,3.47,artSeconds);
  if(!w)return;
  const {u,root}=rig,body=hold(rig.body),head=hold(rig.head);
  const arm=hold(rig.arms[0]),paw=hold(rig.paws[0]),finger=hold(rig.pointer);
  const settle=pulse(time,.26,1,3.13,3.89);
  let point=0;
  // Look toward the work before lifting the paw. Keep both feet planted.
  const distance=at?Math.hypot(at.x-root.position.x,at.z-root.position.z):4;
  const slope=at?Math.atan2(at.y-1.25*root.scale.y,distance):.28;
  head.rotation.x+=(-min(.38,.78*slope)-head.rotation.x)*w;
  head.rotation.y*=1-w;
  switch(kind){
    case 0:{
      // A paw over the heart, then two appreciative nods. The second is smaller.
      const nod=pulse(time,.72,1.13,1.23,1.66)+.72*pulse(time,1.73,2.05,2.13,2.58);
      aim.set(.235,-.056+.035*nod,.345);
      body.rotation.x+=.143*nod;
      head.rotation.x+=.30*nod;
      head.rotation.z-=.15*settle;
      body.position.y-=.032*nod;
      express(u.smile,.99*w);express(u.blink,.87*nod);
      break;
    }
    case 1:{
      // Study the left and right sides from under the glasses, chin on paw.
      const scan=2*ease((time-1.15)/1.37)-1;
      aim.set(.206+.04*scan,.289,.418);
      body.position.z+=.122*settle;
      body.rotation.x+=.19*settle;
      head.rotation.x-=.119*settle;
      head.rotation.z+=.29*scan*settle;
      head.rotation.y+=.26*scan*settle;
      express(u.smile,.63*w);
      break;
    }
    case 2:{
      // Trace five joined strokes in front of the shoulder. Ease at the corners.
      starDirection(aim,starProgress(time));
      const x=(aim.x-.02)/.31,y=(aim.y-.11)/.305;
      head.rotation.y+=(-.22+.18*x)*w;
      head.rotation.x-=.13*y*w;
      body.rotation.z-=.034*x*w;
      point=w;
      express(u.smile,.92*w);
      break;
    }
    case 3:{
      // Invite a glance over the shoulder, then sweep up to the actual print.
      const invite=pulse(time,.09,.74,1.12,1.86);
      const reveal=ease((time-1.09)/1.08);
      // Shift away from the free paw so the silhouette reads from behind.
      body.rotation.z-=.19*reveal*w;
      body.rotation.y+=(-.65*invite+.21*reveal)*w;
      head.rotation.y-=.75*invite+.21*reveal*w;
      head.rotation.z+=.18*invite;
      head.rotation.x+=.14*invite;
      const sweep=-.46*(1-reveal);
      if(at){
        body.worldToLocal(aim.copy(at)).sub(arm.position).normalize().multiplyScalar(.58);
      }else aim.set(-.134,.18,.55);
      aim.x+=sweep;aim.y-=.31*(1-reveal);
      point=reveal*w;
      express(u.smile,.98*w);
      break;
    }
  }
  arm.quaternion.slerp(rotation.setFromUnitVectors(point?tip:down,aim.normalize()),w);
  paw.rotation.x*=1-w;paw.rotation.y*=1-w;
  finger.position.y=-.044-.053*point;
  finger.scale.y=1+.76*point;
}
