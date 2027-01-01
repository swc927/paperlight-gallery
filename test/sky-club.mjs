import {localMedia} from './fixture-media.mjs';
// Run against a built Pages player. No real listing, applause or wallet request.
import {readFile,stat} from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin='https://phantabear.com';
const html=await readFile(new URL('../dist/pages/index.html',import.meta.url));
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
  const context=await browser.newContext({offline:true,serviceWorkers:'block',reducedMotion:'reduce',
    viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[],posts=[];
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  const id='c'.repeat(32);
  let expired=false;
  const sample=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=c.height=600;
    const g=c.getContext('2d');g.fillStyle='#974050';g.fillRect(0,0,600,600);
    return c.toDataURL().split(',')[1];
  });
  await context.route('**/*',async r=>{
    const url=new URL(r.request().url());
    const now=Math.floor(Date.now()/1000);
    if(url.origin===origin){
      if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:html});
      if(url.pathname==='/transfer.php')return r.fulfill({json:{block:1,pending:0,changed:false}});
      if(url.pathname==='/holdings.php')return r.fulfill({json:{}});
      if(url.pathname.startsWith('/gallery-media/')){
        assert.equal(r.request().method(),'GET');
        const media=await localMedia(url);
        assert.equal(media.contentType,'audio/mpeg');
        return r.fulfill(media);
      }
      if(url.pathname==='/favicon.ico')return r.fulfill({status:204});
      if(url.pathname==='/guest.php'&&url.searchParams.get('action')==='feed'){
        return r.fulfill({json:{now,entries:[{id,number:'258',starts:now-10,expires:expired?now-1:now+80}]}});
      }
      if(url.pathname==='/guest.php'&&url.searchParams.get('action')==='image'){
        return r.fulfill({contentType:'image/png',body:Buffer.from(sample,'base64')});
      }
      if(url.pathname==='/collector.php'){
        if(r.request().method()==='POST')posts.push(r.request().postData());
        return r.fulfill({json:{checked:now,counts:{save:posts.length},listing:{status:'listed',until:now+900,currency:'ETH',amount:1.25}}});
      }
    }
    errors.push(url.pathname);return r.abort();
  });
  await page.addInitScript(()=>Object.defineProperty(navigator,'share',{value:async x=>{window.shared=x.url}}));
  const tap=selector=>page.locator(selector+':visible').first().tap();
  const open=async hash=>{
    await page.goto(origin+'/#'+hash,{timeout:60000});
    await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:60000});
  };
  async function png(selector){
    const file=page.waitForEvent('download');
    await tap(selector);
    const item=await file;
    assert(item.suggestedFilename().endsWith('.png'));
    assert((await stat(await item.path())).size>10000);
  }
  await open('bear-258');
  await page.getByText(/1.25 ETH/).waitFor();
  await tap('.editionActions button:first-child');
  await page.getByText(/Saved 1/).waitFor();
  assert.deepEqual(posts,['react=save']);
  await tap('.editionActions button:nth-last-child(2)');
  await page.waitForFunction(()=>window.shared===location.href);
  await png('.editionActions button:last-child');
  await page.keyboard.press('Escape');
  await tap('#skyBar [data-sky=menu]');await tap('[data-sky=favs]');
  await page.locator('.skyCards button').waitFor();
  console.log('PASS direct link, share URL, mock quote, local favourite, single reaction and certificate');
  await page.evaluate(()=>location.hash='passport');
  await png('[data-sky=stamp]');
  await page.keyboard.press('Escape');
  await tap('#skyBar [data-sky=camera]');await tap('[data-sky=shootLotus]');
  await tap('[data-sky=cycle]');await tap('[data-sky=nextpose]');await png('[data-sky=snap]');
  await tap('[data-sky=close]');
  console.log('PASS passport, lighting, pose and camera downloads');
  await page.evaluate(id=>location.hash='exhibition-'+id,id);
  await page.locator('#wealthGate').waitFor();
  assert.equal(await page.locator('#gRemaining').count(),0);
  await tap('#wealthGate [data-wealth="23"]');
  await page.locator('#gRemaining').waitFor();
  const start=await page.locator('#gRemaining').textContent();
  await page.waitForFunction(s=>document.querySelector('#gRemaining').textContent!==s,start);
  await tap('#gShare');await page.waitForFunction(()=>window.shared===location.href);
  await png('#gCert');
  expired=true;
  await page.reload({timeout:60000});
  await tap('#wealthGate [data-wealth="23"]');
  await page.getByText('Exhibition ended',{exact:true}).waitFor();
  assert.equal(await page.locator('#gCert').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS active exhibition, live countdown, link, certificate and expired exhibition');
}finally{await browser.close()}
