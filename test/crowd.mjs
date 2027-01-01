// PLAYER_URL=http://127.0.0.1:PORT/ node test/crowd.mjs [--webkit] [--room | --extended]
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const url=process.env.PLAYER_URL;
assert.ok(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname),'Use a local preview');
const origin=new URL(url).origin,engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
const faults=[];

function observe(shared){
  const dev=window.__THREE_DEVTOOLS__=new EventTarget();
  window.crowd=[];
  dev.addEventListener('observe',({detail:scene})=>{
    if(!scene.isScene)return;
    const draw=scene.onAfterRender;
    scene.onAfterRender=function(renderer,room,camera,...args){
      draw.call(this,renderer,room,camera,...args);
      const d=document.body.dataset;
      if(renderer.getRenderTarget()||d.level!=='salons'||d.ready!=='yes')return;
      const cast=[];
      for(const o of room.children){
        const {patrol,collection,spectator,bearNumber}=o.userData;
        if(!o.visible||!(patrol||collection))continue;
        const m=o.matrixWorld.elements,x=m[12],z=m[14];
        if(Math.abs(x+22)>11||Math.abs(z+11)>11)continue;
        const name=patrol?'G'+patrol:(spectator?'V':'P')+bearNumber;
        cast.push({id:o.id,name,x,z,fx:m[8],fz:m[10]});
      }
      const list=window.crowd,last=list.at(-1);
      if(shared&&!last&&cast.filter(a=>a.name.startsWith('P')).length<2)return;
      const t=performance.timeOrigin+performance.now(),dt=last?t-last.t:0;
      list.push({t,dt,elapsed:(last?.elapsed||0)+Math.min(dt,75),cast,action:d.visitorPair});
    };
  });
}

async function open(phone,link=url,other){
  assert.equal(new URL(link).origin,origin);
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,locale:phone?'zh-CN':'en-US',serviceWorkers:'block'});
  p.on('pageerror',e=>faults.push(e.name));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.routeWebSocket('**/*',ws=>ws.close());
  await p.addInitScript(observe,!!other);
  if(other){
    await p.exposeFunction('relay',msg=>{
      const target=other();
      if(target&&!target.isClosed())return target.evaluate(m=>window.receivePeer(m),msg);
    });
    await p.addInitScript(localLink);
  }
  await p.goto(link,{waitUntil:'domcontentloaded',timeout:90000});
  await p.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:60000});
  return p;
}

