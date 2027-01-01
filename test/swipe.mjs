// PLAYER_URL=http://127.0.0.1:PORT/ node test/swipe.mjs [--webkit]
// Test the public viewer and booking selection entirely offline.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {openSeaItem} from '../src/opensea.js';
import {slotValue} from '../src/booking.js';
import {localMedia} from './fixture-media.mjs';

const url=new URL(process.env.PLAYER_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
const response=await fetch(url,{redirect:'error'});
assert.equal(response.status,200);
const html=await response.text(),origin='https://phantabear.com';
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
try{
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,locale:'en-US',
    viewport:{width:390,height:844},serviceWorkers:'block'});
  const errors=[],at=s=>page.locator(s),tap=s=>at(s).tap();
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const now=Math.floor(Date.now()/1000);
  const guest={id:'a'.repeat(32),number:'9999',rarity:9890,slot:1,starts:now-1,expires:now+86400*21};
  const slots=Array.from({length:6},(_,slot)=>({slot,value:slotValue(slot),queued:0,
    ahead:+(slot===1),days:slot===1?21:0,nextStart:slot===1?guest.expires:now}));
  const png=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]);
  await page.routeWebSocket('**/*',ws=>ws.close());
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url()),path=u.pathname;
    const photo=path.match(/^\/paperlight-gallery\/jay-exhibit\/(stage-[1-6]\.webp)$/);
    if(photo&&u.hostname==='swc927.github.io')return r.fulfill({contentType:'image/webp',
      body:await readFile(new URL('../dist/pages/jay-exhibit/'+photo[1],import.meta.url))});
    if(u.origin!==origin)return r.abort();
    if(path==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if(path.startsWith('/gallery-media/'))return r.fulfill(await localMedia(u));
    if(path==='/guest.php'){
      const action=u.searchParams.get('action');
      if(action==='feed')return r.fulfill({json:{now,entries:[guest],slots,enabled:true}});
      if(action==='image')return r.fulfill({contentType:'image/png',body:Buffer.from(png,'base64')});
      errors.push('Unexpected booking request');return r.abort();
    }
    return r.fulfill({json:{}});
  });

  // Chromium dispatches native touch sequences, including browser click synthesis.
  // WebKit Playwright only provides tap, so dispatch touch PointerEvents for drags.
  const input=engine===chromium?await page.context().newCDPSession(page):null;
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  async function drag(selector,dx,dy=0,interrupt=''){
    const node=at(selector);
    await node.waitFor();
    const b=await node.boundingBox();
    const start={x:b.x+b.width/2-dx/2,y:b.y+b.height/2-dy/2};
    const end={x:start.x+dx,y:start.y+dy};
    async function finger(type,point,second=false){
      const release=type==='End'||type==='Cancel';
      if(input){
        const touchPoints=release?[]:[{id:20,...point}];
        if(second&&!release)touchPoints.push({id:21,x:point.x,y:point.y+30});
        return input.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
      }
      return node.dispatchEvent({Start:'pointerdown',Move:'pointermove',End:'pointerup',Cancel:'pointercancel'}[type],{
        pointerType:'touch',isPrimary:!second,pointerId:second?21:20,clientX:point.x,
        clientY:point.y+(second?30:0),button:0,buttons:release?0:1});
    }
    await finger('Start',start);
    for(const t of [.3,.7,1])await finger('Move',{x:start.x+dx*t,y:start.y+dy*t});
    if(interrupt==='second'){
      await finger('Start',end,true);
      if(!input)await finger('End',end,true);
    }
    await finger(interrupt==='cancel'?'Cancel':'End',end);
    await settle();
  }
  const next=s=>drag(s,-108),prev=s=>drag(s,108);
  const menu=async k=>{await tap('#skyBar [data-sky=menu]');await tap('#overlay [data-sky='+k+']')};
  const print='.plaqueImage img',zoom='.fullPrint',vip='#gCard img';
  async function check(selector,title){
    await at(selector).evaluate(img=>img.decode());
    assert.equal(await at(selector).getAttribute('alt'),title,selector+' expected '+title);
    assert.ok(await at(selector).isVisible());
    const offer=at('.offerLink');
    assert.equal(await offer.getAttribute('href'),openSeaItem('PhantaBear',title.split('#')[1]));
    assert.equal(await offer.getAttribute('aria-label'),'Make an offer on OpenSea, '+title+' (opens in a new tab)');
  }
  await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:90000});
  await at('body[data-ready=yes]').waitFor({state:'attached',timeout:90000});
  await page.evaluate(()=>{document.querySelector('#printAudio').muted=true;return document.fonts.ready});
  await menu('catalogue');
  await at('.findPrint input').fill('8');
  const tiles=at('.shelves .mini'),titles=await tiles.evaluateAll(list=>list.map(el=>el.getAttribute('aria-label')));
  assert.ok(titles.length>=3);
  await tiles.first().tap();
  await drag(print,-14,95);await check(print,titles[0]);
  await drag(print,-108,0,'cancel');await check(print,titles[0]);
  await drag(print,-108,0,'second');await check(print,titles[0]);
  await prev(print);await check(print,titles.at(-1));
  await next(print);await check(print,titles[0]);
  await next(print);await check(print,titles[1]);
  await tap(print);await check(zoom,titles[1]);
  await next(zoom);await check(zoom,titles[2]);
  await prev(zoom);await check(zoom,titles[1]);
  await tap(zoom);await check(print,titles[1]);
  await tap('[data-cmd=older]');await check(print,titles[0]);
  await page.touchscreen.tap(3,400);

  await menu('jay');
  const sleeve='.jayArt canvas',photo='.jayArt img';
  await tap('[data-record="0"]');
  await prev(sleeve);assert.equal(await at(sleeve).getAttribute('data-cover'),'15');
  await next(sleeve);assert.equal(await at(sleeve).getAttribute('data-cover'),'0');
  await tap('[data-jback]');await tap('[data-jtab=photos]');await tap('[data-photo="0"]');
  await prev(photo);await at(photo).evaluate(img=>img.decode());
  assert.match(await at(photo).getAttribute('src'),/stage-6\.webp$/);
  await next(photo);assert.match(await at(photo).getAttribute('src'),/stage-1\.webp$/);
  await tap('#jayArchive .x');

  await tap('#skyTag [data-sky=vvip]');await tap('#wealthGate [data-wealth="8"]');
  for(const kind of ['champagne','macaron']){
    await tap('[data-serve='+kind+']');
    await at('.gSalon[data-serving="'+kind+'"]').waitFor();
  }
  await tap('#gNext');
  await at('.gSalon[data-serving]').waitFor({state:'detached'});
  await at('#gStick').waitFor({state:'hidden'});
  // The camera eases back from the close-up before the new frame is tappable.
  await page.waitForTimeout(670);await settle();
  await page.touchscreen.tap(195,422);
  const centre=await at(vip).getAttribute('alt');
  await drag('#gBook',-108);await check(vip,centre);
  await prev(vip);assert.notEqual(await at(vip).getAttribute('alt'),centre);
  await next(vip);await check(vip,centre);
  await tap('[data-gdir="1"]');await check(vip,'PhantaBear #9999');
  await tap('[data-gdir="-1"]');await check(vip,centre);
  await page.keyboard.press('ArrowRight');await check(vip,'PhantaBear #9999');
  await page.keyboard.press('ArrowLeft');await check(vip,centre);
  await next(vip);await check(vip,'PhantaBear #9999');
  assert.match(await at('#gAvailability').innerText(),/21 days/);
  assert.match(await at('#gBook').innerText(),/0\.05 ETH/);
  assert.ok((await at('#gCard #printCue a').getAttribute('href')).endsWith('/9999'));
  await prev(vip);await check(vip,centre);assert.equal(await at('#gRemaining').count(),0);
  await next(vip);await tap('#gBook');await at('#booking').waitFor();
  await drag('.bookingDetail',-90);
  assert.equal(await at('#booking [aria-pressed=true]').getAttribute('data-frame'),'1');
  await tap('#gClose');await tap('#gExit');
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),input?'native touch':'touch PointerEvents','filtered prints, zoom, albums, photos, VVIP and booking');
}finally{await browser.close()}
