// Exercise the offline drawing controls without calling into game internals.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  headless:true,
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
});
const game=new URL('../dist/Paperlight.html',import.meta.url).href+'#lobby';

// Save the sheet alone. The moving pencil and hand are on a separate canvas.
const remember=sheet=>sheet.evaluateHandle(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data);
const sameInk=(sheet,prior)=>sheet.evaluate((c,pixels)=>{
  const now=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  return now.length===pixels.length&&now.every((channel,i)=>channel===pixels[i]);
},prior);

async function replay(touch){
  const mode=touch?'touch':'desktop';
  const errors=[];
  const page=await browser.newPage({
    offline:true,hasTouch:touch,isMobile:touch,reducedMotion:'no-preference',
    viewport:touch?{width:390,height:844}:{width:1280,height:720}
  });
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External request '+r.url())});
  const get=selector=>page.locator(selector);
  const press=async(selector,options)=>touch?get(selector).tap(options):get(selector).click(options);
  const key=k=>page.keyboard.press(k);
  const panel=get('#overlay.art .lesson');
  const paper=panel.locator('canvas.paper');
  const slider=panel.locator('.seek input');
  const rate=panel.locator('.transport select');
  const time=async()=>Number(await slider.inputValue());
  const playing=()=>panel.getAttribute('data-playing');
  const step=()=>panel.getAttribute('data-step');
  const ready=id=>get('.lesson[data-artwork="'+id+'"][data-ready=true]').waitFor();
  const progress=value=>page.waitForFunction(t=>document.querySelector('.lesson .seek input').valueAsNumber>t,value);
  const handVisible=()=>panel.locator('canvas.hand').evaluate(c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    for(let i=3;i<data.length;i+=4)if(data[i]>120)return true;
    return false;
  });
  async function seek(fraction){
    const box=await slider.boundingBox();
    assert.ok(box&&box.width>60);
    await press('.lesson .seek input',{position:{x:Math.round(box.width*fraction),y:box.height/2}});
    assert.equal(await playing(),'false');
  }
  async function screenshot(name){
    if(!process.env.REPLAY_SHOTS)return;
    await mkdir(process.env.REPLAY_SHOTS,{recursive:true});
    await page.screenshot({path:join(process.env.REPLAY_SHOTS,mode+'-'+name+'.png')});
  }
  try{
    await page.goto(game,{timeout:90000});
    await get('body[data-ready]').waitFor({state:'attached',timeout:90000});
    if(touch)await press('#journal');else await key('b');
    await press('[data-cmd=work1]');
    await ready(1);
    assert.equal(await panel.locator('[data-step]').count(),6);
    assert.equal(await rate.inputValue(),'1');
    assert.equal(await playing(),'true');
    await progress(.35);
    if(touch)await press('.go');else await key('Space');
    assert.equal(await playing(),'false');
    const paused=await time();
    await page.waitForTimeout(200);
    assert.equal(await time(),paused);
    if(!touch){
      await key('ArrowRight');assert.ok(Math.abs(await time()-paused-2)<.02);
      await key('ArrowLeft');assert.equal(await time(),paused);
    }
    await seek(.34);
    assert.equal(await step(),'3');
    const t=await time(),ink=await remember(paper);
    assert.equal(await handVisible(),true);
    await screenshot('details');
    await press('.showHand');
    assert.equal(await get('.showHand').getAttribute('aria-pressed'),'false');
    assert.equal(await handVisible(),false);
    assert.equal(await sameInk(paper,ink),true,'Hiding the hand changed the ink');
    await press('.showHand');
    assert.equal(await handVisible(),true);
    await seek(.73);
    assert.equal(await step(),'5');
    assert.equal(await sameInk(paper,ink),false,'The colour pass did not alter the page');
    await screenshot('colour');
    await seek(.34);
    assert.equal(await time(),t);
    assert.equal(await sameInk(paper,ink),true,'Backwards seek changed the original ink');
    await press('.print');
    await get('#overlay.zoom img').waitFor();
    if(touch)await press('.zoom img');else await key('Escape');
    await ready(1);
    assert.equal(await playing(),'false');
    assert.equal(await time(),t);
    assert.equal(await sameInk(paper,ink),true,'Zoom changed the paused drawing');
    await ink.dispose();
    console.log('PASS '+mode+' autoplay, pause, independent hand, identical ink after seeking and zoom');

    await rate.selectOption('4');
    await press('.stepList [data-step="1"]');
    assert.equal(await playing(),'true');
    assert.equal(await step(),'2');
    // Compare the visible timeline with the browser frame clock over several
    // frames. The player caps each update at 90 ms during slow rendering.
    const measured=await slider.evaluate(input=>new Promise(resolve=>{
      let previous,first,dt=0;
      function sample(stamp){
        if(previous!==undefined)dt+=Math.min(.09,(stamp-previous)/1000);
        else first=input.valueAsNumber;
        previous=stamp;
        if(dt<.24)requestAnimationFrame(sample);
        else resolve((input.valueAsNumber-first)/dt);
      }
      requestAnimationFrame(sample);
    }));
    assert.ok(Math.abs(measured-4)<.1,'Expected 4×, observed '+measured);
    await get('.lesson[data-playing=false]').waitFor();
    assert.equal(await step(),'2');
    assert.equal(await time(),13);
    await press('.go');
    await progress(13.2);
    await press('.finish');
    assert.equal(await step(),'final');
    assert.equal(await playing(),'false');
    assert.equal(await paper.isVisible(),false);
    assert.equal(await panel.locator('.print img').isVisible(),true);
    await press('.go');
    await progress(.15);
    assert.equal(await step(),'1');
    assert.equal(await playing(),'true');
    await press('.stepList [data-step="4"]');
    await progress(32.15);
    await press('.rewind');
    await progress(.15);
    assert.equal(await step(),'1');
    assert.equal(await playing(),'true');
    console.log('PASS '+mode+' 4× playback, single-step stop, resume, final view and both replay buttons');

    await press('[data-cmd=flip]');
    await ready(7);
    assert.equal(await rate.inputValue(),'4');
    assert.match(await get('.stepList [data-step="4"]').textContent(),/Contrast/);
    await progress(.25);
    await press('.print');
    await get('#overlay.zoom .study').waitFor();
    if(touch)await press('.zoom .study');else await key('Escape');
    await ready(7);
    assert.equal(await playing(),'true');
    await progress(await time()+.15);
    await seek(.73);
    assert.equal(await step(),'5');
    await screenshot('graphite');
    await press('[data-cmd=flip]');
    await ready(1);
    assert.match(await get('.stepList [data-step="4"]').textContent(),/Colour/);
    if(touch)await press('[data-cmd=close]');else await key('Escape');
    await get('#hud').waitFor();
    assert.equal(await get('.lesson').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS '+mode+' graphite, running zoom, colour and gallery return');
    if(!touch){
      await page.emulateMedia({reducedMotion:'reduce'});
      await key('b');await press('[data-cmd=work0]');await ready(0);
      assert.equal(await playing(),'false');
      assert.equal(await time(),0);
      const blank=await remember(paper);
      await press('.go');await progress(.5);await press('.go');
      assert.equal(await sameInk(paper,blank),false,'Playing from blank paper should produce ink');
      await slider.press('Home');
      assert.equal(await time(),0);
      assert.equal(await sameInk(paper,blank),true,'Home should restore blank paper');
      await blank.dispose();
      await key('Escape');await get('#hud').waitFor();
      assert.deepEqual(errors,[]);
      console.log('PASS reduced motion starts paused, manual drawing, exact blank-paper restoration');
    }
  }catch(error){
    await screenshot('failure').catch(()=>{});
    if(errors.length)console.error(errors);
    throw error;
  }finally{await page.close()}
}

try{
  await replay(false);
  await replay(true);
}finally{await browser.close()}
