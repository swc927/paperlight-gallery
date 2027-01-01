import {words as w} from './social-menu.js';
import {rankOf,salonHanging} from './salon-hanging.js';
import {slotName,slotSummary,slotPrice,validFeed,isSlot} from './booking.js';
import {engagement,shareLink,certificate} from './collectors.js';
import {WebGLRenderer} from 'three';
import {createGuestRoom} from './guest-room.js';
import {api,checkout,dateLabel,endpoint} from './guest-checkout.js';
import {openSeaItem} from './opensea.js';
import {printControls} from './print-voice.js';
import {recordPlay} from './player-stats.js';

const arrow='<svg aria-hidden="true"><use href="#arrow"/></svg>';
const crown='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l5 5 4-8 4 8 5-5-2 10H5zM6 20h12"/></svg>';
export function addGuestButton(open){
  const button=document.createElement('button');
  button.id='vvip';button.innerHTML=crown+'VVIP';button.title='Visit the VVIP Collectors’ Salon';
  button.onclick=open;document.getElementById('companyRow').append(button);
}
const markup='<section class="gSalon" aria-label="VVIP Collectors’ Salon">'+
  '<canvas aria-label="Drag to look around. Use WASD or the arrow keys to walk."></canvas>'+
  '<div id="gLabels" data-no-translate></div><div id="gNotice" hidden role="status"></div>'+
  '<div class="gTools"><div class="gTop"><button id="gExit">‹ &nbsp; Gallery</button>'+
  '<button id="gProps" data-no-translate></button>'+
  '<button id="gApply" class="gGold">'+crown+' Exhibit your bear</button></div>'+
  '<div id="gTreats" data-no-translate>'+
  '<button data-serve="champagne"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 2h8l-.6 8a3.4 3.4 0 01-6.8 0zM9 7h6m-3 7v7m-4 0h8"/></svg><span></span></button>'+
  '<button data-serve="macaron"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 10c0-8 18-8 18 0zm0 4c0 8 18 8 18 0zm1-4v4m16-4v4"/></svg><span></span></button></div>'+
  '<div class="gBottom"><p id="gHint" role="status"></p><div class="gNav">'+
  '<button id="gPrev" aria-label="Previous frame">‹</button><button id="gHome">Salon view</button>'+
  '<button id="gNext" aria-label="Next frame">›</button></div>'+
  '<label id="gPage" hidden>Room <select aria-label="Exhibition room"></select></label></div>'+
  '<button id="gCamera" data-no-translate></button>'+
  '<div id="gStick" aria-label="Drag to walk"><div></div></div></div>'+
  '<div class="gCurtain" hidden><article role="dialog" aria-modal="true" aria-label="VVIP exhibition">'+
  '<button id="gClose" aria-label="Close panel">×</button><div id="gCard"></div></article></div></section>';

