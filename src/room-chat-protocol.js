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

// Nicknames identify a seat only while connected. Empty uses the bear's name.
// Validate on both peers: a legacy or invalid sender still gets a normal tag.
export const nameLength=16;
export const nameError='Use up to 16 letters or numbers. Spaces, hyphens and underscores are OK.';
export function nickname(value){
  if(typeof value!=='string'||value.length>64)return null;
  const name=value.normalize('NFKC').replace(/ +/g,' ').trim();
  if(!name)return '';
  if(name.length>nameLength||/\p{Default_Ignorable_Code_Point}/u.test(name))return null;
  return /^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd} _-]*$/u.test(name)?name:null;
}
