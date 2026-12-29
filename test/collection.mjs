// Validate the distributable, including MP3 decoding and artwork progression.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {guides} from '../src/drawing-guides.js';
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
  await page.goto(new URL('../dist/Paperlight.html',import.meta.url).href+'#lobby');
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
  const checked=new Set(),sketchHashes=new Set();
  let worst=0;
  async function inspect(id){
    const sheet=page.locator('.lesson[data-ready=true]');
    await sheet.waitFor({timeout:10000});
    assert.equal(await sheet.getAttribute('data-artwork'),String(id));
    assert.equal(await sheet.locator('.stepList button').count(),6);
    const result=await sheet.evaluate(async(panel,id)=>{
      const range=panel.querySelector('.seek input'),paper=panel.querySelector('canvas.paper');
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
      ctx.canvas.width=96;ctx.canvas.height=96;
      const hash=pixels=>{
        let h=23;
        for(let i=0;i<pixels.length;i+=4)h=Math.imul(h^pixels[i],16777619);
        return h;
      };
      const sample=()=>{
        ctx.drawImage(paper,0,0,96,96);
        return ctx.getImageData(0,0,96,96).data;
      };
      const samples=[];
      let near,tip;
      for(const t of [0,4.48,12.99,20.99,31.99,42.99,51.99,52]){
        range.value=t;
        range.dispatchEvent(new Event('input',{bubbles:true}));
        const pixels=sample();
        if(!t)tip=panel.querySelector('.tip').textContent;
        if(t===51.99)near=pixels;
        samples.push(hash(pixels));
      }
      const final=sample();
      let drift=0;
      for(let i=0;i<near.length;i+=4)drift+=Math.abs(near[i]-final[i]);
      // Compare the drawn finish with the correctly cropped original.
      const img=new Image();
      const study=id>=6&&id<12;
      img.src=study?JSON.parse(document.getElementById('textures').textContent)[7]:
        id<6?JSON.parse(document.getElementById('textures').textContent)[id]:
          JSON.parse(document.getElementById('wing-art').textContent)[id-12];
      await img.decode();
      const c=document.createElement('canvas');c.width=paper.width;c.height=paper.height;
      const src=c.getContext('2d',{willReadFrequently:true});
      if(study)src.drawImage(img,id%3*512,Math.floor((id-6)/3)*512,512,512,0,0,c.width,c.height);
      else src.drawImage(img,0,0,c.width,c.height);
      const actual=paper.getContext('2d').getImageData(0,0,c.width,c.height).data;
      const expected=src.getImageData(0,0,c.width,c.height).data;
      let maxError=0;
      for(let i=0;i<expected.length;i++)maxError=Math.max(maxError,Math.abs(actual[i]-expected[i]));
      return {samples,tip,maxError,drift:drift/(96*96),stage:panel.dataset.step};
    },id);
    assert.equal(result.tip,guides[id].tip);
    assert.equal(new Set(result.samples.slice(0,7)).size,7,'Distinct stages for '+id);
    assert.equal(result.stage,'final');
    assert.ok(result.maxError<=1,'Finish mismatch on '+id+' by '+result.maxError);
    assert.ok(result.drift<2,'Final jump on '+id+' by '+result.drift);
    worst=Math.max(worst,result.drift);
    checked.add(id);sketchHashes.add(result.samples[3]);
  }
  for(let i=0;i<6;i++){
    await key('b');await press('work'+i);
    await inspect(i);
    await press('flip');await inspect(6+i);await key('Escape');
  }
  console.log('PASS six colour and six graphite replays including atlas crop checks');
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
    await inspect(i+12);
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
  assert.equal(checked.size,60);
  assert.equal(sketchHashes.size,60);
  console.log('PASS six stages and final pixel alignment for 60 distinct replays. Largest mean finish delta',worst);
  assert.deepEqual(errors,[]);
  console.log('PASS 48 full works, titles, labels, six zoomed images, wraparound, persisted progress and offline reload');
}finally{await browser.close()}
