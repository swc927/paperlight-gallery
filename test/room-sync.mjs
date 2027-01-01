// PLAYER_URL=http://127.0.0.1:PORT/ node test/room-sync.mjs [--webkit] [--radio | --floors | --art | --chat]
// Measure rendered positions, independently of the protocol being tested.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const url=process.env.PLAYER_URL;
assert(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname),'Use a local preview');
const origin=new URL(url).origin,engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
const chat=process.argv.includes('--chat');
const faults=[],radio=process.argv.includes('--radio'),art=process.argv.includes('--art');

function observe({door,art}){
  const dev=window.__THREE_DEVTOOLS__=new EventTarget();
  window.track=[];window.bytes=0;
  dev.addEventListener('observe',({detail:scene})=>{
    if(!scene.isScene)return;
    const draw=scene.onAfterRender;
    scene.onAfterRender=function(renderer,room,camera,...args){
      draw.call(this,renderer,room,camera,...args);
      const d=document.body.dataset;
      if(renderer.getRenderTarget()||d.ready!=='yes')return;
      const vvip=room.children.some(o=>o.userData.salonMember==='self');
      if(!!document.querySelector('.gSalon')!==vvip)return;
      const level=vvip?'vvip':d.level;
      if(art){
        const stroke=room.getObjectByName('Social · stream');
        window.strokes=stroke?.visible?stroke.count:0;
        return;
      }
      const cast={};
      if(door)room.getObjectByName('VVIP · Sakura Court')?.traverseVisible(o=>{
        const {patrol,radioLift:lift,radioTalk:talk,radioListen:listen}=o.userData;
        if(lift===undefined||patrol)return;
        const radio=o.getObjectByName('Guard radio');
        const v=o.position.clone().set(0,.116,.09).applyMatrix4(radio.matrixWorld).project(camera);
        cast[o.position.x<0?'left':'right']={lift,talk,listen,sx:(1+v.x)*innerWidth/2,sy:(1-v.y)*innerHeight/2};
      });
      else for(const o of room.children){
        const {patrol,collection,spectator,bearNumber,pose}=o.userData;
        if(!o.visible||!(patrol||collection))continue;
        const m=o.matrixWorld.elements,x=m[12],z=m[14];
        if(level==='salons'&&(Math.abs(x+22)>11||Math.abs(z+11)>11))continue;
        const type=o.userData.poolGuest?(o.userData.swimming?'S':'L'):spectator?'V':'P';
        const name=patrol?'G'+patrol:type+bearNumber;
        cast[name]={x,z,yaw:Math.atan2(m[8],m[10]),pose,phase:o.userData.swim?.phase};
      }
      const t=performance.timeOrigin+performance.now();
      const trick=d.visitorPair&&d.visitorSource?d.visitorSource+'-'+d.visitorPair:'';
      window.track.push({t,cast,trick,level});
    };
  });
}

async function open(phone,link,other){
  assert.equal(new URL(link).origin,origin);
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,locale:phone?'zh-CN':'en-US',serviceWorkers:'block'});
  p.on('pageerror',e=>faults.push(e.name+' '+e.message.slice(0,150)+' '+e.stack?.split('\n').slice(0,3).map(l=>l.slice(-70)).join(' ')));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.routeWebSocket('**/*',ws=>ws.close());
  await p.addInitScript(observe,{door:radio,art});
  // Model 30 ms one way in addition to the page relay time.
  await p.exposeFunction('relay',msg=>{
    const target=other();
    if(target&&!target.isClosed())return target.evaluate(m=>{setTimeout(()=>window.receivePeer(m),30)},msg);
  });
  await p.addInitScript(localLink);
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
    send(data){
      if(data.type==='stage')window.bytes+=new TextEncoder().encode(JSON.stringify(data)).length;
      window.relay({data});
    }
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
const q=(values,f)=>values.slice().sort((a,b)=>a-b)[Math.floor(f*(values.length-1))]??Infinity;
const fmt=n=>n.toFixed(3);
const angleBetween=(x,y)=>Math.acos(Math.cos(x-y));

