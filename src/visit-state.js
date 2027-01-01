import {arcadeWidth,arcadeLength} from './arcade-plan.js';
import {validServing} from './salon-service.js';
import {propPose} from './social-actions.js';
export const capacity=12;
import {exhibitCount as bearCount} from './edition.js';
const turn=2*Math.PI;
const validId=id=>typeof id==='string'&&/^[a-z0-9]{1,16}$/.test(id);
const validBear=bear=>Number.isInteger(bear)&&bear>=0&&bear<bearCount;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const fields=['x','z','yaw','speed','wing'];

// Whitelist the motion fields. A move cannot change a guest's identity or bear.
export function pose(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||!fields.every(k=>Object.hasOwn(value,k)))return null;
  const {x,z,yaw,speed,wing}=value;
  if(!Number.isInteger(wing)||wing< -1||wing>8||![x,z,yaw,speed].every(Number.isFinite))return null;
  const [width,near,far]=wing===8?[15,-12,15]:wing===-1?[5.3,-6.4,6.4]:wing===6?[6.52,-8.4,9.6]:wing===7?[arcadeWidth,-arcadeLength,0]:[12,-96,0];
  let angle=yaw%turn;
  if(angle>Math.PI)angle-=turn;
  if(angle< -Math.PI)angle+=turn;
  const state={x:clamp(x,-width,width),z:clamp(z,near,far),yaw:angle||0,speed:clamp(speed,0,4.3),wing};
  // A sequence byte survives skipped packets. Older players omit it.
  const g=value.gesture;
  if(Object.hasOwn(value,'gesture')&&Number.isInteger(g)&&g>=0&&g<=255)state.gesture=g;
  if('y' in value)state.y=wing===7&&Number.isFinite(value.y)?clamp(value.y,0,3.34):0;
  if('pose' in value)state.pose=['wave','highfive','glasses','coffee','camera','cheer','sit','sitCoffee','sitTea','runway'].includes(value.pose)?value.pose:'';
  if('welcomes' in value)state.welcomes=value.welcomes===true;
  // Retain the outside pose for the return journey. A separate, bounded
  // floor pose cannot move a player in a different room.
  if('privateSalon' in value){
    const q=value.salon;
    state.privateSalon=value.privateSalon===true;
    state.salon=state.privateSalon&&q&&[q.x,q.z,q.yaw,q.speed].every(Number.isFinite)
      ?{x:clamp(q.x,-5.1,5.1),z:clamp(q.z,-5.1,5.1),yaw:q.yaw%turn,speed:clamp(q.speed,0,3.2)}:null;
    if(state.salon&&validServing(q.serve))state.salon.serve=q.serve;
  }
  if('view' in value)state.view=Number.isFinite(value.view)?value.view%turn:0;
  if('action' in value)state.action=propPose(value.action);
  if('round' in value){
    const r=value.round;
    state.round=r&&['seek','race'].includes(r.game)&&Number.isSafeInteger(r.start)&&Array.isArray(r.caught)?
      {game:r.game,start:r.start,caught:r.caught.slice(0,capacity).filter(validId)}:null;
    if(state.round?.game==='race'&&validBear(r.winner))state.round.winner=r.winner;
    state.points=Number.isInteger(value.points)?clamp(value.points,0,3):0;
    state.turn=Number.isSafeInteger(value.turn)?value.turn:0;
  }
  return state;
}

// Guests accept an entire valid roster or keep their last good view.
export function snapshot(value){
  if(!Array.isArray(value)||!value.length||value.length>capacity)return null;
  const rows=[],ids=new Set(),bears=new Set();
  for(const row of value){
    const p=pose(row);
    if(!p||!Object.hasOwn(row,'id')||!Object.hasOwn(row,'bear'))return null;
    const {id,bear}=row;
    if(!validId(id)||!validBear(bear)||ids.has(id)||bears.has(bear))return null;
    ids.add(id);bears.add(bear);
    rows.push({id,bear,...p});
  }
  return rows;
}

// The host resolves each claim synchronously. Only a new join can get a fallback.
export function visitState(admits=()=>true){
  const guests=new Map();
  function occupied(bear){
    for(const row of guests.values())if(row.bear===bear)return true;
    return false;
  }
  function add(id,preferredBear,startPose){
    const p=pose(startPose);
    if(!p||!validId(id)||!validBear(preferredBear)||guests.has(id)||guests.size>=capacity)return null;
    let bear=preferredBear;
    while(occupied(bear))bear=(bear+1)%bearCount;
    if(p.privateSalon&&!admits(bear))return null;
    const row={id,bear,...p};
    guests.set(id,row);
    return {...row};
  }
  function take(id,bear){
    const row=guests.get(id);
    if(!row||!validBear(bear)||(row.bear!==bear&&occupied(bear)))return false;
    if(row.privateSalon&&!admits(bear))return false;
    row.bear=bear;
    return true;
  }
  function move(id,value){
    const p=pose(value),row=guests.get(id);
    if(!p||!row||p.privateSalon&&!admits(row.bear))return false;
    if(p.privateSalon!==row.privateSalon)row.action=null;
    Object.assign(row,p);
    return true;
  }
  return {add,take,move,remove:id=>guests.delete(id),list:()=>Array.from(guests.values(),row=>({...row}))};
}
