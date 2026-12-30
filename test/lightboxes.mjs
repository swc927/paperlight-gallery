// Exercise the actual image targets in the 90-print build, without network or room services.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=new URL('../dist/Paperlight.html#lightboxes',import.meta.url).href;
const browser=await chromium.launch({headless:true,args:['--mute-audio','--autoplay-policy=no-user-gesture-required'],
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})});
async function tour(touch){
  const width=touch?390:1280,height=touch?844:800;
  const page=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.name));
  page.on('console',m=>{if(m.type()==='error')errors.push('browser error')});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network request')});
  await page.addInitScript(()=>{
    window.starts=0;
    document.addEventListener('playing',e=>{if(e.target.id==='printAudio')starts++},true);
  });
  const click=s=>touch?page.tap(s):page.click(s);
  const trip=id=>click('[data-trip="'+id+'"]'),cmd=id=>click('[data-cmd="'+id+'"]');
  await page.goto(url);
  await page.locator('body[data-ready]').waitFor({state:'attached',timeout:120000});
  assert.equal(await page.locator('[data-trip=theatre]').count(),1,'Build with the 90-print collection first');
  await trip('back');assert.equal(await page.textContent('#pageLabel'),'9 / 9');
  await trip('forward');assert.equal(await page.textContent('#pageLabel'),'1 / 9');
  await trip('list');await cmd('collect-0');
  await page.waitForFunction(()=>!printAudio.paused&&salonAudio.volume<.16);
  await page.waitForFunction(()=>printAudio.ended&&salonAudio.volume===.48);
  assert.ok(await page.evaluate(()=>starts===1&&Math.abs(printAudio.duration-.902)<.002&&!salonAudio.paused));
  await click('.plaqueImage');await cmd('close');
  assert.equal(await page.evaluate(()=>starts),1);
  await cmd('printMute');await cmd('newer');
  assert.equal(await page.evaluate(()=>starts),1);
  await cmd('printMute');await page.waitForFunction(()=>starts===2);
  await cmd('printPlay');await cmd('older');
  await cmd('printMute');await page.waitForFunction(()=>printAudio.paused&&salonAudio.volume===.48);
  // Start at #1, then locate each exact hanging. Pick by a physical canvas
  // click to prove that the viewpoint and UV-side mapping agree end to end.
  const targets=touch?[0,44,45,89]:Array.from({length:90},(_,i)=>i);
  for(const i of targets){
    if(i){
      if(touch){await cmd('shelves');await cmd('collect-'+i)}
      else await page.keyboard.press('ArrowRight');
    }
    await cmd('locate');
    await page.locator('#hud').waitFor();
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
    assert.equal(await page.textContent('#pageLabel'),(Math.floor(i%45/5)+1)+' / 9');
    if(touch)await page.touchscreen.tap(width/2,height/2);else await page.mouse.click(width/2,height/2);
    await page.locator('.plaqueImage').waitFor();
    assert.ok(await page.evaluate(i=>{
      const item=JSON.parse(document.getElementById('prints').textContent).items[i];
      return document.querySelector('.labelText h2').textContent===item.title&&document.querySelector('.plaqueImage img').src===item.image;
    },i),'Wrong physical print at index '+i);
  }
  await cmd('close');await trip('theatre');await page.locator('[data-trip=arcade]').waitFor();
  await trip('list');await cmd('collect-89');await cmd('findBox');
  await page.locator('[data-trip=theatre]').waitFor();
  assert.equal(await page.textContent('#pageLabel'),'9 / 9');
  assert.deepEqual(errors,[]);
  console.log('PASS',touch?'touch':'desktop',targets.length,'lightbox targets, nine bays, print voice, mute, music restore and room changes');
  await page.close();
}
try{await tour(false);await tour(true)}finally{await browser.close()}