// Pair each desktop frame with its nearest touch frame on the same wall
// clock. Compare only common bodies, since each camera culls independently.
function compare(a,b,level){
  const matched={},tricks=new Set();
  let j=0,active=0,same=0,aligned=0,hidden=0;
  for(const f of a){
    while(b[j+1]&&Math.abs(b[j+1].t-f.t)<Math.abs(b[j].t-f.t))j++;
    const g=b[j];
    if(Math.abs(g.t-f.t)>35)continue;
    aligned++;
    if(f.trick||g.trick){
      const actor='V'+(f.trick||g.trick).split('-')[0];
      if(!f.cast[actor]||!g.cast[actor])hidden++;
      else{
        active++;
        if(f.trick===g.trick){same++;tricks.add(f.trick)}
      }
    }
    for(const [name,p] of Object.entries(f.cast)){
      const r=g.cast[name];
      if(!r)continue;
      const stats=matched[name]??={gap:[],angle:[],strokes:[],travel:0,poses:0,initial:0};
      stats.gap.push(distance(p,r));
      // The first clock echo may arrive during a quick pivot. Check the
      // position from frame one. While filling the buffer, also check the
      // guest turns through the same headings within 150 ms of the host.
      if(level==='salons'&&f.t-a[0].t<1000&&name[0]!=='P'){
        let best=angleBetween(p.yaw,r.yaw);
        for(let k=j+1;k<b.length&&b[k].t-f.t<=150;k++){
          const next=b[k].cast[name];
          if(next)best=Math.min(best,angleBetween(p.yaw,next.yaw));
        }
        stats.initial=Math.max(best,stats.initial);
      }else stats.angle.push(angleBetween(p.yaw,r.yaw));
      if(name[0]==='S')stats.strokes.push(angleBetween(p.phase,r.phase));
      if(stats.last)stats.travel+=distance(p,stats.last);
      stats.last=p;
      if(p.pose!==r.pose)stats.poses++;
    }
  }
  if(aligned<a.length*.9)faults.push(level+' unmatched clocks');
  if(active)console.log('Same visible performer and prop',...tricks,same+'/'+active,'camera culled',hidden);
  if((level!=='vvip'&&(!tricks.size||same<30))||same<active*.9)faults.push(level+' visitor actions differ');
  const seen={G:0,P:0,V:0,L:0,S:0};
  console.log('Bear, frames, travel/p95/max/end gap (m), p95 heading/initial peak (rad), pose mismatches, p95 stroke (rad)');
  for(const [name,{gap,angle,strokes,travel,poses,initial}] of Object.entries(matched)){
    if(gap.length<30)continue;
    const kind=name[0],p95=q(gap,.95),peak=q(gap,1),last=gap.at(-1);
    seen[kind]++;
    const heading=q(angle,.95);
    console.log(name,gap.length,...[travel,p95,peak,last,heading,initial].map(fmt),poses,strokes.length?fmt(q(strokes,.95)):'');
    // Player input is immediate locally. A remote player can trail while
    // walking, but must settle. NPCs must agree throughout the detour.
    if(kind==='P'){
      if((level==='salons'&&travel<1)||last>.2||p95>.65)faults.push(name+' failed to cross or settle');
    }else{
      if(p95>.18||peak>.36)faults.push(name+' paths differ');
      if(kind==='S'&&!(q(strokes,.95)<.56))faults.push(name+' stroke differs');
      if(initial>.72||(angle.length&&heading>.48)||poses>gap.length*.08)faults.push(name+' direction or pose differs');
    }
    if(kind==='G'&&travel<1)faults.push(name+' missed patrol');
  }
  if(level==='salons'&&seen.G<2)faults.push('missing patrols');
  if(level!=='roof'&&seen.P!==2)faults.push(level+' missing players');
  if(level==='roof'&&(seen.S!==4||seen.L!==3))faults.push('missing swimmers or sun loungers');
  if(seen.V<3)faults.push(level+' missing visitors');
}

async function reset(both){
  await both(p=>p.evaluate(()=>{window.track.length=0;window.bytes=0}));
}

