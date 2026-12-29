// Exercise the packaged exhibition with no network connection or test hooks.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {lighting,views} from '../src/show.js';

const browser=await chromium.launch({
  headless:true,
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
});
const url=new URL('../dist/Paperlight.html',import.meta.url).href+'#salon';

// Sample the underlying WebGL frame after the game's animation callback.
// The progress bar and other DOM controls do not affect this comparison.
const capture=page=>page.evaluate(()=>new Promise(resolve=>{
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=96;canvas.height=64;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(document.getElementById('world'),0,0,96,64);
    resolve(Array.from(ctx.getImageData(0,0,96,64).data));
  }));
}));
function difference(a,b){
  let total=0;
  for(let i=0;i<a.length;i++)total+=Math.abs(a[i]-b[i]);
  return total*4/(a.length*3);
}

async function run(touch){
  const label=touch?'touch':'desktop';
  const viewport=touch?{width:390,height:844}:{width:1280,height:800};
  const page=await browser.newPage({offline:true,viewport,hasTouch:touch,isMobile:touch,
    reducedMotion:touch?'reduce':'no-preference'});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|shader error|context lost/i.test(m.text()))
      errors.push(m.text().slice(0,400));
  });
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected external request')});
  const el=s=>page.locator(s),press=k=>page.keyboard.press(k);
  const click=s=>touch?el(s).tap():el(s).click();
  const trip=id=>click('[data-trip="'+id+'"]');
  const button=id=>'[data-cmd="'+id+'"]';
  const cmd=id=>click(button(id));
  const view=el('#showView'),look=el('#showLook'),motion=el(button('motion'));
  const active=el('#cast button[aria-pressed=true]');
  const check=note=>{assert.deepEqual(errors,[]);console.log('PASS',label,note)};
  async function change(ms=650){
    const a=await capture(page);
    await page.waitForTimeout(ms);
    return difference(a,await capture(page));
  }
  async function layout(){
    assert.ok(await el('.restoreFrame').isHidden());
    const visible=await el('.showtime button:not(.restoreFrame),.showtime select').evaluateAll(nodes=>nodes.every(n=>{
      const r=n.getBoundingClientRect();
      const target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth+1&&
        r.top>=0&&r.bottom<=innerHeight+1&&n.contains(target);
    }));
    assert.ok(visible,'Show controls must fit and accept pointer input');
  }
  async function walkToWall(){
    const prompt=el('#interact').filter({hasText:'Browse prints'});
    await trip('wall');assert.ok(await prompt.isHidden());
    if(!touch){
      await page.keyboard.down('Shift');await page.keyboard.down('w');
      try{await prompt.waitFor({timeout:35000})}
      finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
    }else{
      const {x,y,width,height}=await el('#pad').boundingBox();
      const input=await page.context().newCDPSession(page);
      const finger=(type,dy=0)=>input.send('Input.dispatchTouchEvent',{
        type,touchPoints:type==='touchEnd'?[]:[{x:x+width/2,y:y+height/2+dy}]
      });
      await finger('touchStart');
      try{await finger('touchMove',-height*.4);await prompt.waitFor({timeout:40000})}
      finally{await finger('touchEnd');await input.detach()}
    }
    if(touch)await click('#interact');else await press('e');
    await el('.mini').first().waitFor();await cmd('close');await el('#hud').waitFor();
  }
  try{
    await page.goto(url,{timeout:80000});
    await el('body[data-ready]').waitFor({state:'attached',timeout:80000});
    const before=await active.getAttribute('data-i');
    if(touch)await trip('show');else await press('t');
    await el('#overlay.showtime').waitFor();
    assert.ok(await el('#hud').isHidden());
    assert.deepEqual(await view.locator('option').allTextContents(),views);
    assert.deepEqual(await look.locator('option').allTextContents(),lighting);
    assert.equal(await view.inputValue(),'0');
    assert.equal(await motion.getAttribute('aria-pressed'),String(touch));
    assert.equal(await el(button('playTour')).textContent(),touch?'Play tour':'Pause tour');
    await layout();
    if(touch)await click('.cleanFrame');else await press('h');
    await el('.showtime.clean').waitFor();
    assert.ok(await view.isHidden());
    assert.ok(await el('.restoreFrame').isVisible());
    if(touch)await click('.restoreFrame');else await press('h');
    await view.waitFor();
    if(!touch){
      await press('Space');
      assert.equal(await el(button('playTour')).textContent(),'Play tour');
      await cmd('motion');
    }
    const still=await change();
    assert.ok(still<.03,'Expected a static scene, mean change '+still);
    await cmd('motion');
    const live=await change(900);
    assert.ok(live>.1,'Expected visible room motion, mean change '+live);
    await cmd('motion');
    assert.ok(await change()<.03);
    check('WebGL mean pixel change '+still.toFixed(3)+' frozen, '+live.toFixed(3)+' running'+(touch?', reduced motion at entry':''));
    const cuts=[];
    for(let k=0;k<views.length;k++){
      await view.selectOption(String(k));
      const shot=await capture(page);
      const luminance=shot.reduce((sum,v,j)=>sum+(j%4===3?0:v),0)*4/(shot.length*3);
      assert.ok(luminance>5&&luminance<248,'Visible scene '+views[k]);
      assert.ok(cuts.every(old=>difference(shot,old)>2),'Distinct view '+views[k]);
      cuts.push(shot);
    }
    await cmd('advance');assert.equal(await view.inputValue(),'0');
    if(touch)await cmd('rewind');else await press('ArrowLeft');
    assert.equal(await view.inputValue(),String(views.length-1));
    await cmd('advance');
    const presets=[];
    for(let i=1;i<lighting.length;i++){
      await look.selectOption(String(i));
      const frame=await capture(page);
      assert.ok(presets.every(old=>difference(old,frame)>.2),'Visible preset '+lighting[i]);
      presets.push(frame);
    }
    await look.selectOption('0');
    check('seven rendered views, wraparound, lighting presets and automatic colour');
    await page.setViewportSize(touch?{width:844,height:390}:{width:720,height:950});
    await layout();await view.selectOption('2');
    await cmd('playTour');
    assert.ok(await change(800)>.1,'Camera should move even with room lights frozen');
    if(!touch){
      await page.waitForFunction(()=>document.querySelector('#showView').value==='3',null,{timeout:30000});
      assert.equal(await el(button('playTour')).textContent(),'Pause tour');
    }
    await cmd('playTour');assert.ok(await change()<.03);
    await page.setViewportSize(viewport);await layout();
    if(touch)await cmd('close');else await press('Escape');
    await el('#hud').waitFor();assert.equal(await active.getAttribute('data-i'),before);
    // The piano shortcut gives a clear centre ray onto the stage.
    await trip('stage');await capture(page);
    const point=[viewport.width/2,viewport.height/2];
    if(touch)await page.touchscreen.tap(...point);else await page.mouse.click(...point);
    await motion.waitFor();
    assert.equal(await motion.getAttribute('aria-pressed'),'true');
    await cmd('motion');
    if(touch)await cmd('close');else await press('t');
    await el('#hud').waitFor();
    check('resize, camera play and pause, stage click, retained motion setting and cast');
    await walkToWall();
    await click('#cast button[data-i="3"]');
    assert.equal(await active.getAttribute('data-i'),'3');
    check('walking to the print wall, nearby interaction and character switching after exit');
  }finally{await page.close()}
}
try{await run(false);await run(true)}
finally{await browser.close()}
