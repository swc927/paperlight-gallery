import {clearSpace} from './crowd.js';
import {sampleYaw} from './walk-direction.js';
import {sharedStage,readStage,areaKey,skies} from './shared-stage.js';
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

// The leader sends a complete, replaceable sample five times a second. Idle
// scenes never create a renderer on the leader. All devices ease the same
// sample, including the host, and render only their own visible wardrobes.
export function roomLife({bears,visit,invites,tune,weather}){
  const ids=new Map(bears.map((b,i)=>[b.number,i])),roots=new Map(),positions=new Map();
  const clock=()=>performance.now()/1000;
  let sky=savedSky(),sample,received=0,offer,answered,companion,solo=[],localSky=sky;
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
  function receive(data,me){
    if(!me)return;
    const next=readStage(data,bears,areaKey(me));
    if(!next)return;
    if(next.offer?.seq!==answered)answered=null;
    received=clock();sample=next;skySet(next.sky);
    positions.clear();
    for(const p of sample.people)positions.set(p[0],p);
  }
  function stopOffer(){
    if(offer)invites.hide();
    offer=companion=null;
  }
  function reset(){
    stopOffer();sample=answered=null;solo=[];positions.clear();roots.clear();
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
  function animate(people,dt,key,players=[],limit){
    if(!fresh()||sample.key!==key)return;
    const blend=1-Math.exp(-dt*13),occupied=players.slice();
    for(const g of people){
      const row=positions.get(g.bear);
      if(!row){if(g.encounter?.shared)delete g.encounter;continue}
      const [,x,z,y,pace,flag]=row,p=g.root.position,r=g.root.rotation;
      const ox=p.x,oz=p.z,dx=x/100-p.x,dz=z/100-p.z;
      const k=dx*dx+dz*dz>2.25?1:blend;
      p.x+=dx*k;p.z+=dz*k;
      // Resolve after blending, in roster order, against the actual
      // local and remote bodies drawn this frame, never the packet itself.
      if(!g.seated){
        clearSpace(p,occupied,1.13,limit);
        occupied.push(p);
      }
      const delta=y/100-r.y;
      const idle=r.y+Math.atan2(Math.sin(delta),Math.cos(delta))*k;
      // A room sample can already be looking at a print while this browser
      // is still finishing the approach. Teleports have no walking phase.
      r.y=k===1?idle:sampleYaw(r.y,p.x-ox,p.z-oz,dt,idle,pace/100,Math.hypot(dx,dz));
      g.speed=k===1||!dt?0:Math.min(3,Math.hypot(p.x-ox,p.z-oz)/dt);
      if(g.visit)g.visit.phase=g.speed>.05?'walk':'view';
      if(flag){
        g.encounter={shared:true,pose:flag===2?'wave':'',skate:flag===3};
        if(g.visit)g.visit.lookX=g.visit.lookY=g.visit.tilt=0;
      }else if(g.encounter?.shared)delete g.encounter;
    }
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
    const online=visit.active,now=clock(),delta=Math.max(0,now-received);
    const data=online&&fresh()&&key===sample.key?sample:null;
    const acts=enabled&&invites.mode!=='quiet'&&data?data.acts:[];
    const shows=online?data?.shows||[]:solo;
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
  return {get day(){return sky>=3},get roster(){return visit.active?visit.rows:null},menu,bind,applySky,reset,receive,show,layers,animate,prompt,stopOffer,answer,
    controls:key=>!!fresh()&&sample.key===key,
    create:()=>sharedStage(bears,{sky,time:(sample?.time??0)/1000}),
    get time(){return fresh()?sample.time/1000+clock()-received:null},
    get companion(){return companion}};
}
