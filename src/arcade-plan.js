import {exhibitCount,volume} from './edition.js';

// Add a full row beyond each 36-print boundary. Numbering snakes across
// the floor, so consecutive rooms share an arch, including each new row.
export const theatreReaders=11;
const names=['Sakura Court','Ink Studio','Sunroom','Reading Room','Lotus Garden','Clay Studio',
  'Tea Room','Blue Atelier','Moon Garden','Amber Court','Crane Studio','Jade Pavilion',
  'Pearl Garden','Maple Hall','Dusk Library','Silk Court','Indigo Room','Orchid Studio'];
const colors=[0xe698a9,0x729cb4,0xe6b456,0xca8064,0x57ad9b,0xd98965,0x96ad69,0x769bd4,0xb398db,
  0xe89c4e,0xa484be,0x3ea991,0xc49cab,0xd5745c,0x718fd3,0xbca263,0x6a76bf,0xd87da1];
const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
export function roomsFor(total){
  if(!Number.isInteger(total)||total<72||total>names.length*12)throw RangeError('Expected 72–216 salon displays');
  return Math.max(9,3*Math.ceil(total/36));
}
export const hangingCount=exhibitCount+volume.ids.length,bays=roomsFor(hangingCount);
export const arcadeWidth=33,arcadeLength=22*bays/3;
const cell=(col,row,rows)=>col<0||col>2||row<0||row>=rows?-1:row*3+(row%2?2-col:col);
export const bayFor=p=>cell(bound(Math.floor((p.x+33)/22),0,2),bound(Math.floor(-p.z/22),0,bays/3-1),bays/3);
export const mapOrder=Array.from({length:bays},(_,i)=>cell(i%3,Math.floor((bays-1-i)/3),bays/3));

// Cards have no avatars. Reserve the theatre and all six playable slots first.
export function readersFor(total,cast=total){
  const count=roomsFor(total);
  if(!Number.isInteger(cast)||cast<72||cast>total)throw RangeError('Invalid salon cast');
  return Math.min(8,Math.floor((cast-theatreReaders-6)/count));
}
// Use spare identities for pairs taking a slower, wider view of the art.
// Fill the entrance first, then neighbouring rooms as the collection grows.
export function salonReadersFor(total,cast=total){
  const base=readersFor(total,cast),rooms=roomsFor(total);
  const pairs=Math.floor((cast-theatreReaders-6-rooms*base)/2);
  return Array.from({length:rooms},(_,i)=>base+bound(2*pairs-4*i,0,4));
}

