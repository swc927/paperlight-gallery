// Local player only. Record actual rendered frames, including short radio
// exchanges that can finish between Playwright polls on a slower device.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const url=process.env.PLAYER_URL;
assert.ok(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname));
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);

function observe(){
  const dev=window.__THREE_DEVTOOLS__=new EventTarget();
  window.calls=[];
  dev.addEventListener('observe',({detail:scene})=>{
    if(!scene.isScene)return;
    const draw=scene.onAfterRender;
    scene.onAfterRender=function(renderer,room,camera,...args){
      draw.call(this,renderer,room,camera,...args);
      if(renderer.getRenderTarget()||document.body.dataset.level!=='salons')return;
      const frame={};
      room.traverseVisible(o=>{
        const {patrol,radioLift:lift,radioTalk:talk,radioListen:listen}=o.userData;
        if(lift===undefined||patrol>1)return;
        const lips=o.getObjectByName('Speaking mouth'),radio=o.getObjectByName('Guard radio');
        const mouth=o.position.clone().setFromMatrixPosition(lips.matrixWorld);
        const led=radio.getObjectByName('Radio status').material.color;
        // Measure the speaker housing, not the pivot inside the glove.
        const p=o.position.clone().set(0,.116,.09).applyMatrix4(radio.matrixWorld);
        const screen=p.clone().project(camera);
        const {x,z}=o.position.clone().setFromMatrixPosition(o.matrixWorld);
        let mesh=false;
        radio.traverseVisible(child=>{if(child.isMesh&&child.material.visible&&child.name!=='Radio status')mesh=true});
        frame[patrol?'patrol':o.position.x<0?'left':'right']={lift,talk,listen,x,z,
          led:led.r-led.g,open:lips.visible?lips.scale.y:0,sx:(1+screen.x)*innerWidth/2,sy:(1-screen.y)*innerHeight/2,
          height:p.y,gap:p.distanceTo(mouth),visible:mesh&&Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))<1};
      });
      window.calls.push(frame);
    };
  });
}

function verify(frames,key){
  const poses=frames.map(row=>row[key]).filter(Boolean);
  assert.ok(poses.every(p=>[p.lift,p.talk,p.listen].every(Number.isFinite)),key+' invalid radio state');
  const talk=poses.findIndex(p=>p.talk>.5&&p.lift>.75&&p.visible);
  const listen=poses.findIndex(p=>p.listen>.5&&p.lift>.75&&p.visible);
  assert.ok(talk>=0&&listen>=0,key+' must speak and listen with the radio raised');
  const end=poses.findIndex((p,i)=>i>Math.max(talk,listen)&&p.lift<.05&&p.talk<.05&&p.listen<.05);
  assert.ok(end>=0,key+' did not put the radio down');
  const high=poses[talk],low=poses[end];
  assert.ok(high.led>.25&&poses[listen].led<-.25&&Math.abs(low.led)<.05,key+' status lamp');
  const speech=poses.filter(p=>p.talk>.5).map(p=>p.open);
  assert.ok(Math.max(...speech)-Math.min(...speech)>.1&&!poses[listen].open&&!low.open,key+' mouth animation');
  assert.ok(high.height-low.height>.25&&high.gap<.48&&low.gap-high.gap>.16,
    key+' radio did not reach the mouth '+JSON.stringify({high,low}));
  if(key==='patrol'){
    assert.ok(talk<listen,'patrol should call before listening');
    assert.ok(poses.slice(end).some(p=>p.lift<.05&&Math.hypot(p.x-low.x,p.z-low.z)>.3),'patrol did not resume');
  }
}

async function check(phone,entrance){
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,locale:phone?'zh-CN':'en-US'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(observe);
  await page.goto(entrance?new URL('#entrance',url).href:url,{waitUntil:'domcontentloaded'});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:60000});
  const label=(phone?'phone-':'desk-')+(entrance?'entrance':'patrol');
  if(process.env.CAPTURE){
    await page.waitForFunction(door=>window.calls.some(f=>door?f.left?.talk>.5||f.right?.talk>.5:f.patrol?.talk>.5),
      entrance,{timeout:8000});
    await page.screenshot({path:process.env.CAPTURE+label+'.jpg',quality:93});
  }
  // Wait for observed movement so low frame rates do not shorten the test.
  await page.waitForFunction(door=>{
    const frames=window.calls;
    if(door)return ['left','right'].every(k=>frames.some(f=>f[k]?.talk>.5)&&
      frames.some(f=>f[k]?.listen>.5)&&frames.at(-1)[k]?.lift===0);
    const active=frames.findIndex(f=>f.patrol?.listen>.5);
    const a=frames.find((f,i)=>i>active&&f.patrol?.lift===0)?.patrol,b=frames.at(-1).patrol;
    return active>=0&&a&&b&&b.lift<.05&&Math.hypot(a.x-b.x,a.z-b.z)>.45;
  },entrance,{timeout:16000});
  const frames=await page.evaluate(()=>window.calls);
  if(entrance){
    for(const [a,b] of [['left','right'],['right','left']]){
      verify(frames,a);
      assert.ok(frames.some(f=>f[a]?.talk>.5&&f[b]?.listen>.5),a+' call not received by '+b);
    }
    // Tap opposite handsets across layouts, with the entrance behind them.
    const [caller,partner]=phone?['left','right']:['right','left'];
    const {sx,sy}=frames.at(-1)[caller];
    if(phone)await page.touchscreen.tap(sx,sy);
    else await page.mouse.click(sx,sy);
    await page.waitForFunction(zh=>document.querySelector('#toast')?.innerText.includes(zh?'信号测试':'Radio check'),
      phone,{timeout:3000});
    await page.waitForFunction(([a,b])=>window.calls.at(-1)[a]?.talk>.5&&window.calls.at(-1)[b]?.listen>.5,
      [caller,partner],{timeout:4000});
    if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+label+'-tap.jpg',quality:93});
    if(phone)await page.tap('#interact');
    else await page.click('#interact');
    await page.locator('#wealthGate,#gExit').first().waitFor({timeout:8000});
  }else verify(frames,'patrol');
  await page.close();
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),label,frames.length,'frames, raise, transmit, listen, lower',entrance?'tap and door':'and resume patrol');
}

try{
  for(const phone of [true,false])for(const entrance of [false,true])await check(phone,entrance);
}finally{await browser.close()}
