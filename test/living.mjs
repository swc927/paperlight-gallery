// Offline integration test for the expanded, bundled gallery.
// Run after npm run build. CHROME can point to a local Chromium executable.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {halls} from '../src/plan.js';
import {names} from '../src/world.js';

const game=new URL('../dist/Paperlight.html',import.meta.url).href+'#lobby';
const browser=await chromium.launch({
  headless:true,
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
});

// Observe actual Web Audio sources without replacing the output, clock or
// decoded audio. Silent buffers and one-shot UI clicks do not count as lines.
function observeAudio(){
  const start=AudioBufferSourceNode.prototype.start;
  window.audioStarts=[];
  AudioBufferSourceNode.prototype.start=function(...args){
    const result=start.apply(this,args);
    const buffer=this.buffer;
    // Each speaker has one long track. Only sample the part scheduled by
    // start(when, offset, duration), otherwise another line could mask silence.
    const offset=args[1]??0;
    const duration=Math.min(args[2]??Infinity,(buffer?.duration??0)-offset);
    if(duration>.25){
      const samples=buffer.getChannelData(0);
      let peak=0;
      const from=Math.floor(offset*buffer.sampleRate);
      const end=Math.min(samples.length,Math.floor((offset+duration)*buffer.sampleRate));
      for(let j=from;j<end;j+=32)peak=Math.max(peak,Math.abs(samples[j]));
      if(peak>.001)window.audioStarts.push({duration,peak,context:this.context,at:this.context.currentTime,buffer});
    }
    return result;
  };
}

