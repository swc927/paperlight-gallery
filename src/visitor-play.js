import {handheld,durations} from './social-actions.js';

// The walking systems own collision, speed and heading. Give them temporary
// destinations only. Every reservation refers to a specific live wardrobe.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const live=g=>g.rig?.root??g.root;
const ready=p=>live(p.g)===p.root&&p.root.visible&&!p.root.userData.swimming;
const wait=8;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

export function visitorPlay({bears,invites,tune,shared=false}){
  const ids=new Map(bears.map((b,i)=>[b.number,i]));
  const actions=[],recent=new Map();
  let pair,friend,space,clock=0,round=0,choice=0,next=.45,hello=4,idle=0;
  function release(group){
    if(!group)return;
    for(const p of group.people)delete p.g.encounter;
  }
  function bye(delay=22){
    if(friend)invites.hide();
    release(friend);friend=null;hello=clock+(shared?Math.min(delay,3):delay);
  }
  function clear(){
    if(!space)return;
    bye(4);release(pair);pair=null;space=null;actions.length=idle=0;
    next=clock+.45;
  }
  function accept(){
    if(friend?.phase!=='offer')return;
    friend.age=0;friend.phase='play';
    const goal=friend.people[0].g.encounter;
    goal.pose='';
    // Step alongside the newly visible player when leaving first person.
    if(friend.beside)Object.assign(goal,friend.beside);
    if(friend.kind==='radio')tune(friend.variant);
  }
  function choose(p){
    // Occasionally let a familiar bear show a second item.
    const kind=p.tool&&choice%6!==5?p.tool:choice%12>=6?'necklace':'bag';
    return {kind,variant:choice++%(kind==='radio'?3:4)};
  }
  function start(group,player){
    const [a,b]=group.people,who=player||b.root;
    group.phase=player?'offer':'play';group.age=0;
    a.g.encounter.look=player?group.anchor:who.position;
    if(b)b.g.encounter.look=a.root.position;
    if(player){
      a.g.encounter.pose='wave';
      invites.show({i:a.i,kind:group.kind,variant:group.variant});
    }
  }
  function perform(group,player){
    const [a,b]=group.people,{kind,variant,age}=group;
    const duration=kind==='skate'?4.6:durations[kind];
    if(age>=duration)return false;
    if(kind==='skate'){
      // Return to the route on wheels so the board actually rolls.
      a.g.encounter.skate=true;
      delete a.g.encounter.x;delete a.g.encounter.look;
    }
    actions.push({source:a.root,target:player||b.root,kind,variant,age,duration,ambient:true});
    return true;
  }
  function step({dt,area,player,guests,cast,center,yaw,aspect,seated,canInvite,moving,first=false}){
    const me=seated||player.position,roof=area==='deck';
    if(space!==area){clear();space=area}
    actions.length=0;clock+=dt;
    idle=moving?0:idle+dt;
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const point=(across,forward)=>{
      const p={x:me.x+cos*across-sin*forward,z:me.z-sin*across-cos*forward};
      if(center){
        const d=dist(p,center)||.001,s=clamp(d,4.2,8.24)/d;
        p.x=center.x+(p.x-center.x)*s;p.z=center.z+(p.z-center.z)*s;
      }else if(roof){
        p.x=clamp(p.x,-6.4,6.4);p.z=clamp(p.z,3.26,8.4);
      }
      return p;
    };
    // Scan only when casting a new role. No extra models or timers.
    function pick(goal,exclude,otherTool,serving=false){
      let best=Infinity,result;
      for(const g of [...guests,...cast]){
        const root=live(g);
        if(g===exclude||g.encounter||g.seated||!root.visible||root===player||
          !root.userData.collection||root.userData.swimming||root.userData.pose==='sitCoffee')continue;
        const p=root.position,i=ids.get(root.userData.bearNumber);
        if(i===undefined||center&&dist(center,p)>9||roof&&p.z<3||dist(me,p)>(seated?12:11))continue;
        const tool=handheld(bears[i]),tea=seated&&tool==='tea'&&invites.mode==='lively';
        if(tea&&!serving)continue;
        const d=dist(goal,p);
        if(d>(tea?13:roof?9:5.7))continue;
        const score=d+Math.max(0,(recent.get(i)||0)-clock)*.39+
          (tool===otherTool?2.5:0)+(tool==='skate'?1.2:0)-(tea?25:0);
        if(score<best){best=score;result={g,root,i,tool}}
      }
      return result;
    }
    function reserve(p,goal){
      p.g.encounter=goal;
      recent.set(p.i,clock+24);
    }
    if(!pair&&clock>=next&&!(roof&&first&&friend)){
      next=clock+.8;
      const small=aspect<.83,side=round%3===2?1:-1;
      const mid=first?0:side*(small?.82:2.12),depth=first?3.4:small?2.4:1.1;
      // Leave a free sightline on the opposite side for an invitation.
      const left=point(mid-.86,depth),right=point(mid+.86,depth);
      const a=pick(left),b=a&&pick(right,a.g,aspect<.83?'':a.tool);
      if(a&&b&&dist(left,right)>1.28&&Math.min(dist(me,left),dist(me,right))>1){
        reserve(a,left);reserve(b,right);round++;
        pair={people:[a,b],phase:'approach',age:0,...choose(a)};
      }
    }
    if(pair){
      const [a,b]=pair.people,d=dist(a.root.position,b.root.position);
      pair.age+=dt;
      let end=!ready(a)||!ready(b)||dist(me,a.root.position)>12;
      if(!end&&pair.phase==='approach'){
        const close=pair.people.every(p=>dist(p.root.position,p.g.encounter)<.7);
        if(d<2.65&&(close||pair.age>3.35))start(pair);
        else if(pair.age>5)end=true;
      }else if(!end){
        if(pair.kind!=='skate'&&d>3.6)end=true;
        else if(!perform(pair)){
          if(!pair.replied&&pair.kind!=='skate'){
            pair.people.reverse();pair.replied=true;
            Object.assign(pair,choose(b));start(pair);
          }else end=true;
        }
      }
      if(end){release(pair);pair=null;next=clock+10+round%4}
    }
    const open=canInvite&&invites.mode==='lively'&&!moving;
    if(!friend&&open&&idle>1.55&&clock>=hello&&!(first&&roof&&pair)){
      hello=clock+1.1;
      const spot=pair?.people[0].g.encounter;
      const right=spot?.x==null||(spot.x-me.x)*cos-(spot.z-me.z)*sin<0;
      let goal=first?point(right?.35:-.35,2.45):
        point((right?1:-1)*(aspect<.83?1.34:1.55),aspect<.83?.55:.4);
      if(seated&&center){
        const angle=Math.atan2(me.x-center.x,me.z-center.z)+.56;
        goal={x:center.x+Math.sin(angle)*4.2,z:center.z+Math.cos(angle)*4.2};
      }
      const a=pick(goal,null,null,true);
      if(a&&dist(me,goal)>1&&dist(me,goal)<3.5){
        reserve(a,goal);
        friend={people:[a],phase:'approach',age:0,anchor:{x:me.x,z:me.z},...choose(a)};
        if(first)friend.beside=point(right?1.54:-1.54,.52);
        if(seated&&a.tool==='tea')friend.kind='tea';
      }
    }
    if(!friend)return;
    const a=friend.people[0],d=dist(me,a.root.position);
    friend.age+=dt;
    if(!open||!ready(a)||dist(me,friend.anchor)>.46)return bye(5);
    if(friend.phase==='approach'){
      if(d<2.86&&dist(a.root.position,a.g.encounter)<.82)start(friend,player);
      else if(friend.age>(friend.kind==='tea'?10:6.5))bye(2);
    }else if(friend.phase==='offer'){
      if(friend.age>=wait||d>3.3)return bye();
      invites.tick(1-friend.age/wait);
    }else{
      if(friend.kind!=='skate'&&d>3.45||!perform(friend,player))return bye();
      if(!seated){
        const delta=Math.atan2(a.root.position.x-me.x,a.root.position.z-me.z)-player.rotation.y;
        player.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*6);
      }
    }
  }
  return {actions,step,clear,accept,decline:()=>bye(32),greet:()=>{hello=clock+1.15},
    cancelVisit:()=>bye(2),get visiting(){return !!friend},
    get companion(){return friend&&friend.phase!=='approach'&&friend.people[0].root.position}
  };
}
