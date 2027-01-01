// PLAYER_URL=http://127.0.0.1:PORT/ node test/jay.mjs [--webkit]
// Serve the built public player with its local photos. Never open the linked sites.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

const url=process.env.PLAYER_URL;
assert(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname),'Use a local preview');
const origin=new URL(url).origin;
const {studio,extras,photos}=JSON.parse(await readFile(new URL('../src/jay-catalog.json',import.meta.url),'utf8'));
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME||undefined}:{});
const languages=new Set();

async function visit(locale,lang,width,height){
  const touch=width<600,errors=[];
  const p=await browser.newPage({locale,viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  const at=s=>p.locator(s);
  const hit=l=>touch?l.tap():l.click();
  const tab=t=>at('[data-jtab="'+t+'"]');
  const archive=at('#jayArchive'),detail=at('#jayDetail');
  const albums=at('button[data-record]'),prints=at('.jayPhotos button[data-photo]');
  const capture=async stage=>{
    if(!process.env.CAPTURE)return;
    const name=['jay',engine.name(),lang,stage].join('-')+'.jpg';
    await p.screenshot({path:join(process.env.CAPTURE,name),quality:91,animations:'disabled'});
  };
  const fits=async box=>{
    await box.waitFor();
    const overflow=await box.evaluate(e=>{
      const r=e.getBoundingClientRect();
      return Math.max(-r.left,r.right-innerWidth,e.scrollWidth-e.clientWidth,document.documentElement.scrollWidth-innerWidth);
    });
    assert(overflow<=2,lang+' horizontal overflow '+overflow);
  };
  const links=async box=>box.locator('a[href]').evaluateAll(nodes=>nodes.map(a=>a.href));
  const back=async buttons=>{
    await hit(at('[data-jback]'));
    await buttons.first().waitFor();
    assert(!(await detail.isVisible()),'Detail stayed open after Back');
  };
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{
    if(r.url().includes('/jay-exhibit/')&&!r.ok())errors.push('Stage image HTTP '+r.status());
  });
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
  await p.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:60000});
  assert.equal(await at('html').getAttribute('lang'),lang);
  await hit(at('#skyBar [data-sky=menu]'));
  await hit(at('.skyPanel [data-sky=jay]'));
  await fits(archive);
  await tab('studio').waitFor();
  await fits(at('#jayScroll'));
  assert(await at('.jayHero').evaluate(e=>Math.abs(e.offsetWidth-e.parentElement.clientWidth)<=1),'Header should fill the panel');
  await at('.jayHero img').evaluate(e=>e.decode());
  languages.add((await at('[data-jtab]').allInnerTexts()).join('/'));
  assert.equal(await albums.count(),16);
  assert.equal(await tab('studio').getAttribute('aria-pressed'),'true');
  const sleeves=albums.locator('canvas');
  assert.equal(await sleeves.count(),16);
  // Read distinct rendered miniatures so a blank or duplicated sleeve cannot pass.
  const count=await sleeves.evaluateAll(items=>{
    const c=document.createElement('canvas');c.width=c.height=12;
    const g=c.getContext('2d');
    return new Set(items.map(el=>{
      g.clearRect(0,0,12,12);g.drawImage(el,0,0,12,12);
      return c.toDataURL();
    })).size;
  });
  assert.equal(count,16);
  await capture('studio');
  await hit(albums.last());
  await fits(detail);
  assert((await detail.innerText()).includes('2026'));
  assert((await links(detail)).some(href=>href.split('?')[0]===studio.at(-1).url.split('?')[0]));
  await capture('record');
  await hit(at('[data-jdir="1"]'));
  assert((await links(detail)).includes(studio[0].url),'Browse from the last sleeve to the debut');
  await back(albums);
  await hit(tab('more'));
  await fits(archive);
  const more=new Set(await links(at('.jayExtras')));
  assert.equal(extras.length,16);
  await fits(at('#jayScroll'));
  for(const e of extras)assert(more.has(new URL(e.url).href),e.en+' missing release link');
  await at('.jayHero img').evaluate(e=>e.decode());
  await capture('more');
  await hit(tab('photos'));
  await fits(archive);
  assert.equal(await prints.count(),6);
  const thumbnails=prints.locator('img');
  assert.equal(await thumbnails.count(),6);
  await fits(at('#jayScroll'));
  for(const img of await thumbnails.all()){
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(e=>e.decode());
  }
  await at('#jayScroll').evaluate(e=>e.scrollTop=0);
  await at('.jayHero img').evaluate(e=>e.decode());
  await capture('photos');
  for(const i of (touch?[1]:[0,1,2,3,4,5])){
    await hit(prints.nth(i));
    await fits(detail);
    const photo=photos[i],img=detail.locator('img').first();
    await img.evaluate(e=>e.decode());
    const src=await img.evaluate(e=>e.currentSrc);
    assert.equal(new URL(src).origin,origin);
    assert(new URL(src).pathname.endsWith('/jay-exhibit/'+photo.file));
    const info=await detail.innerText(),credit=await links(detail);
    if(photo.cropBy)assert(info.includes(photo.cropBy),'Crop attribution');
    assert(info.includes(photo.author)&&info.includes(photo.license),'Photograph attribution');
    assert(credit.includes(photo.source)&&credit.includes(photo.licenseUrl),'Source and licence links');
    if(i===1)await capture('photo');
    if(touch&&i===1){
      await p.setViewportSize({width:568,height:320});
      await hit(at('[data-jdir="1"]'));
      await detail.locator('img').first().evaluate(e=>e.decode());
      assert.ok(await at('#jayScroll').evaluate(n=>n.scrollHeight<=n.clientHeight+1),'Tall concert photo should fit in landscape');
      await hit(at('[data-jdir="-1"]'));
      await p.setViewportSize({width,height});
      await img.evaluate(e=>e.decode());
    }
    await back(prints);
  }
  await hit(tab('studio'));
  await albums.first().waitFor();
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('PASS',engine.name(),lang,width,'studio sleeves, release links, photos, credits and back navigation');
}

try{
  await visit('en-US','en',1440,900);
  await visit('zh-CN','zh-Hans',390,844);
  await visit('zh-TW','zh-Hant',320,740);
  assert.equal(languages.size,3,'Check localized tabs');
}finally{await browser.close()}
