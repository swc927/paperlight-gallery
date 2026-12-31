// Exercise the actual image targets in a full build, without network or room services.
import assert from 'node:assert/strict';
import {planSalons} from '../src/arcade-plan.js';
import {chromium} from 'playwright';
const url=new URL(process.env.PLAYER_URL||'../dist/Paperlight.html',import.meta.url);
assert.equal(url.protocol,'file:');
url.hash='lightboxes';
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
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const draw=scene.onAfterRender;
      scene.onAfterRender=function(renderer,world,...rest){
        draw.call(this,renderer,world,...rest);
        if(renderer.getRenderTarget())return;
        window.seats=world.children.filter(o=>o.visible&&o.userData.collection).map(o=>({
          number:o.userData.bearNumber,reader:!!o.userData.spectator,x:o.position.x,z:o.position.z
        }));
      };
    });
    document.addEventListener('playing',e=>{if(e.target.id==='printAudio')starts++},true);
  });
  const click=s=>touch?page.tap(s):page.click(s);
  const trip=id=>click('[data-trip="'+id+'"]'),cmd=id=>click('[data-cmd="'+id+'"]');
  await page.goto(url.href);
  await page.locator('body[data-ready]').waitFor({state:'attached',timeout:120000});
  if(await page.locator('#skyBar').count()){
    await click('#skyBar [data-sky=menu]');
    await click('button[data-sky=extras]');
    await page.locator('body.classic #hud').waitFor();
  }
  assert.equal(await page.locator('[data-trip=theatre]').count(),1,'Build with the collection first');
  const total=await page.locator('#prints').evaluate(n=>JSON.parse(n.textContent).items.length);
  const {salons,placements,readersPerRoom}=planSalons(total);
  await page.keyboard.down('w');
  try{await page.locator('#interact').filter({hasText:'View from seat'}).waitFor({timeout:8000})}
  finally{await page.keyboard.up('w')}
  await click('#interact');
  await page.locator('#interact').filter({hasText:'Return to walk'}).waitFor();
  await page.waitForFunction(n=>seats.length>=n&&seats.every(r=>r.reader),readersPerRoom);
  await click('#interact');
  await page.waitForFunction(()=>seats.some(r=>!r.reader));
  await trip('back');assert.equal(await page.textContent('#pageLabel'),'9 / 9');
  await trip('forward');assert.equal(await page.textContent('#pageLabel'),'1 / 9');
  // Count the actual models per room, including a viewer chosen as the player.
  const audience=new Set();
  const current=async room=>{
    // Smooth mode builds just one new visitor per frame after a map jump.
    // Wait for the full local roster before sampling identities.
    await page.waitForFunction(({x,z,readers})=>seats.filter(r=>r.reader&&Math.hypot(r.x-x,r.z-z)<9).length===readers,room);
    return page.evaluate(({x,z})=>seats.filter(r=>r.reader&&Math.hypot(r.x-x,r.z-z)<9).map(r=>r.number),room);
  };
  for(const room of salons){
    await trip('map');
    assert.equal(await page.locator('.salonGrid button').count(),9);
    await cmd('salon-'+room.i);
    await page.locator('#hud').waitFor();
    await page.waitForFunction(({x,z})=>seats.some(r=>!r.reader&&Math.hypot(r.x-x,r.z-z)<9),room);
    assert.equal(await page.textContent('#location'),room.name.toUpperCase());
    const group=await current(room);
    assert.equal(group.length,room.readers);
    for(const n of group)audience.add(n);
  }
  assert.equal(audience.size,salons.reduce((n,r)=>n+r.readers,0));
  await trip('theatre');
  // Several visible salons can also total 17 while changing scenes.
  await page.waitForFunction(()=>seats.length===17&&seats.some(r=>!r.reader&&r.z>0));
  const company=await page.evaluate(()=>seats.map(r=>r.number));
  assert.equal(new Set([...audience,...company]).size,audience.size+company.length);
  await trip('arcade');
  await page.waitForFunction(()=>document.querySelector('[data-trip=map]')&&seats.some(r=>r.x< -12));
  const selected=[...audience][0];
  const index=await page.evaluate(n=>JSON.parse(document.getElementById('prints').textContent).items.findIndex(b=>b.number===n),selected);
  assert.ok(index>=0);
  await trip('list');await cmd('collect-'+index);await cmd('buddy');
  await page.waitForFunction(n=>seats.some(r=>!r.reader&&r.number===n),selected);
  const remaining=await current(salons[0]);
  assert.equal(remaining.length,salons[0].readers);
  assert.ok(!remaining.includes(selected));
  await page.waitForFunction(()=>printAudio.paused);
  await page.evaluate(()=>{window.starts=0});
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
  const targets=touch?[0,44,45,total-3,total-2,total-1]:placements.map(box=>box.i);
  for(const i of targets){
    if(i){
      if(touch){await cmd('shelves');await cmd('collect-'+i)}
      else await page.keyboard.press('ArrowRight');
    }
    await cmd('locate');
    await page.locator('#hud').waitFor();
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
    assert.equal(await page.textContent('#pageLabel'),(placements[i].room+1)+' / 9');
    if(touch)await page.touchscreen.tap(width/2,height/2);else await page.mouse.click(width/2,height/2);
    await page.locator('.plaqueImage').waitFor();
    assert.ok(await page.evaluate(i=>{
      const item=JSON.parse(document.getElementById('prints').textContent).items[i];
      const link=document.querySelector('.openSeaLink');
      return link?.href==='https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/'+item.number&&
        document.querySelector('.labelText h2').textContent===item.title&&document.querySelector('.plaqueImage img').src===item.image;
    },i),'Wrong physical print at index '+i);
  }
  await cmd('close');await trip('theatre');await page.locator('[data-trip=arcade]').waitFor();
  await trip('list');await cmd('collect-'+(total-1));await cmd('findBox');
  await page.locator('[data-trip=theatre]').waitFor();
  assert.equal(await page.textContent('#pageLabel'),'9 / 9');
  assert.deepEqual(errors,[]);
  console.log('PASS',touch?'touch':'desktop',targets.length,'lightbox targets and OpenSea links,',audience.size,'salon and 16 theatre visitors, seat view, switching, print voice, mute, music restore and room changes');
  await page.close();
}
try{await tour(false);await tour(true)}finally{await browser.close()}
