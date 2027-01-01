import {MathUtils,Vector3} from 'three';
import {arcadeSight} from './arcade-plan.js';

const {smoothstep}=MathUtils;
const silent=Object.freeze({lift:0,talk:0,listen:0});

// Half duplex. Keep the microphone up during the handover, with a short
// silence between transmissions. The entire exchange fits a patrol stop.
export function exchange(seconds,reply=false){
  if(seconds<=0||seconds>=3)return silent;
  const pulse=(a,b)=>smoothstep(seconds,a,a+.09)*(1-smoothstep(seconds,b-.09,b));
  const lift=smoothstep(seconds,0,.52)*(1-smoothstep(seconds,2.43,3));
  const call=pulse(.53,1.29),answer=pulse(1.42,2.42);
  return {lift,talk:reply?answer:call,listen:reply?call:answer};
}

export function entranceRadio(time,side){
  const cycle=Math.floor(time/16);
  return exchange((time-cycle*16-.68)*.87,Boolean((cycle+side)%2));
}

// A room tap names a handset. Only the host starts the exchange.
export function guardRadios(){
  const handsets=new Map(),calls=new Map(),point=new Vector3();
  function sample(root,channel,time,scheduled,shared){
    if(!handsets.has(root))handsets.set(root,{channel,radio:root.getObjectByName('Guard radio')});
    if(shared?.roster&&shared.radio){
      const call=shared.radio(channel);
      if(!call)return scheduled;
      if(call.age<3)return exchange(call.age,(root.userData.patrol??root.userData.handset)!==call.id);
      if(scheduled.lift&&call.age<6)return silent;
      return scheduled;
    }
    const call=calls.get(channel);
    if(!call)return scheduled;
    const age=time-call.start;
    if(age<3)return exchange(age,root!==call.caller);
    // Avoid jumping straight into the middle of an overlapping routine call.
    if(!scheduled.lift)calls.delete(channel);
    return silent;
  }
  function tap(ray,time,limit=12,shared){
    let target=null;
    for(const [root,{radio,channel}] of handsets){
      if(!radio||!root.visible||!root.parent?.visible)continue;
      point.set(0,.116,.09).applyMatrix4(radio.matrixWorld);
      const d=ray.origin.distanceTo(point);
      if(d>=limit||ray.distanceSqToPoint(point)>.24**2||!arcadeSight(ray.origin,point))continue;
      limit=d;target={root,channel};
    }
    if(!target)return false;
    const {root,channel}=target;
    if(!root.userData.radioLift){
      if(shared?.roster)shared.call(root.userData.patrol??root.userData.handset);
      else calls.set(channel,{start:time,caller:root});
    }
    return true;
  }
  return {sample,tap};
}
