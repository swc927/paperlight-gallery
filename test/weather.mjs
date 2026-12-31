// Solo rooftop regression. Optional WEATHER_CAPTURE directory saves the
// actual WebGL view after each change. Does not join a room or use a wallet.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {join} from 'node:path';

const url=new URL(process.env.PLAYER_URL||'../dist/pages/index.html',import.meta.url);
assert(url.protocol==='file:'||['127.0.0.1','localhost'].includes(url.hostname),'Use a local build.');
url.hash='rooftop';
const wk=process.argv.includes('--webkit'),touch=!process.argv.includes('--desktop');
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME||undefined});
const label=(wk?'webkit':'chromium')+(touch?'-touch':'-desktop');
try{
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:880},
    locale:touch?'zh-CN':'en-US',offline:url.protocol==='file:',hasTouch:touch,isMobile:touch,
    reducedMotion:'reduce',serviceWorkers:'block'});
  const faults=[];
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>faults.push(e.message));
  page.on('console',m=>{if(/shader error|GL_INVALID|context lost|feedback loop/i.test(m.text()))faults.push(m.text().slice(0,160))});
  await page.addInitScript(()=>{
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:s})=>{
      if(!s.isScene)return;
      const draw=s.onAfterRender;
      let pool,field,floor,frame=0;
      s.onAfterRender=function(r,world,camera,...args){
        draw.call(this,r,world,camera,...args);
        if(r.getRenderTarget()||document.body.dataset.level!=='roof')return;
        pool??=world.getObjectByName('Infinity pool');
        field??=world.getObjectByName('Rooftop precipitation');
        floor??=world.children.find(o=>o.material?.uniforms?.surface);
        if(!pool||!field||!floor)return;
        const u=floor.material.uniforms;
        window.weatherFrame={frame:++frame,z:camera.position.z,time:u.time.value,
          weather:u.raining.value?'rain':u.snow.value?'snow':'clear',day:u.daylight.value?'day':'night',
          particles:field.visible?field.geometry.instanceCount:0,textures:r.info.memory.textures,
          mirror:u.tDiffuse.value===pool.getRenderTarget().texture,
          town:u.town.value.uuid,lattice:u.lattice.value};
      };
    });
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:75000});
  const hit=s=>touch?page.locator(s).tap():page.locator(s).click();
  const history=[];
  async function inspect(weather,day,save=true){
    const start=await page.evaluate(()=>window.weatherFrame?.frame||0);
    await page.waitForFunction(({start,weather,day})=>{
      const a=window.weatherFrame,d=document.body.dataset;
      return a?.frame>start+6&&a.weather===weather&&a.day===day&&d.weather===weather&&d.daytime===day;
    },{start,weather,day});
    const frame=await page.evaluate(()=>window.weatherFrame);
    assert.ok(frame.mirror);
    assert.equal(frame.particles,weather==='clear'?0:frame.lattice**2);
    assert.ok(frame.particles<=(touch?1600:4096));
    if(history.length)assert.equal(frame.town,history[0].town);
    if(save&&process.env.WEATHER_CAPTURE){
      const path=join(process.env.WEATHER_CAPTURE,label+'-'+weather+'-'+day+'.jpg');
      await page.screenshot({path,quality:91});
    }
    history.push(frame);
  }
  async function choose(weather,day,save=true){
    await hit('#skyBar [data-sky=menu]');
    for(const choice of [weather,day]){
      const s='button[data-climate="'+choice+'"]';
      await hit(s);assert.equal(await page.locator(s).getAttribute('aria-pressed'),'true');
    }
    await hit('#overlay .x');
    await inspect(weather,day,save);
  }
  await inspect('clear','night',false);
  // Walk towards the lift to see both the deck and pool in the same view.
  await page.keyboard.down('KeyS');
  await page.waitForFunction(()=>window.weatherFrame.z>10.5);
  await page.keyboard.up('KeyS');
  await inspect('clear','night');
  await choose('rain','night');
  await choose('rain','day');
  await choose('snow','day');
  await choose('snow','night');
  await choose('clear','day');
  await choose('clear','night',false);
  const warm=Math.max(...history.map(s=>s.textures));
  for(const mode of ['rain','snow','clear'])await choose(mode,'night',false);
  // A pool guest can briefly expose another wardrobe. Never allocate a
  // second panorama or an additional GPU texture per climate change.
  const peak=Math.max(...history.map(s=>s.textures));
  assert.ok(peak<=warm+2);
  assert.deepEqual(faults,[]);
  console.log('PASS',label,'six rooftop settings, shared mirror, repeat cycle, textures',warm,'→',peak);
}finally{await browser.close()}