async function crossing(a,both){
  await both(p=>p.waitForFunction(()=>Object.keys(window.track.at(-1)?.cast||{}).filter(n=>n[0]==='P').length===2));
  await reset(both);
  await a.waitForTimeout(300);
  for(const pair of [['a','d'],['d','a']]){
    await both((p,i)=>p.keyboard.down(pair[i]));
    await a.waitForTimeout(1450);
    await both((p,i)=>p.keyboard.up(pair[i]));
  }
  await a.waitForTimeout(9500);
  await report(both,'salons');
}
async function report(both,level){
  const traces=await both(p=>p.evaluate(()=>JSON.stringify(window.track)).then(JSON.parse));
  const [bytes]=await both(p=>p.evaluate(()=>window.bytes));
  assert.ok(traces.every(list=>list.length>70&&list.every(f=>f.level===level)));
  const elapsed=traces[0].at(-1).t-traces[0][0].t;
  console.log(level,'stage JSON bytes/s to guest',Math.round(1000*bytes/elapsed));
  for(const [i,frames] of traces.entries()){
    const dt=frames.slice(1).map((f,i)=>f.t-frames[i].t);
    console.log(engine.name(),i?'phone':'desktop',frames.length,'frames, median/p95 (ms)',fmt(q(dt,.5)),fmt(q(dt,.95)));
  }
  compare(...traces,level);
}
// Wait for the initial scheduled call to finish, then have the touch guest
// request a new radio exchange. Measure the actual caller and listener.
async function radios(a,b,both){
  await both(async (p,i)=>{
    const hit=s=>i?p.tap(s):p.click(s);
    await hit('#skyBar [data-sky=map]');await hit('#overlay [data-cmd=door]');
  });
  // Keep the other player clear of the handset in the narrow touch view.
  await a.keyboard.down('KeyA');await a.waitForTimeout(1150);await a.keyboard.up('KeyA');
  await both(p=>p.waitForFunction(()=>{
    const calls=window.track;
    return calls.some(f=>f.cast.left?.talk>.5||f.cast.left?.listen>.5)&&calls.at(-1)?.cast.left?.lift===0;
  },null,{timeout:24000}));
  await reset(both);
  await b.waitForTimeout(300);
  const [from,{sx,sy}]=await b.evaluate(()=>Object.entries(window.track.at(-1).cast)
    .sort(([,p],[,q])=>Math.abs(p.sx-innerWidth/2)-Math.abs(q.sx-innerWidth/2))[0]);
  const to=from==='left'?'right':'left';
  assert.ok(sx>0&&sx<390&&sy>0&&sy<844,'Handset is outside the phone screen');
  await b.touchscreen.tap(sx,sy);
  await b.waitForTimeout(3800);
  const calls=await both(p=>p.evaluate(([from,to])=>{
    const first=(who,other)=>window.track.find(f=>f.cast[who]?.talk>.5&&f.cast[other]?.listen>.5)?.t;
    return [first(from,to),first(to,from)];
  },[from,to]));
  for(const i of [1,0]){
    const [call,reply]=calls[i];
    assert.ok(call&&reply>call,(i?'guest':'host')+' missed tapped radio');
  }
  const timing=calls[0].map((t,i)=>Math.abs(t-calls[1][i]));
  console.log('Touch radio tap, call and reply gaps (ms)',...timing.map(fmt));
  assert.ok(Math.max(...timing)<180,'radio call timing diverged');
}

// Enter with different eligible bears. No checkout, wallet or public room.
async function trace(p,both,level){
  const hit=s=>p.locator(s).first().click();
  await hit(level==='vvip'?'#gProps':'#skyBar [data-sky=props]');
  await hit('[data-art-gesture="2"]');
  // Verify the actual five rendered strokes and their removal on each peer.
  await both(q=>q.waitForFunction(()=>window.strokes===5,null,{timeout:7000}));
  await both(q=>q.waitForFunction(()=>window.strokes===0,null,{timeout:4000}));
  console.log('PASS',level,'both players saw the five-point trace and release');
}

