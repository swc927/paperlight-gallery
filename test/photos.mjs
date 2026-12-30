// Start the local PHP preview first. These tests never contact a wallet or send
// a lookup to any server. Only GETs to the local preview can leave Chromium.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const target=new URL(process.env.PLAYER_URL||'http://127.0.0.1:19923/prints.php');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(target.hostname)&&
  ['http:','https:'].includes(target.protocol)&&target.pathname==='/prints.php',
  'Use a local PHP preview with PLAYER_URL ending in /prints.php');
const owner='0x'+'ac'.repeat(20),other='0x'+'db'.repeat(20);
const denied='This account does not own that PhantaBear.';

async function exercise(browser,touch){
  const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,
    viewport:touch?{width:390,height:844}:{width:1280,height:820},isMobile:touch,hasTouch:touch});
  try{
    const errors=[],events=[];
    let account=owner,scenario='wrong owner';
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',error=>errors.push(error.message));
    const png=Buffer.from(await page.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1;
      canvas.getContext('2d').fillRect(0,0,1,1);
      return canvas.toDataURL('image/png').split(',')[1];
    }),'base64');

    await context.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      try{
        assert.equal(url.origin,target.origin,'Unexpected third-party request');
        if(request.method()==='GET')return route.continue();
        assert.equal(request.method(),'POST');
        assert.equal((await request.allHeaders()).origin,target.origin);
        assert.equal(url.pathname,target.pathname);
        assert.equal(request.headers()['x-gallery'],'photos');
        const form=await new Response(request.postDataBuffer(),{headers:request.headers()}).formData();
        assert.deepEqual([...form.keys()].sort(),['account','number']);
        assert.equal(form.get('number'),'258');
        assert.equal(form.get('account'),owner);
        events.push('lookup');
        if(scenario==='wrong owner')return route.fulfill({status:422,json:{error:denied}});
        if(scenario==='account switch')account=other;
        return route.fulfill({contentType:'image/png',headers:{'X-Print-Size':'1'},body:png});
      }catch(error){
        errors.push(error.message);
        return route.abort();
      }
    });
    await page.exposeFunction('mockWalletRequest',method=>{
      events.push(method);
      if(!['eth_requestAccounts','eth_accounts'].includes(method)){
        errors.push('Unexpected wallet operation '+method);
        throw Error('Unsupported request');
      }
      return [account];
    });
    await context.addInitScript(()=>{
      const emitter=new EventTarget();
      const provider={
        request:({method})=>window.mockWalletRequest(method),
        on:(name,fn)=>emitter.addEventListener(name,fn),
        removeListener:(name,fn)=>emitter.removeEventListener(name,fn)
      };
      window.mockAccountChange=()=>emitter.dispatchEvent(new Event('accountsChanged'));
      const info={rdns:'io.metamask',name:'MetaMask',uuid:'94db3057-5401-4183-8cef-bfe6563f5172'};
      window.addEventListener('eip6963:requestProvider',()=>{
        window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info,provider}}));
      });
    });
    await page.goto(target.href);
    const articles=page.locator('.grid article');
    const cards=await articles.allTextContents();
    assert.equal(cards.length,12);
    assert.equal(await page.locator('input[type=file]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow');
    await page.locator('a[href*="page=2"]').first().click();
    assert.equal(new URL(page.url()).searchParams.get('page'),'2');
    assert.equal(await articles.count(),12);
    assert.notDeepEqual(await articles.allTextContents(),cards);
    await page.goto(target.href);

    const lookup=page.locator('#lookup'),message=page.locator('#message');
    const original=page.locator('img#original'),save=page.locator('#save');
    await page.locator('#number').fill('258');
    assert.deepEqual(events,[]);
    await lookup.click();
    await message.filter({hasText:denied}).waitFor();
    assert.equal(events[0],'eth_requestAccounts');
    assert.equal(events.filter(e=>e==='lookup').length,1);
    assert.ok(await original.isHidden()&&await save.isHidden());

    scenario='account switch';
    events.length=0;
    await lookup.click();
    await message.filter({hasText:/selected account changed/i}).waitFor();
    assert.ok(events.includes('lookup')&&events.lastIndexOf('eth_accounts')>events.indexOf('lookup'));
    assert.ok(await original.isHidden()&&await save.isHidden(),'A changed account cannot see a stale preview');

    account=owner;
    scenario='owner';
    events.length=0;
    await lookup.click();
    await original.waitFor();
    await original.evaluate(img=>img.decode());
    assert.deepEqual(await original.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[1,1]);
    assert.equal(events.filter(e=>e==='lookup').length,1);
    assert.ok(events.lastIndexOf('eth_accounts')>events.indexOf('lookup'));
    const [download]=await Promise.all([page.waitForEvent('download'),save.click()]);
    assert.match(download.suggestedFilename(),/258.*[.]png$/i);
    assert.deepEqual(await readFile(await download.path()),png);
    await page.evaluate(()=>window.mockAccountChange());
    await message.filter({hasText:/selected account changed/i}).waitFor();
    assert.ok(await original.isHidden()&&await save.isHidden());
    assert.equal(await original.getAttribute('src'),null);
    assert.equal(await save.getAttribute('href'),null);
    assert.deepEqual(errors,[]);
    console.log('PASS',touch?'touch':'desktop','photo pages, account checks, source preview and exact PNG download');
  }finally{await context.close()}
}

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined});
try{
  await exercise(browser,false);
  await exercise(browser,true);
}finally{await browser.close()}
