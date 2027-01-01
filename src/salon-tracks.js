import {serving,serviceSeconds} from './salon-service.js';
import {steer} from './crowd.js';
import {walkYaw} from './walk-direction.js';
import {wealthTrait} from './wealth.js';
import {handheld,durations} from './social-actions.js';

const {PI,sin,cos,atan2,hypot}=Math;
const clamp=t=>Math.min(1,Math.max(0,t));

// Leave space for the ropes and the settees. The inner visitors can study
// either end of the salon. The outer pair walk from diagonal to side frames.
const routes=[
  {side:-1,inner:true,offset:.39,period:23.2,pick:32},
  {side:1,inner:true,offset:.45,period:26.8,pick:41},
  {side:1,inner:false,offset:.74,period:16.7,pick:23},
  {side:-1,inner:false,offset:.13,period:19.8,pick:11}
];
const compact=/MICROPHONE|CARD|CASH|GOLD INGOT|ICE CREAM|TEAPOT|HAMBURGER|BASKETBALL/;
const frames=routes.map(({inner,side})=>inner?
  [{x:0,y:2.45,z:-6.1},{x:0,y:2.45,z:6.1}]:
  [{x:side*4.31,y:2.45,z:-4.31},{x:side*6.1,y:2.45,z:0}]);

export function salonReaders(bears,exclude=[]){
  const used=new Set(exclude.map(i=>bears[i]?.number));
  const result=[];
  for(const {pick} of routes){
    const choices=bears.filter(b=>wealthTrait(b)&&!used.has(b.number));
    if(!choices.length)break;
    const spec=choices.find(b=>b.seed===1+pick*67)??choices.find(b=>compact.test(b.traits.Accessories))??choices[0];
    result.push(spec);used.add(spec.number);
  }
  return result;
}

export function salonPose(i,elapsed){
  const {side,inner,offset,period}=routes[i];
  const phase=(offset+elapsed/period)%1,back=phase>=.5;
  const t=(phase%0.5)*2,progress=clamp((t-.38)/.53);
  // Ease in and out at the end of each stride. The long central aisle
  // curves slightly, so the two directions have different silhouettes.
  const ease=progress*progress*(3-2*progress),u=back?1-ease:ease;
  const x=side*(inner?1.69-.60*u-.15*sin(PI*u):3.43+.19*u+.10*sin(PI*u));
  const z=inner?-3.8+4.04*u:-2.90+2.63*u;
  const travel=atan2(side*(inner?-.60-.15*PI*cos(PI*u):.19+.10*PI*cos(PI*u)),inner?4.04:2.63)+(back?PI:0);
  const target=frames[i][(progress<.5)===back?1:0];
  const looking=atan2(target.x-x,target.z-z);
  const stride=clamp(Math.min((t-.27)/.14,(1-t)/.11));
  const weight=stride*stride*(3-2*stride);
  const yaw=looking+atan2(sin(travel-looking),cos(travel-looking))*weight;
  // Alternate between raising a snack and studying the picture. Conclude
  // each reaction before the pivot away from the wall.
  const stop=Math.floor(2*(offset+elapsed/period))+i;
  const artAge=stop%2?-1:(t-.015)/.25*serviceSeconds;
  return {x,z,yaw,attention:1-weight,target,artAge,artStyle:(Math.floor(stop/2)+i)%4};
}

// Take turns tasting the cart refreshments during a stop, never while
// detouring around a player. Use the route clock, independent of the camera.
export function readerServing(i,clock){
  const {offset,period}=routes[i];
  const stop=2*(offset+clock/period);
  const turn=Math.floor(stop);
  // Finish before the reader pivots into the next aisle.
  const progress=(stop-turn)/.33;
  if((turn+i)%2===0)return 0;
  return serving(Math.floor((turn+i)/2)%2?'macaron':'champagne',progress*serviceSeconds);
}

// The same obstacle coordinates place the furniture in the renderer and
// constrain the room host, even when the host stays on another floor.
export const salonRadius=6.4;
export const salonFurniture=[-1,1].map(side=>({
  side,
  seat:{x:side*3.25,z:2.11,w:.82,d:1.46},
  cart:{x:side*2.18,z:1.67,w:.49,d:.78},
  plant:{x:side*4.76,z:-1.61,w:.57,d:.57}
}));
const obstacles=salonFurniture.flatMap(({seat,cart,plant})=>[seat,cart,plant]);
const walls=Array.from({length:8},(_,i)=>({x:sin(PI*i/4),z:cos(PI*i/4)}));
export function salonConstrain(p){
  for(const b of obstacles){
    const dx=p.x-b.x,dz=p.z-b.z;
    const x=b.w-Math.abs(dx),z=b.d-Math.abs(dz);
    if(x>0&&z>0){
      if(x<z)p.x+=x*(Math.sign(dx)||1);else p.z+=z*(Math.sign(dz)||1);
    }
  }
  for(const {x,z} of walls){
    const d=p.x*x+p.z*z-(salonRadius-1.32);
    if(d>0){p.x-=d*x;p.z-=d*z}
  }
}

