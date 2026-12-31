import {exhibitCount} from './edition.js';

export const maxLength=240;
export function chatPayload(value){
  if(!value||typeof value.text!=='string'||value.text.length>maxLength)return null;
  const text=value.text.replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
  const {art}=value;
  if(art!=null){
    // Members share the same active playable collection. Never relay a supplied URL.
    if(!Number.isInteger(art)||art<0||art>=exhibitCount)return null;
    return {text,art};
  }
  return text?{text}:null;
}

// Apply the limit separately for every joined data channel, including the host.
export function chatLimit(){
  let times=[];
  return ()=>{
    const now=Date.now();
    times=times.filter(t=>now-t<5000);
    if(times.length>=5)return false;
    times.push(now);return true;
  };
}