// Exercise the real host/guest protocol on two devices. Replace only the
// PeerJS transport, with no CDN, signalling server or external connection.
function localLink(){
  class Events extends EventTarget{
    on(type,fn){this.addEventListener(type,e=>fn(e.detail))}
    emit(type,detail){this.dispatchEvent(new CustomEvent(type,{detail}))}
  }
  class Channel extends Events{
    serialization='json';
    open=true;
    constructor(id){super();this.peer=id}
    send(data){window.relay({data})}
    close(){this.open=false}
  }
  window.Peer=class extends Events{
    constructor(id){
      super();this.id=id;
      window.receivePeer=msg=>{
        if(msg.join)this.emit('connection',this.channel=new Channel(msg.join));
        else this.channel.emit('data',msg.data);
      };
      queueMicrotask(()=>this.emit('open'));
    }
    connect(id){
      const channel=this.channel=new Channel(id);
      window.relay({join:this.id}).then(()=>channel.emit('open'));
      return channel;
    }
    destroy(){this.channel?.close()}
  };
  const append=Element.prototype.append;
  Element.prototype.append=function(...nodes){
    if(this===document.head&&nodes[0]?.src?.startsWith('https://cdn.jsdelivr.net/npm/peerjs@')){
      queueMicrotask(()=>nodes[0].onload());return;
    }
    return append.apply(this,nodes);
  };
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
async function report(p,label,shared=false){
  const frames=JSON.parse(await p.evaluate(()=>JSON.stringify(window.crowd)));
  const nearest={},back=new Map(),travel={};
  let flips=0,shaking='',stalls=0;
  let prev=new Map(),jump=0,jumper='',reverse=0,patrol=0,players=0;
  for(const {elapsed,dt,cast} of frames){
    if(cast.filter(a=>a.name[0]==='P').length===2)players++;
    for(const [i,a] of cast.entries()){
      for(let j=0;j<i;j++){
        const b=cast[j],d=distance(a,b),kind=[a.name[0],b.name[0]].sort().join('');
        if(!nearest[kind]||nearest[kind].d>d)nearest[kind]={d,who:a.name+'/'+b.name,elapsed};
      }
      const last=prev.get(a.id);
      if(!last||last.name!==a.name){back.delete(a.id);continue}
      const step=distance(a,last);
      // Rapid reversals were invisible to the old jump and reverse
      // checks. A bear can face each individual step and still vibrate.
      a.turn=Math.atan2(a.fx*last.fz-a.fz*last.fx,a.fx*last.fx+a.fz*last.fz);
      a.flips=Math.abs(a.turn)>.48&&Math.abs(last.turn)>.48&&a.turn*last.turn<0?(last.flips||0)+1:0;
      if(a.flips>flips){flips=a.flips;shaking=a.name+' @'+(elapsed/1000).toFixed(2)+'s'}
      // Also catch a walk cycle trapped in a tiny patch even when the
      // avatar's head is being smoothed. A quiet stop has no travel.
      const spot=last.spot||{x:last.x,z:last.z,ms:0,travel:0};
      if(distance(a,spot)<.12){
        spot.ms+=dt;spot.travel+=step;a.spot=spot;
        if(spot.ms>=650){
          if(spot.travel>.54)stalls++;
          a.spot=null;
        }
      }
      if(step>jump){jump=step;jumper=a.name+' @'+(elapsed/1000).toFixed(2)+'s'}
      if(a.name==='G1')patrol+=step;
      if(a.name[0]==='P')travel[a.name]=(travel[a.name]||0)+step;
      // Ignore tiny corrections and allow a short pivot on a reversal.
      const dot=a.fx*(a.x-last.x)+a.fz*(a.z-last.z);
      if(step>.0007&&dot<-.25*step){
        const run=back.get(a.id)||{d:0,t:0};
        run.d+=step;run.t+=dt;back.set(a.id,run);
        if(run.t>340)reverse=Math.max(reverse,run.d);
      }else back.delete(a.id);
    }
    prev=new Map(cast.map(a=>[a.id,a]));
  }
  const timing=frames.slice(1).map(f=>f.dt).sort((a,b)=>a-b);
  const ms=q=>timing[Math.floor(timing.length*q)].toFixed(1);
  const gaps=Object.values(nearest).map(({d,who,elapsed})=>who+' '+d.toFixed(3)+'m @'+(elapsed/1000).toFixed(2)+'s');
  console.log(engine.name(),label,frames.length,'frames, median/p95',ms(.5)+'/'+ms(.95)+'ms, max step',jump.toFixed(3),jumper,
    'reverse',reverse.toFixed(3),'rapid turns',flips,shaking,'stalls',stalls,'guard travel',patrol.toFixed(2),'m',gaps.join(', '));
  for(const kind of ['GP','GV','PV','VV',...(shared?['PP']:[])]){
    if(!nearest[kind])faults.push(label+' missing pair '+kind);
  }
  for(const {d,who} of Object.values(nearest))if(d<1.02)faults.push(label+' contact '+who+' '+d.toFixed(3));
  if(flips>=6||stalls)faults.push(label+' shaking or stalled '+shaking);
  if(jump>.45||reverse>.38)faults.push(label+' abrupt or backward step');
  if(shared){
    if(players<frames.length*.8||Object.keys(travel).length!==2)faults.push(label+' missing friend');
    if(Object.values(travel).some(d=>d<1))faults.push(label+' incomplete movement');
  }else if(patrol<1||!frames.some(f=>f.action==='cards'))faults.push(label+' missed patrol or card exchange');
  return frames;
}

// Align independent render clocks. Compare only frames where the same
// guard or player is visible on both screens, allowing for camera culling.
function compare(host,guest){
  const gaps={};
  let i=0;
  for(const {t,cast} of host){
    while(guest[i+1]&&Math.abs(guest[i+1].t-t)<Math.abs(guest[i].t-t))i++;
    if(Math.abs(guest[i].t-t)>50)continue;
    for(const a of cast)if(a.name[0]!=='V'){
      const b=guest[i].cast.find(o=>o.name===a.name);
      if(b)(gaps[a.name]??=[]).push(distance(a,b));
    }
  }
  for(const [name,values] of Object.entries(gaps)){
    const end=values.at(-1);
    if(name[0]==='P'&&end>.5)faults.push(name+' did not settle at the same position');
    values.sort((a,b)=>a-b);
    const q=f=>values[Math.floor((values.length-1)*f)].toFixed(3);
    console.log(name,values.length,'matched frames, median/p95/max/end across screens (m)',q(.5),q(.95),q(1),end.toFixed(3));
  }
}

async function together(){
  let a,b;
  a=await open(false,url,()=>b);
  await a.click('#skyBar [data-sky=friends]');await a.click('#hostVisit');
  b=await open(true,await a.locator('#inviteLink').inputValue(),()=>a);
  await b.tap('#joinVisit');await b.locator('#inviteLink').waitFor();
  await b.tap('#closeFriends');await a.click('#closeFriends');
  const both=fn=>Promise.all([a,b].map(fn));
  await both(p=>p.waitForFunction(()=>window.crowd.length>15));
  // At this entrance the guest arrives just left of the host. Try to
  // cross, then reverse through the crowd while both views are live.
  for(const keys of [['a','d'],['d','a']]){
    await both((p,i)=>p.keyboard.down(keys[i]));
    await a.waitForTimeout(1450);
    await both((p,i)=>p.keyboard.up(keys[i]));
  }
  await a.waitForTimeout(1500);
  compare(...await both((p,i)=>report(p,i?'guest':'host',true)));
}
try{
  // The first card trick finishes well before the blocked viewing
  // stops around 36 and 56 seconds. Cover both on release builds.
  const duration=process.argv.includes('--extended')?67000:8800;
  if(!process.argv.includes('--room'))for(const phone of [false,true]){
    const p=await open(phone);
    await p.waitForFunction(t=>window.crowd.at(-1)?.elapsed>=t,duration,{timeout:duration+30000});
    await report(p,phone?'mobile':'desktop');
    await p.close();
  }
  await together();
  assert.deepEqual(faults,[]);
}finally{await browser.close()}