// The two inner readers dwell for seven seconds before each return trip.
// Props and response cues use this same room clock on every device.
export function salonClock(i,time){
  if(i>=2)return time*.64;
  const lap=Math.floor(time/42)+Math.max(0,time%42-7)/35;
  return routes[i].period*(lap+.5-routes[i].offset);
}

export function salonMeeting(people,time){
  if(people.length<2)return;
  const cycle=Math.floor(time/42),age=time%42-1;
  const source=people[cycle%2],target=people[1-cycle%2];
  const tool=handheld(source.spec);
  const kind=tool&&tool!=='skate'&&cycle%3!==2?tool:cycle%2?'necklace':'bag';
  if(age>=durations[kind])return;
  return {source,target,kind,age,duration:durations[kind],variant:cycle%(kind==='radio'?3:4)};
}

// Solo walkers and the single multiplayer simulation share all detours.
export function walkSalon(person,i,goal,positions,players,other,dt,constrain){
  const p=person.p;
  const others=positions.filter(q=>q!==p);
  // Start bending the route before meeting a stationary guest. Aim at
  // the open aisle between the inner and outer lanes in a head-on tie.
  const {side,inner}=routes[i];
  let closest=Infinity,bend=0;
  for(const q of players){
    others.push(q);
    const dx=side*(goal.x-q.x),dz=Math.abs(goal.z-q.z);
    if(Math.abs(dx)>=1.13||dz>=1.85||q.z>(inner?1.34:.83))continue;
    const distance=dx*dx+dz*dz;
    if(distance>=closest)continue;
    closest=distance;
    const t=clamp((1.85-dz)/1.45);
    const pass=side*q.x<(inner?1.69:3.43)?1:-1;
    bend=side*(pass*1.13-dx)*t*t*(3-2*t);
  }
  goal.x+=bend;
  const destination={x:goal.x,z:goal.z};
  // Keep the original route clock, including the shared performance
  // timing. Limit how fast a displaced visitor returns to the route.
  if(person.placed){
    const dx=goal.x-p.x,dz=goal.z-p.z,d=hypot(dx,dz),limit=1.23*dt;
    if(d>limit){goal.x=p.x+dx*limit/d;goal.z=p.z+dz*limit/d}
  }
  const {x,z,yaw}=steer(goal,p,others,1.1,dt,constrain,destination);
  person.placed=true;

  const stepX=x-p.x,stepZ=z-p.z,speed=dt>0?hypot(stepX,stepZ)/dt:0;
  p.x=x;p.z=z;
  const diff=(other?atan2(other.x-x,other.z-z):yaw)-person.yaw;
  const idle=person.yaw+Math.max(-4.6*dt,Math.min(4.6*dt,atan2(sin(diff),cos(diff))));
  person.yaw=speed>3?yaw:walkYaw(person.yaw,stepX,stepZ,dt,idle);
  person.speed=speed>3?0:speed;
}

const pack=n=>Math.round(n*100);
export function salonTracks(bears,rows){
  const people=salonReaders(bears,rows.map(r=>r.bear)).map((spec,i)=>{
    const {x,z,yaw}=salonPose(i,0);
    return {spec,id:bears.indexOf(spec),p:{x,z},yaw,speed:0,stride:0};
  });
  const positions=people.map(person=>person.p);
  function step(time,dt,peers){
    const players=peers.filter(r=>r.privateSalon&&r.salon).map(r=>r.salon);
    const play=salonMeeting(people,time);
    for(const [i,person] of people.entries()){
      const other=person===play?.source?play.target.p:person===play?.target?play.source.p:null;
      const pose=salonPose(i,salonClock(i,time));
      walkSalon(person,i,pose,positions,players,other,dt,salonConstrain);
      person.stride+=person.speed*dt;
    }
  }
  function packet(){
    // Head tilt and gaze are already determined by the route and room time.
    return people.map(({id,p,yaw,speed,stride})=>[id,pack(p.x),pack(p.z),
      pack(atan2(sin(yaw),cos(yaw))),pack(speed),0,pack(stride),0,0,0]);
  }
  return {step,packet};
}
