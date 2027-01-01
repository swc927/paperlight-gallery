import {roomTracks} from './room-tracks.js';
import {sharedStage,readStage,areaKey,skies,prints} from './shared-stage.js';
import {bayFor,placements,salons} from './arcade-plan.js';
import {planWall} from './print-plan.js';
import {showDuration} from './show-kinds.js';
import {durations} from './social-actions.js';
import {words as w} from './social-menu.js';

const skyLabels={
  clear:['Clear','晴天','晴天'],rain:['Rain','下雨','下雨'],snow:['Snow','下雪','下雪'],
  day:['Day','白天','白天'],night:['Night','夜晚','夜晚']
};
const marker=(key,value)=>{
  const data=document.body.dataset;
  if(data[key]===value)return;
  if(value)data[key]=value;else delete data[key];
};
const storage='paperlight.sky';
function savedSky(){
  try{const n=Number(localStorage.getItem(storage));if(Number.isInteger(n)&&n>=0&&n<6)return n}catch{}
  return 0;
}

// The host sends heading and head tilt, while the solo route may be looking
// at a different print. Resolve only a real hanging in the reader's own bay.
const bays=salons.map(({first,count})=>placements.slice(first,first+count));
export function sharedReading(count){
  let theatre;
  return function read(row,key){
    const {x,z,yaw,speed,flag,lookX,lookY,tilt}=row;
    const pose=row.visit??={};
    pose.lookX=lookX;pose.lookY=lookY;pose.tilt=tilt;
    pose.phase=speed?'walk':'turn';pose.target=null;pose.frame=-1;
    if(speed||flag||row.turning||tilt<=0||key< -1)return pose;
    if(key===-1&&!theatre){
      theatre=prints.concat(planWall(count).slots.map(({x,y},i)=>({
        i:prints.length+i,point:{x,y,z:9.78}
      })));
    }
    const frames=key===-1?theatre:bays[bayFor(row)];
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    // Allow for centimetre rounding and the theatre's small vertical scan.
    let best=key===-1?.062:.018;
    for(const {point,i} of frames){
      const a=point.x-x,b=point.z-z,depth=a*dx+b*dz;
      // A pivot towards the far wall may momentarily line up with a tile.
      if(depth<=0||depth>8.5||Math.abs(a*dz-b*dx)>.014*depth)continue;
      const error=Math.abs(tilt-Math.atan2(point.y-1.4,depth));
      if(error<best){
        best=error;pose.target=point;pose.frame=i;pose.phase='view';
      }
    }
    return pose;
  };
}

