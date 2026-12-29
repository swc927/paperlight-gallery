// Test the packaged piano playlist offline and use a nonmusical WAV for local imports.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const seconds=4;
function calibration(){
  // Mono PCM, 8 kHz. Quiet deterministic noise near the 8-bit silence level.
  const rate=8000,size=rate*seconds,buffer=Buffer.alloc(44+size);
  buffer.write('RIFF');buffer.writeUInt32LE(size+36,4);buffer.write('WAVEfmt ',8);
  buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);
  buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate,28);
  buffer.writeUInt16LE(1,32);buffer.writeUInt16LE(8,34);
  buffer.write('data',36);buffer.writeUInt32LE(size,40);
  let seed=1;
  for(let i=44;i<buffer.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    buffer[i]=seed>>>31?129:127;
  }
  return {name:'Calibration.wav',mimeType:'audio/wav',buffer};
}

const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required'],
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})});
const url=new URL('../dist/Paperlight.html',import.meta.url).href+'#salon';
async function run(touch){
  const label=touch?'touch':'desktop',viewport=touch?{width:390,height:844}:{width:1280,height:800};
  const page=await browser.newPage({offline:true,viewport,hasTouch:touch,isMobile:touch});
  // Exercise both autoplay policies deterministically. Only reject until a trusted tap.
  if(touch)await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    let tapped=false;
    document.addEventListener('pointerdown',e=>{if(e.isTrusted)tapped=true},true);
    HTMLMediaElement.prototype.play=function(){
      if(this.id==='salonAudio'&&!tapped){
        window.playBlocked=true;
        return Promise.reject(new DOMException('Tap to play','NotAllowedError'));
      }
      return play.call(this);
    };
  });
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected external request')});
  const el=s=>page.locator(s),click=s=>touch?el(s).tap():el(s).click();
  const trip=id=>click('[data-trip="'+id+'"]'),close=()=>click('[data-cmd="close"]');
  const file=el('#songFile'),audio=el('#salonAudio'),keep=el('#songKeep'),status=el('#songStatus');
  const select=el('#pianoSelect');
  const check=note=>{assert.deepEqual(errors,[]);console.log('PASS',label,note)};
  async function open(reload=false){
    if(reload)await page.reload({timeout:80000});
    else await page.goto(url,{timeout:80000});
    await el('body[data-ready]').waitFor({state:'attached',timeout:80000});
    if(!reload){
      if(touch){
        await page.waitForFunction(()=>window.playBlocked);
        assert.ok(await audio.evaluate(a=>a.paused),'Blocked autoplay must wait for a gesture');
      }else await playing();
    }
    await trip('music');await file.waitFor({state:'attached'});
  }
  async function storedCount(){
    return page.evaluate(()=>new Promise((resolve,reject)=>{
      const request=indexedDB.open('paperlight-theatre');
      request.onerror=()=>reject(Error('Cannot open music storage'));
      request.onsuccess=()=>{
        const db=request.result,tx=db.transaction('music','readonly');
        const count=tx.objectStore('music').count();
        tx.oncomplete=()=>resolve(count.result);
        tx.onabort=()=>reject(Error('Cannot inspect music storage'));
        db.close();
      };
    }));
  }
  async function ready(){
    await page.waitForFunction(duration=>{
      const a=document.querySelector('#salonAudio');
      return a?.readyState>=1&&Math.abs(a.duration-duration)<.01;
    },seconds);
    assert.ok(await audio.evaluate(a=>a.loop),'Repeat must be enabled');
    assert.deepEqual(await select.evaluate(s=>[s.length,s.selectedIndex]),[4,3]);
    assert.equal(await el('#songTitle').textContent(),await select.evaluate(s=>s.selectedOptions[0].text));
  }
  const paused=()=>page.waitForFunction(()=>document.querySelector('#salonAudio').paused);
  async function playing(){
    const start=await audio.evaluate(a=>a.currentTime);
    await page.waitForFunction(start=>{
      const a=document.querySelector('#salonAudio');
      return !a.paused&&!a.seeking&&(a.currentTime-start+a.duration)%a.duration>.1;
    },start);
  }
  async function piano(index){
    await page.waitForFunction(i=>{
      const s=document.querySelector('#pianoSelect'),a=document.querySelector('#salonAudio');
      return s.length===3&&s.selectedIndex===i&&s.options[i].text===document.querySelector('#songTitle').textContent&&
        a.readyState>=2&&!a.loop&&!a.muted&&a.volume>0;
    },index);
    await playing();
  }
  async function level(){
    const rms=await audio.evaluate(async a=>{
      const prefix='data:audio/mpeg;base64,';
      if(!a.currentSrc.startsWith(prefix))throw Error('Expected an embedded recording');
      const bytes=Uint8Array.from(atob(a.currentSrc.slice(prefix.length)),c=>c.charCodeAt(0)).buffer;
      const decoded=await new OfflineAudioContext(1,1,22050).decodeAudioData(bytes);
      const samples=decoded.getChannelData(0);
      let sum=0,power=0;
      for(const x of samples){sum+=x;power+=x*x}
      return Math.sqrt(power/samples.length-(sum/samples.length)**2);
    });
    assert.ok(rms>.001,'Embedded track must contain audible signal');
    return rms;
  }
  async function visibility(hidden){
    // Headless tabs stay visible. Exercise the real listener with simulated changes.
    await page.evaluate(hidden=>{
      if(hidden)Object.defineProperty(document,'hidden',{value:true,configurable:true});
      else delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    },hidden);
  }
  async function scenes(){
    if(touch)await click('#stories');else await page.keyboard.press('c');
    await el('#quote').waitFor();await paused();
    await close();await el('#hud').waitFor();
  }
  try{
    await open();
    await piano(0);
    check(touch?'blocked autoplay recovered on first tap':'automatic piano playback before interaction');
    const titles=await select.evaluate(s=>Array.from(s.options,o=>o.text));
    assert.equal(new Set(titles.filter(Boolean)).size,3,'Three named piano pieces');
    const levels=[];
    for(const next of [1,2,0]){
      levels.push(await level());
      // Allow the actual media end event to advance the playlist.
      await audio.evaluate(a=>{a.currentTime=a.duration-.35});
      await piano(next);
    }
    assert.equal(new Set(levels).size,3,'Three distinct recordings');
    await visibility(true);await paused();await visibility(false);await playing();
    await click('#songToggle');await paused();
    await visibility(true);await visibility(false);
    assert.ok(await audio.evaluate(a=>a.paused),'Visibility must respect manual pause');
    await click('#songPrev');await piano(2);
    await click('#songNext');await piano(0);
    await click('#songToggle');await paused();
    await select.selectOption({index:1});await piano(1);
    check('three decoded tracks, automatic and manual wrap, visibility, pause and selection');
    assert.ok(!await keep.isChecked(),'Storage must be opt-in');
    const initial=await status.textContent();
    await file.setInputFiles({name:'Unsupported.txt',mimeType:'text/plain',buffer:Buffer.from('No audio')});
    await page.waitForFunction(before=>{
      const text=document.querySelector('#songStatus').textContent;
      return text!==before&&/cannot play/i.test(text)&&!document.querySelector('#songChoose').disabled;
    },initial);
    assert.ok(await status.isVisible(),'Unsupported file feedback must be visible');
    await file.setInputFiles(calibration());await ready();
    if(await audio.evaluate(a=>a.paused))await click('#songToggle');
    await playing();await click('#songToggle');await paused();
    await el('#songVolume').fill('0.25');
    assert.equal(await audio.evaluate(a=>a.volume),.25);
    await el('#songSeek').fill('3');
    await page.waitForFunction(()=>Math.abs(document.querySelector('#salonAudio').currentTime-3)<.05);
    await click('#songToggle');
    // Observe a real wrap to the start, beyond checking the loop attribute.
    await page.waitForFunction(()=>{
      const a=document.querySelector('#salonAudio');
      return !a.paused&&a.currentTime>.1&&a.currentTime<2;
    });
    await playing();
    check('unsupported file feedback, WAV playback, pause, volume, seek and repeat');

    await close();await trip('show');await el('#overlay.showtime').waitFor();
    await playing();await close();await playing();
    await scenes();await playing();
    if(touch){await click('#galleries');await click('[data-cmd="lobby"]')}
    else await page.keyboard.press('Home');
    await el('[data-trip="enter"]').waitFor();await paused();
    await trip('enter');await el('[data-trip="music"]').waitFor();await playing();
    if(touch)await trip('music');else await page.keyboard.press('u');
    await click('#songToggle');await paused();
    if(touch)await close();else await page.keyboard.press('u');
    await el('#hud').waitFor();
    await scenes();assert.ok(await audio.evaluate(a=>a.paused),'Respect a manual pause');
    check('light show playback, Scenes and lobby pause/resume, retained manual pause');

    await trip('music');
    assert.ok(!await keep.isChecked(),'Selecting a file must not enable storage');
    await click('#songKeep');
    await status.filter({hasText:/saved/i}).waitFor();
    assert.equal(await storedCount(),1);
    await file.setInputFiles({name:'Unreadable.wav',mimeType:'audio/wav',buffer:Buffer.from('not audio')});
    await status.filter({hasText:/cannot play/i}).waitFor();
    assert.ok(await keep.isChecked(),'An unreadable replacement should preserve the saved recording');
    await ready();
    await open(true);await ready();
    assert.ok(await keep.isChecked());
    if(await audio.evaluate(a=>a.paused))await click('#songToggle');
    await playing();await click('#songClear');
    await piano(0);
    assert.equal(await storedCount(),0,'Remove must delete the actual saved copy');
    await open(true);
    assert.ok(!await keep.isChecked());
    await piano(0);
    check('saved recording wins on reload, removal restores first piano track across reloads');
  }finally{await page.close()}
}
try{await run(false);await run(true)}
finally{await browser.close()}
