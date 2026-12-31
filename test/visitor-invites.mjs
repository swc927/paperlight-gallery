// Run against the built player or a local preview. No rooms, wallets or live services.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';

const url=new URL(process.env.PLAYER_URL||'../dist/pages/index.html',import.meta.url);
assert(url.protocol==='file:'||['localhost','127.0.0.1'].includes(url.hostname),'Use a local PLAYER_URL.');
const browser=process.argv.includes('--webkit')?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
  const faults=[];
  page.on('pageerror',e=>faults.push(e.message));
  page.setDefaultTimeout(10000);
  const tap=selector=>page.locator(selector).tap();
  const menu=()=>tap('#skyBar [data-sky=menu]');
  const close=()=>tap('#overlay .x');
  const invite=page.locator('#visitorInvite');
  const selected=async mode=>assert.equal(await page.locator('#visitorSettings [aria-pressed=true]').getAttribute('data-visitors'),mode);
  async function open(){
    if(page.url()==='about:blank')await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    else await page.reload({waitUntil:'domcontentloaded',timeout:90000});
    await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:80000});
    await invite.waitFor({state:'attached'});
  }
  async function offer(lang){
    await invite.waitFor({state:'visible',timeout:28000});
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    assert.match(await invite.locator('strong').textContent(),/#\d+/);
    assert.match(await invite.locator('span').textContent(),/[\u3400-\u9fff]/);
    assert.match(await page.locator('#declineVisitor').getAttribute('aria-label'),/[\u3400-\u9fff]/);
    const issues=await invite.evaluate(box=>{
      const r=box.getBoundingClientRect(),bad=[];
      if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)bad.push('off screen');
      for(const e of box.querySelectorAll('button,strong,span')){
        if(e.scrollWidth>e.clientWidth+2)bad.push('overflow '+e.tagName);
      }
      for(const e of document.querySelectorAll('#hud header,#pad,#toast,#hud button:not(#visitorInvite button)')){
        const b=e.getBoundingClientRect();
        if(Math.min(r.right,b.right)>Math.max(r.left,b.left)+1&&Math.min(r.bottom,b.bottom)>Math.max(r.top,b.top)+1)bad.push(e.id||e.tagName);
      }
      return bad;
    });
    assert.deepEqual(issues,[]);
    assert.ok(!await page.locator('body').getAttribute('data-visitor-play'));
    return invite.getAttribute('data-kind');
  }
  await open();
  await offer('zh-Hans');
  await tap('#declineVisitor');
  await invite.waitFor({state:'hidden'});
  assert.ok(!await page.locator('body').getAttribute('data-visitor-play'));
  await menu();await selected('lively');
  assert.equal(await page.locator('#visitorHeading').textContent(),'画廊访客');
  await tap('[data-visitors=watch]');await selected('watch');
  await open();
  await page.waitForFunction(()=>!!document.body.dataset.visitorPair,null,{timeout:28000});
  assert.ok(await invite.isHidden());
  await menu();await selected('watch');
  await tap('[data-visitors=quiet]');await selected('quiet');
  await tap('#languageMenu [lang=zh-Hant]');
  assert.equal(await page.locator('#visitorHeading').textContent(),'畫廊訪客');
  await close();
  await page.waitForFunction(()=>!document.body.dataset.visitorPair);
  assert.ok(await invite.isHidden());
  await page.setViewportSize({width:320,height:568});
  await open();
  await menu();await selected('quiet');
  await tap('[data-visitors=lively]');await selected('lively');
  await close();
  const kind=await offer('zh-Hant');
  await tap('#acceptVisitor');
  await invite.waitFor({state:'hidden'});
  await page.waitForFunction(k=>document.body.dataset.visitorPlay===k,kind);
  assert.deepEqual(faults,[]);
  console.log('PASS Solo visitors play together, honour preferences and accept or decline invitations on a Chinese phone layout.');
}finally{await browser.close()}
