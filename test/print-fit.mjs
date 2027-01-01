// PLAYER_URL=http://127.0.0.1:PORT/ node test/print-fit.mjs [--webkit]
// Exercise the main-site booking panel offline. Never send a wallet request.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {localMedia} from './fixture-media.mjs';
import {slotValue} from '../src/booking.js';

const url=new URL(process.env.PLAYER_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
const response=await fetch(url,{redirect:'error'});
assert.equal(response.status,200);
const html=await response.text();
const origin='https://phantabear.com';
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);

async function tour(locale,touch){
  const sizes=touch?[[390,844],[320,568],[844,390],[568,320],[375,667],[768,1024]]:[[1440,900]];
  const size=([width,height])=>({width,height});
  const p=await browser.newPage({locale,isMobile:touch,hasTouch:touch,viewport:size(sizes[0]),
    offline:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const failures=[];
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>failures.push(e.name));
  const now=Math.floor(Date.now()/1000);
  const entry={id:'a'.repeat(32),number:'9999',rarity:9890,slot:1,starts:now-1,expires:now+86400*21};
  const slots=Array.from({length:6},(_,slot)=>slot===entry.slot?
    {slot,value:slotValue(slot),ahead:3,queued:2,nextStart:now+86400*81,days:81}:
    {slot,value:slotValue(slot),ahead:0,queued:0,nextStart:now,days:0});
  const art=await p.evaluate(()=>{
    const c=document.createElement('canvas');
    c.width=c.height=512;
    const g=c.getContext('2d');
    g.fillStyle='#6b536e';g.fillRect(0,0,512,512);
    return c.toDataURL().split(',')[1];
  });
  await p.route('**/*',async r=>{
    const u=new URL(r.request().url()),path=u.pathname;
    if(u.origin!==origin)return r.abort();
    if(path==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if(path.startsWith('/gallery-media/'))return r.fulfill(await localMedia(u));
    if(path==='/guest.php'){
      if(u.searchParams.get('action')==='feed')return r.fulfill({json:{now,entries:[entry],slots,enabled:true}});
      if(u.searchParams.get('action')==='image')return r.fulfill({contentType:'image/png',body:Buffer.from(art,'base64')});
      failures.push('Unexpected exhibition request');return r.abort();
    }
    return r.fulfill({json:{}});
  });
  await p.routeWebSocket('**/*',ws=>ws.close());
  await p.addInitScript(()=>{
    // Seeking to the start for replay may raise more than one playing
    // event in WebKit. Count distinct play requests that actually started.
    window.lines=window.heard=0;
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(this.id!=='printAudio')return play.call(this);
      const n=++window.lines;
      return play.call(this).then(()=>{window.heard=n});
    };
  });
  const el=s=>p.locator(s);
  const hit=s=>touch?el(s).tap():el(s).click();
  const point=(x,y)=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
  const settle=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  const spoken=async n=>{
    await el('#printCue').waitFor();
    await p.waitForFunction(n=>window.heard>=n,n);
    assert.equal(await p.evaluate(()=>window.lines),n);
    assert.ok(await el('#printAudio').evaluate(a=>Math.abs(a.duration-.902)<.002));
  };
  const mute='[data-cmd=printMute]';
  const outside=async curtain=>{
    const at=await el(curtain).evaluate(node=>{
      for(const [x,y] of [[3,innerHeight/2],[innerWidth/2,3],[3,3]])
        if(document.elementFromPoint(x,y)===node)return [x,y];
    });
    assert.ok(at,'Dialog must leave a tappable backdrop');
    await point(...at);
  };
  async function fit(name,container,panel,image){
    await el(image).evaluate(img=>img.decode());
    await el('#printCue').waitFor();
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height});await settle();
      const bad=await p.evaluate(([container,panel,image])=>{
        const errors=[],dialog=document.querySelector(panel),outer=document.querySelector(container);
        for(const n of [outer,dialog]){
          if(n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+1||n.scrollTop>1)
            errors.push('scroll '+n.className+' '+n.clientHeight+'/'+n.scrollHeight);
        }
        const img=document.querySelector(image),art=img.getBoundingClientRect();
        const details=dialog.querySelector('dl'),actions=dialog.querySelector('.printActions');
        const cue=dialog.querySelector('#printCue'),offer=cue.querySelector('.offerLink');
        const play=cue.querySelector('[data-cmd=printPlay]').getBoundingClientRect();
        const box=offer.getBoundingClientRect();
        if(box.top>=play.bottom||box.bottom<=play.top)errors.push('offer wrapped below voice');
        if(details&&box.bottom>details.getBoundingClientRect().top+1)errors.push('offer covers traits');
        if(details&&actions&&details.getBoundingClientRect().bottom>actions.getBoundingClientRect().top+1)
          errors.push('overlapping traits');
        if(Math.min(art.width,art.height)<90||!img.naturalWidth)errors.push('art too small');
        for(const n of [dialog,img,...dialog.querySelectorAll('h2,button,a,dd,.bookingLine,.editionActions small')]){
          const b=n.getBoundingClientRect();
          if(!b.width||!b.height||b.top< -1||b.bottom>innerHeight+1||b.left< -1||b.right>innerWidth+1||
             (n.matches('a,button')&&!n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))))
            errors.push(n.id||n.dataset.cmd||n.tagName);
        }
        return errors;
      },[container,panel,image]);
      assert.deepEqual(bad,[],[locale,name,width,height].join(' ')+' '+bad.join(', '));
    }
    await p.setViewportSize(size(sizes[0]));await settle();
  }

  await p.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:90000});
  await el('body[data-ready=yes]').waitFor({state:'attached',timeout:90000});
  await p.evaluate(()=>{document.querySelector('#printAudio').muted=true;return document.fonts.ready});
  await hit('#skyBar [data-sky=menu]');await hit('#overlay [data-sky=catalogue]');
  await hit('[data-cmd=collect-0]');await spoken(1);
  await fit('main','#overlay','.collector','.plaqueImage img');
  await outside('#overlay');await el('#hud').waitFor();
  await hit('#skyBar [data-sky=menu]');await hit('#overlay [data-sky=vvip]');
  await hit('#wealthGate [data-wealth="8"]');
  const open=async()=>{
    await settle();
    await point(sizes[0][0]/2,sizes[0][1]/2);
    await el('#gBook').waitFor();
  };
  await hit('#gNext');await open();await spoken(2);
  await fit('curator','.gCurtain','.gCurtain article','#gCard img');
  await p.waitForFunction(()=>document.querySelector('#printAudio').ended);
  await hit('[data-cmd=printPlay]');await spoken(3);
  await hit(mute);assert.equal(await el(mute).getAttribute('aria-pressed'),'false');
  await outside('.gCurtain');await el('.gCurtain').waitFor({state:'hidden'});
  await el('#gNext').waitFor();
  await hit('#gNext');await open();await el('#gCert').waitFor();
  assert.equal(await el(mute).getAttribute('aria-pressed'),'false');
  await fit('guest','.gCurtain','.gCurtain article','#gCard img');
  assert.equal(await p.evaluate(()=>window.lines),3);
  await hit(mute);await spoken(4);
  await hit('#gClose');await el('.gCurtain').waitFor({state:'hidden'});
  assert.ok(await el('#printAudio').evaluate(a=>a.paused));
  await open();await spoken(5);
  await hit('#gBook');await el('#booking').waitFor();
  await outside('.gCurtain');
  assert.ok(await el('#booking').isVisible(),'Backdrop dismissed booking');
  await hit('#gClose');await hit('#gExit');
  assert.deepEqual(failures,[]);
  console.log('PASS',engine.name(),locale,sizes,'prints fit, voice, backdrop, booking');
  await p.close();
}
try{
  await tour('en-US',false);await tour('en-US',true);await tour('zh-CN',true);
}finally{await browser.close()}