async function speak(a,b,both,level){
  const vvip=level==='vvip',text=vvip?'一起喝茶吗？':'<b>一起拍照吗？</b>';
  await b.tap('#chatToggle');
  await b.fill('#chatText',text);
  await b.tap('#chatSend');
  await b.tap('#chatHide');
  const layer=vvip?'#gLabels ':'#hud ';
  await both(async p=>{
    const tag=p.locator(layer+(p===a?'.friend-tag:not(.is-self)':'.friend-tag.is-self'));
    const bubble=tag.locator('.friendSpeech');
    await bubble.waitFor({timeout:5000});
    assert.equal(await tag.locator('.tagName').textContent(),'小茶');
    assert.equal(await bubble.textContent(),text);
    assert.equal(await bubble.locator('b').count(),0);
    const box=await bubble.boundingBox();
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=p.viewportSize().width);
    assert.ok((await p.locator('#chatThread strong').last().textContent()).includes('小茶'));
  });
  if(vvip){
    await both(p=>p.locator('.friendSpeech:visible').first().waitFor({state:'hidden',timeout:12000}));
    await both(async p=>assert.equal(await p.locator('#chatThread bdi').last().textContent(),text));
  }
  console.log('PASS',level,'nickname, literal speech on both screens and chat log');
}

async function floors(a,b,both){
  const hit=(p,s)=>p===a?p.click(s):p.tap(s);
  async function enter(p){
    await hit(p,'#skyBar [data-sky=menu]');
    await hit(p,'#overlay [data-sky=vvip]');
    const pick=p.locator('#wealthGate [data-wealth]:visible').first();
    const number=(await pick.locator('b').textContent()).split('#').at(-1);
    if(p===a)await pick.click();else await pick.tap();
    await p.locator('#gExit').waitFor();
    return number;
  }
  async function record(level,move){
    await both(p=>p.waitForFunction(k=>window.track.at(-1)?.level===k,level));
    await a.waitForTimeout(900);
    await reset(both);
    if(move)await move();
    await a.waitForTimeout(6700);
    await report(both,level);
  }
  const number=await enter(a);
  await b.waitForFunction(n=>document.querySelector('#cast [data-friend-id=host]')?.getAttribute('aria-label')?.endsWith('#'+n),number);
  await enter(b);
  await both(p=>p.locator('.gSalon[data-players="2"]').waitFor());
  if(chat)return speak(a,b,both,'vvip');
  if(art)return trace(a,both,'vvip');
  await record('vvip',async()=>{
    await a.keyboard.down('KeyW');await a.waitForTimeout(980);await a.keyboard.up('KeyW');
  });
  await both(p=>hit(p,'#gExit'));
  for(const level of ['theatre','roof']){
    await both(async p=>{
      if(level==='roof'&&p===b)await p.waitForTimeout(1150);
      await hit(p,'#skyBar [data-sky=map]');
      await hit(p,'#overlay [data-sky='+level+']');
    });
    await record(level,level==='roof'?()=>hit(b,'#interact'):null);
  }
}

try{
  let a,b;
  a=await open(false,url,()=>b);
  await a.click('#skyBar [data-sky=friends]');
  if(chat)await a.fill('#roomNick','Moon');
  await a.click('#hostVisit');
  b=await open(true,await a.locator('#inviteLink').inputValue(),()=>a);
  if(chat)await b.fill('#roomNick','Tea');
  await b.tap('#joinVisit');await b.locator('#inviteLink').waitFor();
  if(chat){
    await b.locator('#visitRoster bdi:text-is("Moon")').waitFor();
    await a.locator('#visitRoster bdi:text-is("Tea")').waitFor();
    await b.fill('#roomNick','小茶');await b.tap('#saveNick');
    await a.locator('#visitRoster bdi:text-is("小茶")').waitFor();
  }
  await b.tap('#closeFriends');await a.click('#closeFriends');
  const both=fn=>Promise.all([a,b].map(fn));
  if(chat){
    await both(p=>p.waitForFunction(()=>document.querySelectorAll('#cast [data-friend-id]').length===2));
    await a.waitForTimeout(900);
    await speak(a,b,both,'salons');
    await floors(a,b,both);
  }else if(art){
    await both(p=>p.waitForFunction(()=>document.querySelectorAll('#cast [data-friend-id]').length===2));
    await a.waitForTimeout(800);
    await trace(b,both,'salons');
    await floors(a,b,both);
  }else if(radio)await radios(a,b,both);
  else if(process.argv.includes('--floors'))await floors(a,b,both);
  else await crossing(a,both);
  assert.deepEqual(faults,[]);
}finally{await browser.close()}
