// Two independent visitors on a local copy. Chat/room links stay in memory.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.env.PLAYER_URL;
assert(url&&['localhost','127.0.0.1'].includes(new URL(url).hostname),'Set PLAYER_URL to a local HTTP preview.');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
let stage='join',faults=0;
const pass=()=>{assert.equal(faults,0);console.log('PASS',stage)};
async function visitor(link,phone){
  const page=await browser.newPage({locale:phone?'zh-TW':'zh-CN',viewport:phone?{width:390,height:844}:{width:1440,height:880},
    isMobile:phone,hasTouch:phone});
  page.setDefaultTimeout(23000);
  page.on('pageerror',()=>faults++);
  await page.addInitScript(()=>{
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const draw=scene.onAfterRender;
      scene.onAfterRender=function(r,s,...args){
        draw.call(this,r,s,...args);
        if(r.getRenderTarget()||document.body.dataset.level!=='salons')return;
        const actors=s.children.filter(o=>o.visible&&o.userData.collection&&!o.userData.spectator);
        if(!actors.length)return;
        window.cups=actors.filter(o=>o.position.y>.1&&
          (o.getObjectByName('Tea bowl')?.visible||o.getObjectByName('Coffee cup')?.visible)).map(o=>o.userData.pose);
        window.sitting=actors.some(o=>o.userData.pose==='sit'&&o.position.y>.1);
        window.effects=s.children.filter(o=>o.name.startsWith('Social · ')&&o.visible&&o.count>0).map(o=>o.name.slice(9));
      };
    });
  });
  const hit=s=>phone?page.locator(s).first().tap():page.locator(s).first().click();
  const props=()=>hit('#skyBar [data-sky=props]');
  const equip=async type=>{
    await props();await hit('.propPanel summary');await hit('[data-kit="'+type+'"]');
  };
  const fx=kind=>page.waitForFunction(k=>window.effects?.includes(k),kind,{timeout:8000});
  const snap=async name=>{
    if(process.env.PROP_CAPTURE)await page.screenshot({path:process.env.PROP_CAPTURE+'-'+name+'.jpg',quality:91});
  };
  await page.goto(link,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:72000});
  return {page,hit,props,equip,fx,snap};
}
try{
  const a=await visitor(url,false);
  await a.hit('#skyBar [data-sky=friends]');await a.hit('#hostVisit');
  const b=await visitor(await a.page.locator('#inviteLink').inputValue(),true);
  await b.hit('#joinVisit');await b.page.locator('#inviteLink').waitFor();
  await b.hit('#closeFriends');await a.hit('#closeFriends');
  assert.equal(await a.page.locator('html').getAttribute('lang'),'zh-Hans');
  assert.equal(await b.page.locator('html').getAttribute('lang'),'zh-Hant');
  stage='paint colour reaches the other bear in a Chinese room';
  await a.page.waitForFunction(()=>document.querySelectorAll('#cast [data-friend-id]').length===2);
  await a.page.waitForTimeout(620);await a.props();
  assert.ok((await a.page.locator('#propTarget option').first().innerText()).includes('好友'));
  await a.hit('[data-variant="1"]');await a.hit('[data-use=paint]');
  await Promise.all([a.fx('drop'),b.fx('drop')]);pass();
  await a.page.waitForTimeout(1030);await a.snap('paint');
  stage='a friend sits on a sofa and receives tea on both screens';
  await b.props();await b.hit('[data-sky=rest]');
  await Promise.all([a.page.waitForFunction(()=>window.sitting),b.page.waitForFunction(()=>window.sitting)]);
  stage='a seated friend switches drinks on both screens';
  for(const [command,pose] of [['sipTea','sitTea'],['sipCoffee','sitCoffee']]){
    await b.hit('[data-sky='+command+']');
    await Promise.all([a,b].map(v=>v.page.waitForFunction(p=>window.cups?.includes(p),pose)));
  }
  await b.hit('[data-sky=cupDown]');
  await Promise.all([a,b].map(v=>v.page.waitForFunction(()=>window.sitting&&!window.cups.length)));pass();
  stage='a seated friend receives freshly poured tea on both screens';
  await a.equip('TEAPOT');
  await a.page.locator('[data-use=tea]').waitFor();
  assert.match(await a.page.locator('#propTarget option').first().innerText(),/好友.*已入座/);
  await a.hit('[data-use=tea]');
  await Promise.all([a.fx('stream'),b.fx('stream'),b.fx('cup')]);pass();
  await a.page.waitForTimeout(1180);await a.snap('tea');await b.snap('sofa');
  stage='a guest offers a gallery piano track and the host opts in';
  await b.equip('BOOMBOX');
  await b.hit('[data-variant="2"]');
  const old=await a.page.locator('#salonAudio').evaluate(a=>a.dataset.preset);
  await b.hit('[data-use=radio]');
  await a.page.locator('#joinRadio').waitFor();
  assert.equal(await a.page.locator('#salonAudio').evaluate(a=>a.dataset.preset),old);
  await a.hit('#joinRadio');
  await a.page.waitForFunction(()=>!document.querySelector('#salonAudio').paused&&document.querySelector('#salonAudio').currentTime>.1);
  const tag=v=>v.page.locator('#salonAudio').evaluate(el=>el.dataset.preset);
  assert.equal(await tag(a),'2');assert.equal(await tag(a),await tag(b));
  assert.notEqual(await tag(a),old);pass();
  stage='magic cards are visible on the phone and disappear afterwards';
  await a.equip('PLAYING CARDS');await a.hit('[data-use=cards]');
  await Promise.all([a.fx('star'),b.fx('star')]);
  await a.page.waitForTimeout(850);await a.snap('magic');
  await b.page.waitForFunction(()=>!window.effects?.length);
  pass();
}catch(e){
  console.error('FAIL',stage,e.name,e.stack?.match(/room-props\.mjs:\d+/g)?.[0]);process.exitCode=1;
}finally{await browser.close()}
