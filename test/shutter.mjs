// View the actual 3D prop, then check that saving flashes only the screen.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
const url=process.env.PLAYER_URL;
assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    acceptDownloads:true,reducedMotion:'no-preference',serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.name));
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await p.routeWebSocket('**/*',ws=>ws.close());
  await p.addInitScript(()=>{
    window.pulses=window.screens=0;
    new MutationObserver(records=>{
      for(const r of records)for(const n of r.addedNodes)if(n.id==='shutterGlow')window.screens++;
    }).observe(document,{childList:true,subtree:true});
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const draw=scene.onAfterRender;
      let last=false;
      scene.onAfterRender=function(renderer,room,camera,...args){
        draw.call(this,renderer,room,camera,...args);
        if(renderer.getRenderTarget()||!document.querySelector('#overlay.postcard'))return;
        const root=room.children.find(o=>o.visible&&o.userData.pose==='camera'&&!o.userData.spectator);
        const lamp=root?.getObjectByName('Gallery camera flash');
        const active=!!(lamp?.visible&&lamp.parent.visible);
        if(active&&!last)window.pulses++;
        last=active;
      };
    });
  });
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:75000});
  p.setDefaultTimeout(12000);
  await p.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:60000});
  const tap=k=>p.tap('[data-sky="'+k+'"]');
  await tap('camera');await tap('shootLotus');
  for(let i=0;i<4;i++)await tap('nextpose');
  await p.waitForFunction(()=>window.pulses>0);
  if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'camera-'+engine.name()+'.jpg',quality:90,caret:'initial'});
  await p.waitForTimeout(1100);
  async function snap(){
    const pending=p.waitForEvent('download');
    await tap('snap');
    const image=await pending;
    assert.ok(image.suggestedFilename().endsWith('.png')&&(await stat(await image.path())).size>10000);
    await p.waitForTimeout(600);
    assert.equal(await p.locator('#shutterGlow').count(),0);
    return p.evaluate(()=>[window.pulses,window.screens]);
  }
  assert.deepEqual(await snap(),[2,1]);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForTimeout(400);
  assert.deepEqual(await snap(),[2,1]);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),'camera pose, save exposure, PNG and reduced motion');
}finally{await browser.close()}
