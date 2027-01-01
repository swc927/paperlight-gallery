import * as T from 'three';
import {makeBear} from './bear-rig.js';
import {steer} from './crowd.js';
import {walkYaw} from './walk-direction.js';
import {waterActor} from './swimming.js';

const {sin,cos,PI}=Math;
// Separate circuits leave an open entry lane from the photo compass.
const lanes=[
  [-4.38,-2.85,2.66,1.62,.59,.42],
  [0,-7.56,6.38,1.12,-.32,1.28],
  [4.7,-2.45,2.23,1.54,.62,2.04]
];
export function lane(i,time){
  if(i===3)return {x:1.18+.42*sin(.54*time),z:-4.68+.28*sin(.39*time),
    yaw:-.08+.38*sin(.47*time),speed:.12};
  const [x,z,rx,rz,f,offset]=lanes[i],u=f*time+offset;
  const dx=rx*f*cos(u),dz=-rz*f*sin(u);
  return {x:x+rx*sin(u),z:z+rz*cos(u),speed:Math.hypot(dx,dz),yaw:Math.atan2(dx,dz)};
}
// The 3D float catches both the pool rim and the warm deck key light.
function floatRing(){
  const geometry=new T.TorusGeometry(.614,.172,16,104);
  const uv=geometry.attributes.uv,colors=[],tint=new T.Color();
  for(let j=0;j<uv.count;j++){
    const u=uv.getX(j)*8%1;
    tint.setHex(u<.5?0xff4d67:u<.61?0xe7ac41:0xfff6db);
    colors.push(tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const ring=new T.Mesh(geometry,new T.MeshStandardMaterial({roughness:.26,metalness:.1,vertexColors:true}));
  ring.rotation.x=-PI/2;ring.name='Coral striped float';
  return ring;
}

// Reserve the same seats for a group regardless of which peer is looking.
// When a player selects a swimmer's identity, replace that swimmer alone.
export function poolRoster(count,reserved){
  const used=new Set(reserved);
  const seats=[2,17,8,10,7,36,21].map(n=>used.has(n)||n>=count?null:n);
  for(const n of seats)if(n!=null)used.add(n);
  return seats.map((id,i)=>{
    if(id!=null)return id;
    let n=(i*11+19)%count;
    while(used.has(n))n=(n+1)%count;
    used.add(n);return n;
  });
}
// These seats are fixed even when a distant model has not loaded yet.
export const deckSeats=[{x:-4.86,z:2.18},{x:12.68,z:-2.39},{x:-12.68,z:-6.17}];
function insideWater(p){
  p.x=T.MathUtils.clamp(p.x,-7.87,7.87);p.z=T.MathUtils.clamp(p.z,-8.92,.94);
}
export function swimStep(p,i,clock,dt,avoid,fresh){
  const path=lane(i,clock),goal={x:path.x,z:path.z};
  if(!fresh){
    const dx=path.x-p.x,dz=path.z-p.z;
    const k=Math.min(1-Math.exp(-dt*10),dt*2.7/(Math.hypot(dx,dz)||1));
    path.x=p.x+dx*k;path.z=p.z+dz*k;
  }
  steer(path,p,avoid,i===3?1.62:1.24,fresh?0:dt,insideWater,goal);
  return path;
}

export function poolCompany(scene,bears,studio){
  const seats=[],ring=floatRing();
  ring.visible=false;scene.add(ring);
  let ids=[],key='',clock=0;
  function release(i){
    if(seats[i])seats[i].dispose();
    seats[i]=null;
  }
  function leave(){
    seats.forEach((_,i)=>release(i));key='';ring.visible=false;
  }
  function step(t,dt,camera,low,cast,guests,me,group,sharedTime=null,rendered=[],shared=null){
    const reserved=guests.length?guests.map(g=>g.bear):cast;
    const next=reserved.join(',');
    if(next!==key){
      const available=poolRoster(bears.length,reserved);
      available.forEach((n,i)=>{if(ids[i]!==n)release(i)});
      ids=available;key=next;
    }
    clock=sharedTime??clock+dt;
    if(sharedTime!=null)t=sharedTime;
    const avoid=rendered.length?rendered.slice():[me];
    const eye=camera.position;
    let spawned=0;
    for(let i=0;i<ids.length;i++){
      if(!seats[i]){
        if(spawned>=(low?1:3))continue;
        const rig=seats[i]=makeBear(bears[ids[i]],studio);
        rig.root.userData.poolGuest=true;scene.add(rig.root);spawned++;
      }
      const rig=seats[i],root=rig.root,p=root.position;
      let speed=0;
      if(i<4){
        const fresh=!root.userData.swim;
        const track=shared?.swimmer(ids[i]);
        const path=track||swimStep(p,i,clock,dt,avoid,fresh);
        const dx=path.x-p.x,dz=path.z-p.z;
        speed=track||fresh||!dt?path.speed:Math.min(3,Math.hypot(dx,dz)/dt);
        root.rotation.y=track||fresh||i===3?path.yaw:walkYaw(root.rotation.y,dx,dz,dt,root.rotation.y);
        p.x=path.x;p.z=path.z;
        avoid.push(p);
        waterActor(root,speed,t,dt,i===3,track?.stride);
        if(i===3){
          ring.position.set(p.x,p.y+.674,p.z);
          ring.rotation.set(-PI/2+.039*sin(t*2),.025*cos(t*2.22),.21*sin(t*.53));
        }
      }else if(i===4){
        p.set(deckSeats[0].x,-.30,deckSeats[0].z);root.rotation.y=PI+.28;
        root.userData.pose='sitCoffee';
      }else{
        const side=i===5?1:-1;
        p.set(deckSeats[i-4].x,.21,deckSeats[i-4].z);root.rotation.y=-side*PI/2;
        root.userData.pose=i===5?'sitCoffee':'sit';
      }
      const d=(eye.x-p.x)**2+(eye.z-p.z)**2;
      root.visible=!group&&d>.7;
      if(i===3)ring.visible=root.visible;
      if(!root.visible)continue;
      // Keep near swimmers at the display rate. The far chairs barely move.
      const tick=Math.floor(t*(i<4?25:14));
      if(low&&d>100&&rig.lastTick===tick)continue;
      rig.lastTick=tick;rig.update(t,speed);
    }
  }
  return {step,leave};
}