// The leader simulates occupied areas without rendering distant rooms.
// Everyone draws the same timestamped path, including the leader.
export function roomLife({bears,visit,invites,tune,weather}){
  const ids=new Map(bears.map((b,i)=>[b.number,i])),roots=new Map(),tracks=roomTracks();
  const reading=sharedReading(bears.length);
  const clock=()=>performance.now()/1000;
  let sky=savedSky(),sample,latest,received=0,offer,answered,companion,solo=[],localSky=sky;
  const fresh=()=>sample&&clock()-received<2;
  function skySet(value){
    if(sky===value)return;
    sky=value;applySky();
  }
  function applySky(){
    const key=skies[sky%3],day=sky>=3;
    weather(key,day);
    marker('weather',key);marker('daytime',day?'day':'night');
    for(const b of document.querySelectorAll('[data-climate]')){
      const on=[key,day?'day':'night'].includes(b.dataset.climate);
      b.classList.toggle('lit',on);
      b.setAttribute('aria-pressed',String(on));
    }
  }
  function menu(){
    const row=keys=>'<div class="skyOptions">'+keys.map(k=>'<button type="button" data-climate="'+k+'">'+w(...skyLabels[k])+'</button>').join('')+'</div>';
    return '<div data-no-translate id="climate"><h3>'+w('Rooftop sky','天台天气','天台天氣')+'</h3>'+
      row(skies)+row(['day','night'])+'<p>'+ (visit.active?
        w('Everyone in this room shares the rooftop sky.','房间内的朋友会看到相同的天台天气。','房間內的朋友會看到相同的天台天氣。'):
        w('Visit the infinity pool to see the weather.','到无边泳池看天气变化。','到無邊泳池看天氣變化。'))+'</p></div>';
  }
  function bind(){
    applySky();
    for(const b of document.querySelectorAll('[data-climate]'))b.onclick=()=>{
      const k=b.dataset.climate;
      const day=skies.includes(k)?sky>=3:k==='day',weather=skies.includes(k)?k:skies[sky%3];
      const value=skies.indexOf(weather)+(day?3:0);
      if(visit.active){if(visit.signal({op:'sky',day,weather}))skySet(value)}
      else{
        localSky=value;
        try{localStorage.setItem(storage,String(value))}catch{}
        skySet(value);
      }
    };
  }
  function receive(data,me,latency){
    if(!me)return;
    const next=readStage(data,bears,areaKey(me));
    if(!next)return;
    received=clock();latest=next;skySet(next.sky);
    tracks.add(next,received,latency);
  }
  function frame(){
    if(!latest)return;
    sample=tracks.draw(clock());
    if(sample.offer?.seq!==answered)answered=null;
  }
  function radio(channel){
    if(!fresh()||sample.key<0)return;
    const key=channel==='entrance'?0:channel;
    const area=key===sample.key?sample:sample.arches?.find(view=>view.key===key);
    const call=area?.calls?.find(c=>channel==='entrance'?c[0]<0:c[0]>0);
    if(call)return {id:call[0],age:(call[1]-sample.time)/1000+tracks.time};
  }
  function stopOffer(){
    if(offer)invites.hide();
    offer=companion=null;
  }
  function reset(){
    stopOffer();latest=sample=answered=null;solo=[];tracks.clear();roots.clear();
    marker('visitorShow');marker('visitorPlayer');marker('visitorSource');
    skySet(localSky);
  }
  function answer(yes){
    if(!offer)return;
    const {seq,kind,variant}=offer;
    if(!visit.signal({op:'answer',seq,yes}))return;
    answered=seq;
    if(yes&&kind==='radio')tune(variant);
    stopOffer();
  }
  function animate(people,dt,key){
    if(!sample||sample.key!==key)return;
    for(const g of people){
      const row=tracks.actor(g.bear);
      g.offstage=key>=0&&!!sample.arches&&!row;
      if(!row){if(g.encounter?.shared)delete g.encounter;g.stride=null;continue}
      const {x,z,yaw,speed,flag}=row;
      g.root.position.x=x;g.root.position.z=z;
      g.root.rotation.y=yaw;g.speed=speed;g.stride=row.stride;
      if(g.visit)g.visit=reading(row,key);
      if(flag)g.encounter={shared:true,pose:flag===2?'wave':'',skate:flag===3};
      else if(g.encounter?.shared)delete g.encounter;
    }
  }
  // A moving player should see the same detour as their friend. Steer the
  // local input around the shared bodies instead of pushing an NPC off route.
  function obstacles(p,key,range=2.4){
    const result=[];
    if(!fresh()||sample.key!==key)return result;
    function add(point,space){
      if(point&&Math.abs(point.x-p.x)<range&&Math.abs(point.z-p.z)<range)
        result.push({x:point.x,z:point.z,space});
    }
    for(const q of sample.guards||[])add(tracks.patrol(q[0]),1.06);
    for(const q of sample.people)add(tracks.actor(q[0]),1.06);
    for(const q of sample.swim||[])add(tracks.swimmer(q[0]),1.12);
    return result;
  }
  function prompt(me,enabled){
    const o=enabled&&fresh()&&sample.offer;
    if(!o||o.to!==me.bear||o.seq===answered||invites.mode!=='lively')return stopOffer();
    if(offer?.seq!==o.seq)invites.show(o);
    offer=o;invites.tick((o.left-(clock()-received)*1000)/8000);
  }
  function show(root,part){
    const bear=ids.get(root.userData.bearNumber);
    if(bear==null)return;
    if(visit.active)return visit.signal({op:'show',bear,part});
    solo=solo.filter(s=>s.bear!==bear&&clock()-s.start<showDuration).slice(-3);
    solo.push({bear,part,start:clock()});
  }
  function layers(scene,self,key,actions,enabled=true){
    const online=visit.active,now=clock(),delta=sample?tracks.time-sample.time/1000:0;
    const data=online&&fresh()&&key===sample.key?sample:null;
    const rooms=data?[...(data.arches||[]),data]:[];
    const acts=enabled&&invites.mode!=='quiet'?rooms.flatMap(r=>r.acts):[];
    const shows=online?rooms.flatMap(r=>r.shows):solo;
    let pair,partner,source,player,shown;
    companion=null;
    if(acts.length||shows.length||offer){
      roots.clear();
      for(const r of scene.children)if(r.visible&&r.userData.collection)roots.set(ids.get(r.userData.bearNumber),r);
      if(self)roots.set(ids.get(self.userData.bearNumber),self);
      if(offer)companion=roots.get(offer.i)?.position;
      for(const a of acts){
        const from=roots.get(a.from),to=roots.get(a.to);
        const age=a.age/1000+delta,duration=a.kind==='skate'?4.6:durations[a.kind];
        if(!from||!to||age>=duration||from.userData.swimming||to.userData.swimming)continue;
        if(a.kind!=='skate'&&Math.hypot(to.position.x-from.position.x,to.position.z-from.position.z)>4.4)continue;
        const target=visit.rows.find(r=>r.bear===a.to);
        if(target){
          if(target.action||target.bear===visit.mine()?.bear&&invites.mode!=='lively')continue;
          player=bears[target.bear].number;partner=a.kind;
          if(to===self)companion=from.position;
        }else{pair=a.kind;source=bears[a.from].number}
        actions.push({source:from,target:to,age,duration,kind:a.kind,variant:a.v,ambient:true});
      }
      for(const s of shows){
        const root=roots.get(s.bear),age=online?s.age/1000+delta:now-s.start;
        if(!root||age>=showDuration)continue;
        actions.push({source:root,kind:'show',part:s.part,age,duration:showDuration,variant:s.bear%4});
        shown=bears[s.bear].number+'-'+s.part;
      }
      if(!online&&shows.length)solo=shows.filter(s=>now-s.start<showDuration);
    }
    marker('visitorShow',shown);
    if(online){
      marker('visitorPlay',partner);marker('visitorPair',pair);
      marker('visitorSource',source);marker('visitorPlayer',player);
    }
    return actions;
  }
  window.addEventListener('languagechange',()=>{
    const current=document.getElementById('climate');
    if(current){current.outerHTML=menu();bind()}
  });
  applySky();
  return {get day(){return sky>=3},get roster(){return visit.active?visit.rows:null},menu,bind,applySky,reset,receive,show,layers,animate,prompt,stopOffer,answer,frame,
    radio,call:id=>visit.signal({op:'call',id}),obstacles,
    patrol:tracks.patrol,actor:tracks.actor,
    swimmer:tracks.swimmer,
    controls:key=>!!sample&&sample.key===key,
    create:()=>sharedStage(bears,{sky,time:(latest?.time??0)/1000}),
    get time(){return fresh()?tracks.time:null},
    get companion(){return companion}};
}
