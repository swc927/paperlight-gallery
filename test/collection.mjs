// Validate the distributable, including MP3 decoding and artwork progression.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {chats} from '../src/script.js';
import {worksMeta} from '../src/catalog.js';
import {halls} from '../src/plan.js';

const browser=await chromium.launch({
  headless:true,
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
});
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  page.setDefaultTimeout(45000);
  const ready=()=>page.waitForSelector('body[data-ready]',{state:'attached'});
  await page.goto(new URL('../dist/Paperlight.html',import.meta.url).href);
  await ready();
  const lines=chats.flatMap(([a,b])=>[a,b,a,b]);
  for(let i=0;i<6;i++)lines.push(...Array(13).fill(i));
  const result=await page.evaluate(async speakers=>{
    const {tracks,cues}=JSON.parse(document.querySelector('#cast-voice').textContent);
    const context=new OfflineAudioContext(1,24000,24000);
    const recs=[];
    for(const [i,mp3] of tracks.entries()){
      const data=Uint8Array.from(atob(mp3),c=>c.charCodeAt(0));
      const track=await context.decodeAudioData(data.buffer),samples=track.getChannelData(0);
      let previous=0,overlap=false,minEnergy=1,clips=0;
      for(let j=0;j<cues.length;j++){
        if(speakers[j]!==i)continue;
        const [from,length]=cues[j],end=from+length;
        if(length<.35||from<previous||end>track.duration+.005)overlap=true;
        previous=end;
        let sum=0;
        const pcm=samples.subarray(Math.round(from*track.sampleRate),Math.round(end*track.sampleRate));
        for(const x of pcm)sum+=x*x;
        minEnergy=Math.min(minEnergy,Math.sqrt(sum/pcm.length));clips++;
      }
      recs.push({clips,overlap,minEnergy});
    }
    return {recs,total:cues.length};
  },lines);
  assert.equal(result.total,198);
  assert.equal(result.recs.length,6);
  for(const r of result.recs){
    assert.equal(r.clips,33);
    assert.equal(r.overlap,false);
    assert.ok(r.minEnergy>.004);
  }
  console.log('PASS 198 non-silent decoded lines, no overlapping or out-of-bounds intervals');
  const press=cmd=>page.locator('[data-cmd="'+cmd+'"]').first().click();
  const key=k=>page.keyboard.press(k);
  await key('g');await press('warp0');
  await page.locator('#hud').waitFor();
  // Turn the stationary camera until it faces the right-hand print wall.
  await page.mouse.move(460,350);await page.mouse.down();
  await page.mouse.move(746,350,{steps:10});await page.mouse.up();
  await key('v');
  await page.waitForTimeout(400);
  await page.mouse.click(742,310);
  const title=page.locator('.feature h2');
  await title.waitFor({timeout:7000});
  let i=worksMeta.map(w=>w.title).indexOf(await title.textContent());
  assert.ok(i>=0&&i<8);
  const first=i;
  for(let n=0;n<48;n++){
    const w=worksMeta[i];
    assert.equal(await title.textContent(),w.title);
    assert.equal(await page.locator('.feature .arttext p').textContent(),w.caption);
    assert.equal(await page.locator('#location').textContent(),halls[Math.floor(i/8)]);
    if(i%8===0){
      await press('zoom');
      await page.locator('#overlay.zoom img').evaluate(img=>img.decode());
      await key('Escape');
      assert.equal(await title.textContent(),w.title);
    }
    await press('artNext');i=(i+1)%48;
  }
  assert.equal(await title.textContent(),worksMeta[first].title);
  await press('artPrev');
  assert.equal(await title.textContent(),worksMeta[(first+47)%48].title);
  await key('Escape');await key('g');
  const progress=()=>page.locator('.mapfoot span').textContent();
  assert.equal(await progress(),'48 of 48 works seen');
  await page.reload();await ready();await key('g');
  assert.equal(await progress(),'48 of 48 works seen');
  assert.deepEqual(errors,[]);
  console.log('PASS 48 full works, titles, labels, six zoomed images, wraparound, persisted progress and offline reload');
}finally{await browser.close()}
