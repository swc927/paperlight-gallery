// Serve dist/pages locally and set PLAYER_URL. Add --webkit for mobile WebKit.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {openSeaItem} from '../src/opensea.js';

const url=new URL(process.env.PLAYER_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
try{
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    locale:engine===webkit?'zh-TW':'en-US',serviceWorkers:'block'});
  const errors=[];
  phone.on('pageerror',e=>errors.push(e.message));
  await phone.routeWebSocket('**/*',ws=>ws.close());
  await phone.route('**/*',route=>route.request().method()==='GET'&&
    new URL(route.request().url()).origin===url.origin?route.continue():route.abort());
  await phone.goto(url.href,{waitUntil:'domcontentloaded'});
  await phone.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:80000});
  const hit=key=>phone.tap('#tourDock [data-sky='+key+']');
  const progress=phone.locator('#tourProgress');
  await hit('autoTour');
  await phone.waitForSelector('#tourProgress[data-step=view]');
  await hit('pauseTour');
  const first=await progress.textContent();
  await progress.tap();
  assert.equal(await phone.locator('.offerLink').getAttribute('href'),openSeaItem('PhantaBear',first.split('#')[1]));
  await phone.tap('#overlay .x');
  assert.equal(await progress.textContent(),first);
  assert.equal(await phone.locator('[data-sky=pauseTour]').textContent(),engine===webkit?'繼續':'Resume');
  await hit('pauseTour');
  await phone.waitForFunction(label=>document.getElementById('tourProgress').textContent!==label,first);
  await phone.keyboard.down('w');
  await phone.locator('#tourRail').waitFor({state:'hidden'});
  await phone.keyboard.up('w');
  await phone.tap('#skyBar [data-sky=menu]');
  await phone.tap('#overlay [data-sky=autoTour]');
  await hit('endTour');
  await phone.waitForSelector('#tourDock [data-sky=autoTour]');
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),'walking tour, artwork, pause, resume, next, takeover and menu');
}finally{await browser.close()}