async function play(touch){
  const label=touch?'touch':'desktop';
  const viewport=touch?{width:390,height:844}:{width:1280,height:720};
  const page=await browser.newPage({offline:true,viewport,isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800))});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External request '+r.url())});
  await page.addInitScript(observeAudio);
  const key=k=>page.keyboard.press(k);
  const activate=loc=>touch?loc.tap():loc.click();
  const control=id=>page.locator('[data-cmd="'+id+'"]').first();
  const press=id=>activate(control(id));
  const open=(button,shortcut)=>touch?activate(page.locator('#'+button)):key(shortcut);
  const waitForHall=i=>page.locator('#location').filter({hasText:halls[i]}).waitFor({timeout:35000});
  const volume=()=>page.locator('#voice').getAttribute('aria-pressed');
  const screenshot=async name=>{
    if(process.env.LIVING_SHOTS)await page.screenshot({path:join(process.env.LIVING_SHOTS,label+'-'+name+'.png')});
  };
  const checkpoint=what=>{
    assert.deepEqual(errors,[]);
    console.log('PASS '+label+' '+what);
  };
  async function warp(i){
    await open('galleries','g');
    const map=page.locator('#overlay.map');
    await map.waitFor();
    assert.equal(await map.locator('[data-cmd^=warp]').count(),halls.length);
    const card=control('warp'+i);
    assert.ok((await card.textContent()).includes(halls[i]));
    await card.locator('img').evaluate(el=>el.decode());
    if(i===1)await screenshot('map');
    await activate(card);
    await page.locator('#hud').waitFor();
    await waitForHall(i);
  }
  async function walk(){
    // Cross the first arch without a map selection. Observing the new hall
    // name verifies movement independently of camera or idle animations.
    if(!touch){
      await page.keyboard.down('Shift');
      await page.keyboard.down('w');
      try{await waitForHall(1)}
      finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
      return;
    }
    const pad=page.locator('#pad');
    await pad.waitFor();
    const {x,y,width,height}=await pad.boundingBox();
    const input=await page.context().newCDPSession(page);
    const finger=(type,dy=0)=>input.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x:x+width/2,y:y+height/2+dy}]
    });
    await finger('touchStart');
    try{
      await finger('touchMove',-height*.4);
      await waitForHall(1);
    }finally{
      await finger('touchEnd');
      await input.detach();
    }
  }
  async function duet(){
    const before=await page.evaluate(()=>window.audioStarts.length);
    await open('stories','c');
    await page.locator('#overlay.duet').waitFor();
    const quote=page.locator('#quote');
    await quote.locator('b').filter({hasText:/\S/}).waitFor();
    const episode=await page.locator('#episode').textContent();
    const speaker=await quote.locator('b').textContent();
    const first=(await quote.textContent()).trim();
    if(process.env.LIVING_SHOTS){
      await page.waitForFunction(i=>{
        const voice=window.audioStarts[i];
        return voice&&voice.context.currentTime-voice.at>.37;
      },before);
      await screenshot('duet');
    }
    await page.waitForFunction(({first,before,speaker})=>{
      const text=document.getElementById('quote')?.textContent.trim();
      const next=document.querySelector('#quote b')?.textContent;
      const voices=window.audioStarts.slice(before).filter(source=>source.context.state==='running');
      const tracks=new Set(voices.map(source=>source.buffer));
      return text&&text!==first&&next&&next!==speaker&&tracks.size>=2;
    },{first,before,speaker});
    await screenshot('answer');
    const count=await page.evaluate(()=>window.audioStarts.length);
    checkpoint('changing captions and '+(count-before)+' non-silent voice buffers');
    await press('replay');
    await quote.filter({hasText:first}).waitFor();
    await press('nextScene');
    await page.waitForFunction(last=>{
      const text=document.getElementById('episode')?.textContent;
      return text?.trim()&&text!==last;
    },episode);
    await press('prevScene');
    await page.locator('#episode').filter({hasText:episode}).waitFor();
    await page.locator('#chooseScene').selectOption('14');
    await page.locator('#episode').filter({hasText:'Sora & Rei'}).waitFor();
    await page.locator('#chooseScene').selectOption('0');
    await page.locator('#episode').filter({hasText:episode}).waitFor();
    checkpoint('choosing a specific pair');
    await press('volume');
    assert.equal(await volume(),'false');
    await press('volume');
    assert.equal(await volume(),'true');
    await press('close');
    await page.locator('#hud').waitFor();
    checkpoint('replay, next and previous scene, mute, unmute and exit');
  }
  try{
    await page.goto(game,{timeout:90000});
    await page.locator('body[data-ready]').waitFor({state:'attached',timeout:90000});
    assert.equal(await page.locator('#cast button').count(),names.length);
    for(const i of [1,2,3,4,5,0]){
      await warp(i);
      await screenshot(i?'hall-'+(i+1):'wing');
    }
    checkpoint('all six map destinations and artwork thumbnails');
    for(const i of [1,2,3,5,0,4]){
      if(touch)await page.locator('#cast button').nth(i).tap();
      else await key(String(i+1));
      assert.equal(await page.locator('#cast [aria-pressed=true]').textContent(),names[i]);
      await waitForHall(0);
    }
    await open('portrait','p');
    await page.locator('#overlay.portrait').filter({hasText:names[4]}).waitFor();
    await screenshot('portrait');
    await press('close');
    await waitForHall(0);
    checkpoint('switching cast and portrait mode inside the wing');
    const bubble=page.locator('.bubble:visible').first();
    await activate(bubble);
    await page.locator('#overlay.chat').waitFor();
    assert.equal(await page.locator('.choice').count(),3);
    const opening=await page.locator('#overlay.chat p').textContent();
    const chatVoice=page.locator('#chatVoice');
    await activate(chatVoice);
    await page.waitForFunction(()=>window.audioStarts.length>0);
    assert.equal(await chatVoice.getAttribute('aria-pressed'),'true');
    assert.equal(await chatVoice.locator('use').getAttribute('href'),'#speak');
    await activate(chatVoice);
    assert.equal(await chatVoice.getAttribute('aria-pressed'),'false');
    assert.equal(await chatVoice.locator('use').getAttribute('href'),'#silent');
    await screenshot('chat');
    await press('pick0');
    await control('end0').waitFor();
    assert.notEqual(await page.locator('#overlay.chat p').textContent(),opening);
    await press('close');
    await waitForHall(0);
    checkpoint('direct conversation and branch in the wing');
    await walk();
    checkpoint('crossing an arch with '+(touch?'the touch stick':'Shift+W'));
    if(await volume()==='false')await open('voice','m');
    assert.equal(await volume(),'true');
    await open('voice','m');
    assert.equal(await volume(),'false');
    await open('voice','m');
    assert.equal(await volume(),'true');
    checkpoint('voice off and on');
    await duet();
    await waitForHall(1);
    await open('galleries','g');
    await press('lobby');
    await page.locator('#hud').waitFor();
    assert.equal(await page.locator('#location').textContent(),'MARINA BAY GALLERY');
    checkpoint('return to lobby');
  }catch(error){
    console.error(label,errors,await page.locator('body').innerText({timeout:1500}).catch(()=>''));
    await screenshot('failure').catch(()=>{});
    throw error;
  }finally{
    await page.close();
  }
}

try{
  await play(false);
  await play(true);
}finally{
  await browser.close();
}