export function openGuest({openPanel,exit,bears=[],exclude=[],shared,visit,me,face,music,reaction,exhibit=null}){
  openPanel('vvip',markup);
  const root=document.querySelector('.gSalon'),get=s=>root.querySelector(s),canvas=get('canvas');
  const card=get('#gCard'),curtain=get('.gCurtain'),hint=get('#gHint'),select=get('select');
  let done=false,quotes=null,display=[],entries=[],artId=null,expiry,rev=0,clock=0,unavailable=false;
  const now=()=>Math.floor((Date.now()+clock)/1000);
  const touch=matchMedia('(pointer:coarse)').matches;
  const renderer=new WebGLRenderer({canvas,antialias:!touch,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(touch?1.12:1.6,devicePixelRatio));
  const room=createGuestRoom({renderer,canvas,bears,exclude,shared,onInspect:inspect,onApply:exhibitHere,
    frameBottom:()=>get('.gBottom').offsetTop-10,
    club:visit?{visit,me,face,music,openTools:show,closeTools:back}:null});
  get('[data-serve=champagne] span').textContent=w('Champagne','香槟','香檳');
  get('[data-serve=macaron] span').textContent=w('Macaron','马卡龙','馬卡龍');
  for(const b of root.querySelectorAll('[data-serve]')){
    b.onclick=()=>{if(!done&&curtain.hidden)room.serve(b.dataset.serve)};
  }
  const flow=checkout({card,show,refresh});
  function exhibitHere(slot){
    flow.start(slot);
    recordPlay('interest');
  }
  function show(html,art=false){
    reaction.stop();
    curtain.classList.toggle('gViewing',art);
    document.querySelector('#chatPanel:not([hidden]) #chatHide')?.click();
    room.setPaused(true);get('.gTools').inert=true;
    card.innerHTML=html;curtain.hidden=false;curtain.scrollTop=0;
    get('#gClose').focus({preventScroll:true});
  }
  function back(){
    if(flow.locked)return;
    if(curtain.hidden){exit();return}
    reaction.stop();curtain.classList.remove('gViewing');
    artId=null;flow.clear();card.replaceChildren();curtain.hidden=true;
    room.setPaused(false);get('.gTools').inert=false;get('#gApply').focus({preventScroll:true});
  }
  function turnArt(delta){
    if(!artId||flow.locked||!curtain.classList.contains('gViewing'))return;
    const available=display.filter(e=>e&&(e.house||e.expires>now()));
    const i=available.findIndex(e=>e.id===artId);
    if(i<0){update();return}
    if(available.length<2)return;
    const next=available[(i+delta+available.length)%available.length];
    room.focus(next.slot);
    inspect(next);
  }
  function inspect(entry){
    if(!entry.house&&entry.expires<=now()){update();return}
    artId=entry.id;
    const rank=entry.rarity||rankOf(entry.number);
    const title=entry.house?w('Curator’s selection','馆藏精选','館藏精選'):w('Guest exhibition','嘉宾展览','嘉賓展覽');
    const link='<a class="gGold" target="_blank" rel="noopener noreferrer" href="'+openSeaItem('PhantaBear',entry.number)+'">View on OpenSea ↗</a>';
    show('<img alt="PhantaBear #'+entry.number+'"><div class="gStory">'+
      '<div class="gHeading"><small data-no-translate>VVIP · '+title+' / '+slotName(entry.slot)+'</small>'+
      '<div class="gTitle"><button data-gdir="-1" aria-label="Previous print">'+arrow+'</button>'+
      '<h2 aria-live="polite">PhantaBear #'+entry.number+'</h2>'+
      '<button data-gdir="1" aria-label="Next print">'+arrow+'</button></div></div>'+
      (rank?'<p class="gRank" data-no-translate>'+w('OpenSea rarity','OpenSea 稀有度')+' <b>#'+rank+' / 10,000</b> · Top '+(rank/100).toFixed(2)+'%</p>':'')+
      (entry.house?'':'<div class="gDates"><p>On view until '+dateLabel(entry.expires)+'</p><p id="gRemaining"></p></div>')+
      printControls(link)+
      '<section id="gAvailability">'+slotSummary(quotes,entry.slot)+'</section>'+
      '<button id="gBook" data-no-translate>'+w('Exhibit here','在此展出')+' · '+slotPrice(entry.slot)+' / '+w('month','月')+'</button>'+
      '<div class="gShareRow"><button id="gShare">Share exhibition</button>'+
      (entry.house?'':'<button id="gCert" disabled>Exhibition certificate</button>')+'</div></div>',true);
    const pic=get('#gCard img');
    for(const b of card.querySelectorAll('[data-gdir]'))b.onclick=()=>turnArt(Number(b.dataset.gdir));
    const cert=get('#gCert');
    if(cert)pic.onload=()=>{cert.disabled=false};
    pic.crossOrigin='anonymous';pic.src=entry.image;
    get('#gBook').onclick=()=>{reaction.stop();artId=null;exhibitHere(entry.slot)};
    get('#gShare').onclick=e=>shareLink(entry.house?'bear-'+entry.number:'exhibition-'+entry.id,e.currentTarget);
    if(cert)cert.onclick=()=>certificate(entry.number,pic,true,entry.expires);
    engagement(get('.gStory'),entry.number,true);
    reaction.show(true);
    remaining();
    recordPlay('art');
  }
  function remaining(){
    const p=get('#gRemaining'),e=entries.find(e=>e.id===artId);
    if(!p||!e)return;
    const s=Math.max(0,Math.ceil(e.expires-now()));
    p.textContent=Math.floor(s/86400)+'d '+Math.floor(s/3600)%24+'h '+Math.floor(s/60)%60+'m '+s%60+'s remaining';
  }
  function update(){
    clearTimeout(expiry);
    const t=now();
    entries=entries.filter(e=>e.expires>t);
    display=salonHanging(bears,entries,face);
    if(artId&&!display.some(e=>e?.id===artId))back();
    for(const e of display){
      if(!e)continue;
      const q=quotes?.slots[e.slot],rank=e.rarity||rankOf(e.number);
      e.priceLabel=slotPrice(e.slot);
      e.rarityLabel=rank?w('Rank','稀有度')+' '+rank+' / 10,000':w('Guest exhibition','嘉宾展览','嘉賓展覽');
      e.queueLabel=!q?w('Check availability','查询展位','查詢展位'):q.ahead?
        w(q.queued+' waiting · '+q.days+'d',q.queued+' 排队 · '+q.days+'天',q.queued+' 排隊 · '+q.days+'天'):
        w('Available now','可立即展出');
    }
    room.setEntries(display);
    const current=display.find(e=>e?.id===artId);
    if(current&&get('#gAvailability'))get('#gAvailability').innerHTML=slotSummary(quotes,current.slot);
    updateHint();
    if(entries.length){
      const left=(Math.min(...entries.map(e=>e.expires))-t)*1000;
      expiry=setTimeout(()=>{quotes=null;update();refresh()},Math.max(50,Math.min(left+50,86400000)));
    }
  }
  function updateHint(){
    hint.textContent=unavailable?w('Bookings offline · Reconnecting…','展位连接中…','展位連線中…'):
      !touch?w('WASD to walk · Drag to look · Select a frame','WASD 移动 · 拖动环视 · 点击画框','WASD 移動 · 拖動環視 · 點擊畫框'):
      room.index>=0?w('Tap for details · Drag to walk again','轻点查看详情 · 拖动恢复摇杆','輕點查看詳情 · 拖曳恢復搖桿'):
      w('Drag to look · Tap a frame','拖动环视 · 点选画框','拖動環視 · 點選畫框');
  }
  async function refresh(number){
    const serial=++rev;
    try{
      const feed=await api('feed');
      if(done||serial!==rev)return;
      if(!Number.isSafeInteger(feed.now)||!Array.isArray(feed.entries))throw Error();
      quotes=validFeed(feed)?feed:null;
      clock=feed.now*1000-Date.now();
      entries=feed.entries.filter(e=>openSeaItem('PhantaBear',e.number)&&/^[a-f0-9]{32}$/.test(e.id)
        &&Number.isSafeInteger(e.expires)&&e.expires>feed.now&&e.starts<=feed.now).map((e,i)=>({...e,house:false,
        rarity:Number.isInteger(e.rarity)&&e.rarity>=1&&e.rarity<=10000?e.rarity:null,
        slot:isSlot(e.slot)?e.slot:i,image:endpoint+'image&id='+e.id}));
      const active=entries.find(e=>e.number===number);
      if(active)room.focus(active.slot)
      if(exhibit){
        const guest=entries.find(e=>e.id===exhibit);
        exhibit=null;
        if(guest&&curtain.hidden){room.focus(guest.slot);inspect(guest)}
        else if(curtain.hidden)show('<h2>Exhibition ended</h2><p>This guest print is no longer on display.</p>');
      }
      unavailable=false;
    }catch{if(done||serial!==rev)return;unavailable=true;quotes=null}
    update();
  }
  get('#gPrev').onclick=()=>room.next(-1);
  get('#gNext').onclick=()=>room.next(1);
  get('#gHome').onclick=()=>room.focus(-1);
  get('#gExit').onclick=back;
  get('#gApply').onclick=()=>exhibitHere(room.index);
  get('#gClose').onclick=back;
  // Only dismiss the art view. Dragging from the picture or a booking
  // control onto the backdrop must never cancel a booking.
  let backdrop=false;
  curtain.onpointerdown=e=>{backdrop=e.target===curtain};
  curtain.onpointercancel=()=>{backdrop=false};
  curtain.onclick=e=>{
    if(e.target===curtain&&artId&&(backdrop||!e.detail))back();
    backdrop=false;
  };

  const pad=get('#gStick'),knob=pad.firstElementChild;
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)};
  pad.onpointermove=e=>{
    if(!pad.hasPointerCapture(e.pointerId))return;
    const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
    const scale=Math.max(24,Math.hypot(x,y));
    room.move(x/scale,-y/scale);knob.style.transform='translate('+x*22/scale+'px,'+y*22/scale+'px)';
  };
  pad.onlostpointercapture=()=>{room.move(0,0);knob.style.transform=''};
  const resize=()=>room.resize();
  const resume=()=>{if(!document.hidden){update();refresh()}};
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',resume);
  const countdown=setInterval(()=>{if(artId)remaining()},1000);
  const poll=setInterval(()=>{if(!document.hidden)refresh()},45000);
  update();
  refresh();
  function step(time,dt){
    if(!curtain.hidden)return;
    room.step(time,dt);
    // The full-width plaque needs the bottom corners in portrait. Restore
    // the pad on any return to free movement, including a drag or camera switch.
    const focused=room.index>=0;
    if(touch&&pad.hidden!==focused){pad.hidden=focused;updateHint()}
  }
  return {back,turnArt,get busy(){return !curtain.hidden},get motion(){return room.motion},get action(){return room.action},get locked(){return flow.locked},step,dispose(){
    done=true;clearInterval(countdown);clearInterval(poll);clearTimeout(expiry);flow.clear();
    window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',resume);
    room.dispose();renderer.dispose();renderer.forceContextLoss();
  }};
}