export function planSalons(total,cast=total){
  const rooms=roomsFor(total),readersPerRoom=readersFor(total,cast),placements=[],delta=total-10*rooms;
  const readers=salonReadersFor(total,cast);
  const salons=names.slice(0,rooms).map((name,i)=>{
    const row=Math.floor(i/3),col=row%2?2-i%3:i%3,x=22*(col-1),z=-11-22*row;
    // Keep eight works on the long walls. Replace corner windows with lightboxes
    // in opposite pairs, adjusting the last salons first as the collection changes.
    const count=10+Math.sign(delta)*Math.floor((Math.abs(delta)+i)/rooms);
    const first=placements.length,corners=(i%2?[3,7,1,5]:[1,5,3,7]).slice(0,count-8);
    const walls=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]].map(([dx,dz],j)=>{
      const diagonal=dx*dz!==0,s=diagonal?Math.SQRT1_2:1,offset=diagonal?8.5:11;
      const neighbor=diagonal?-1:cell(col+dx,row-dz,rooms/3);
      const slots=diagonal?Number(corners.includes(j)):2;
      return {x:x+dx*offset,z:z+dz*offset,nx:-dx*s,nz:-dz*s,width:diagonal?5*Math.SQRT2:12,door:neighbor>=0,neighbor,count:slots};
    });
    for(const w of walls)for(const u of w.count===2?[-4.2,4.2]:w.count===1?[0]:[]){
      const point={x:w.x+w.nx*.30+u*w.nz,y:2.25,z:w.z+w.nz*.30-u*w.nx};
      placements.push({i:placements.length,room:i,point,normal:{x:w.nx,y:0,z:w.nz}});
    }
    return {i,x,z,name,color:colors[i],walls,first,count,readers:readers[i]};
  });
  return {salons,placements,readersPerRoom};
}
export const {salons,placements,readersPerRoom}=planSalons(hangingCount,exhibitCount);
export function bayEntry(index){
  const room=salons[(index%bays+bays)%bays];
  return {x:room.x+1.26,z:room.z+5.65};
}
export function arcadeConstrain(p,r=.32){
  const room=salons[bayFor(p)];
  for(const w of room.walls){
    const x=p.x-w.x,z=p.z-w.z;
    if(w.door&&Math.abs(x*w.nz-z*w.nx)<2.30-r)continue;
    const offset=.34+r-x*w.nx-z*w.nz;
    if(offset>0){p.x+=offset*w.nx;p.z+=offset*w.nz}
  }
  const x=p.x-room.x,z=p.z-room.z,d=Math.hypot(x,z);
  if(d<3.08+r){
    p.x=room.x+(d?x/d:0)*(3.08+r);
    p.z=room.z+(d?z/d:1)*(3.08+r);
  }
  return p;
}
// Trace successive exits from convex rooms. A ray may continue only when it
// crosses the actual door. Camera and walking rays also avoid lounge furniture.
function trace(p,dx,dz,d,r,obstacles){
  let room=salons[bayFor(p)],start=0;
  for(let n=0;n<bays;n++){
    let hit=d,next=-1;
    for(const w of room.walls){
      const speed=-dx*w.nx-dz*w.nz;
      if(speed<1e-7)continue;
      const x=p.x-w.x,z=p.z-w.z,t=(x*w.nx+z*w.nz)/speed;
      const door=w.door&&Math.abs((x+dx*t)*w.nz-(z+dz*t)*w.nx)<2.30-r;
      const stop=door?t:t-r/speed;
      if(stop<hit){hit=Math.max(start,stop);next=door?w.neighbor:-1}
    }
    if(obstacles){
      const x=room.x-p.x,z=room.z-p.z,along=x*dx+z*dz;
      const h=(3.08+r)**2-(x*dz-z*dx)**2;
      if(h>0&&along>start){
        const entry=along-Math.sqrt(h);
        if(entry<hit)return Math.max(start,entry);
      }
    }
    if(next<0)return hit;
    room=salons[next];start=hit;
  }
  return start;
}
export function arcadeBoom(p,x,z,d){return Math.max(.1,trace(p,x,z,d,.22,true))}
export function arcadeSight(a,b,walking=false){
  const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z);
  return d<1e-6||trace(a,x/d,z/d,d,walking ? .32 : 0,walking)>=d-1e-5;
}

// A floor tap can see across a low sofa. Route around it on a small visibility
// graph with one ring per visible room and a waypoint in every open arch.
export function arcadePath(from,to){
  if(arcadeSight(from,to,true))return [to];
  const nodes=[from,to],origin=salons[bayFor(from)],end=salons[bayFor(to)];
  for(const room of salons){
    if(room.x<Math.min(origin.x,end.x)||room.x>Math.max(origin.x,end.x)||
       room.z<Math.min(origin.z,end.z)||room.z>Math.max(origin.z,end.z))continue;
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      nodes.push({x:room.x+4.5*Math.cos(a),z:room.z+4.5*Math.sin(a)});
    }
    for(const w of room.walls)if(w.door)nodes.push({x:w.x+w.nx,z:w.z+w.nz});
  }
  const cost=nodes.map(()=>Infinity),prev=[],open=new Set(nodes.keys());
  cost[0]=0;
  while(open.size){
    let k;
    for(const i of open)if(k===undefined||cost[i]<cost[k])k=i;
    if(!Number.isFinite(cost[k]))return [];
    if(k===1)break;
    open.delete(k);
    const a=nodes[k];
    for(const i of open){
      const b=nodes[i],total=cost[k]+Math.hypot(b.x-a.x,b.z-a.z);
      if(total<cost[i]&&arcadeSight(a,b,true)){cost[i]=total;prev[i]=k}
    }
  }
  const path=[];
  for(let k=1;k;k=prev[k])path.unshift(nodes[k]);
  return path;
}
