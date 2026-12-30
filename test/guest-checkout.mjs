// Run after building the Pages edition. This stays offline, with no wallet extension
// or network requests. All fixture data exists only in this test process.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const html=await readFile(new URL('../dist/pages/index.html',import.meta.url));
assert.ok(html.includes('gApply'),'Rebuild the Pages edition with --pages to include the VVIP room.');
const origin='https://phantabear.com';
const number='258',id='b'.repeat(32),nonce='c'.repeat(32),hash='0x'+'de'.repeat(32);
const payer='0x'+'ab'.repeat(20),recipient='0x'+'2'.repeat(40);
const original='https://raw2.seadn.io/ethereum/0x'+'3'.repeat(40)+'/'+id+'.png';
const sha256='a'.repeat(64);
const reference='PhantaBear #'+number+' VVIP '+id;
const data='0x'+Buffer.from(reference).toString('hex');
const value='0x'+(10n**16n).toString(16),chainId='0x1';
const order={id,number,payer,recipient,value,chainId,data};
const starts=Date.UTC(2028,0,31,8,5)/1000,expires=Date.UTC(2028,1,29,8,5)/1000;
async function testCheckout(browser,automatic){
  const calls=[],prompts=[],requests=[],previews=[],errors=[];
  let chain='0xaa36a7',checks=0,entry;
  const context=await browser.newContext({offline:true,serviceWorkers:'block',reducedMotion:'reduce',
    viewport:automatic?{width:390,height:844}:{width:1200,height:820},isMobile:automatic,hasTouch:automatic});
  await context.route('**/*',route=>{
    errors.push('Blocked unexpected URL '+route.request().url().slice(0,140));
    return route.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));

  // Self-contained, solid-color test art. Never fetch an NFT or open a local file.
  const art=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=32;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#956240';ctx.fillRect(0,0,32,32);
    return ['image/png','image/jpeg'].map(type=>canvas.toDataURL(type).split(',')[1]);
  }).then(images=>images.map(s=>Buffer.from(s,'base64')));
  await page.route(original,route=>{
    const req=route.request();
    previews.push({method:req.method(),type:req.resourceType(),referer:req.headers().referer});
    return route.fulfill({contentType:'image/png',body:art[0]});
  });
  await page.route(origin+'/**',async route=>{
    try{
      const req=route.request(),url=new URL(req.url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
      if(url.pathname==='/holdings.php')return route.fulfill({json:{}});
      if(url.pathname==='/favicon.ico')return route.fulfill({status:204});
      assert.equal(url.pathname,'/guest.php');
      const action=url.searchParams.get('action');
      const reply=json=>route.fulfill({json});
      if(action==='feed')return reply({enabled:true,now:starts,entries:entry?[entry]:[]});
      if(action==='image'){
        assert.equal(url.searchParams.get('id'),entry?.id);
        return route.fulfill({contentType:'image/jpeg',body:art[1]});
      }
      requests.push(action);
      if(action==='check'){
        assert.equal(req.method(),'GET');
        assert.equal(url.searchParams.get('number'),number);
        return reply({enabled:true,number,original,recipient,automatic,sha256,size:1600});
      }
      assert.equal(req.method(),'POST');
      assert.equal(req.headers()['x-gallery'],'VVIP');
      const form=await new Response(req.postDataBuffer(),{headers:req.headers()}).formData();
      const fields=Object.fromEntries(form);
      if(action==='prepare'){
        if(automatic){
          assert.deepEqual(fields,{number,payer,consent:'yes',sourceHash:sha256});
          return reply(order);
        }
        const {art:file,...rest}=fields;
        assert.deepEqual(rest,{number,payer,consent:'yes'});
        assert.equal(file.type,'image/png');
        assert.deepEqual(Buffer.from(await file.arrayBuffer()),art[0]);
        return reply(order);
      }
      if(action==='preflight'){
        assert.deepEqual(fields,{id});
        return reply({...order,nonce});
      }
      if(action==='cancel'){
        assert.deepEqual(fields,{id,nonce});
        return reply({ok:true});
      }
      assert.equal(action,'verify');
      assert.deepEqual(fields,{id,hash});
      if(++checks===1)return reply({status:'confirming'});
      entry={id,number,starts,expires};
      return reply({status:'active',...entry});
    }catch(e){
      errors.push(e.message);
      await route.fulfill({status:400,json:{error:'Test fixture mismatch'}});
    }
  });

  // First prompt is explicitly declined. A second, deliberate click produces
  // a mock hash. Calls remain observable after a reload during confirmation.
  await page.exposeFunction('walletFixture',({method,params})=>{
    calls.push({method,params});
    if(method==='eth_requestAccounts'||method==='eth_accounts')return [payer];
    if(method==='eth_chainId')return chain;
    if(method==='wallet_switchEthereumChain'){chain=params[0].chainId;return null}
    if(method==='eth_sendTransaction'){
      prompts.push(params);
      return prompts.length===1?{code:4001}:hash;
    }
    errors.push('Unexpected wallet request '+method);
    throw Error('Unsupported test request');
  });
  await page.addInitScript(()=>{
    const provider={async request(args){
      const reply=await window.walletFixture(args);
      if(reply?.code)throw reply;
      return reply;
    }};
    window.addEventListener('eip6963:requestProvider',()=>{
      const detail={info:{rdns:'io.metamask'},provider};
      window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail}));
    });
  });

  const button=name=>page.getByRole('button',{name,exact:true});
  const open=async()=>page.locator('#gApply').click({timeout:60000});
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('paperlight-vvip-receipt')));
  const clickConnect=()=>button('Connect MetaMask & verify').click();
  const pay=()=>button('Pay 0.01 ETH in MetaMask').click();
  try{
    await page.goto(origin+'/#vvip',{timeout:60000});
    await open();
    const input=page.getByLabel('PhantaBear number');
    await input.fill('10001');
    await button('Check bear').click();
    await page.getByText('Enter a valid PhantaBear number.').waitFor();
    assert.deepEqual(requests,[]);
    await input.fill(number);
    await button('Check bear').click();
    const consent=page.getByLabel(/I own this PhantaBear/);
    await consent.waitFor();
    assert.equal(await page.getByRole('link',{name:/original PNG/i}).getAttribute('href'),original);
    assert.match(await page.locator('#gCard').innerText(),/1600\s*×\s*1600/);
    if(automatic){
      assert.equal(await page.locator('#gCard input[type=file]').count(),0);
      const preview=page.getByRole('img',{name:'PhantaBear #'+number,exact:true});
      assert.equal(await preview.getAttribute('src'),original);
      await preview.evaluate(img=>img.decode());
      assert.ok(await preview.isVisible());
    }else{
      assert.equal(await page.locator('#gCard img').count(),0);
      const file=page.getByLabel(/Original artwork/);
      await clickConnect();
      assert.ok(await file.evaluate(el=>el.validity.valueMissing));
      await file.setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:art[0]});
    }
    await clickConnect();
    assert.ok(await consent.evaluate(el=>el.validity.valueMissing));
    assert.deepEqual(calls,[]);
    assert.deepEqual(requests,['check']);

    await consent.check();
    await clickConnect();
    await page.getByText(reference,{exact:true}).waitFor();
    for(const text of [payer,recipient,'0.01 ETH'])await page.getByText(text,{exact:true}).waitFor();
    assert.deepEqual(requests,['check','prepare']);
    assert.deepEqual(calls.filter(c=>c.method==='wallet_switchEthereumChain'),
      [{method:'wallet_switchEthereumChain',params:[{chainId}]}]);
    assert.deepEqual(prompts,[]);

    const transfer=[{from:payer,to:recipient,chainId,value,data}];
    await pay();
    await page.getByText('Request cancelled in MetaMask.').waitFor();
    assert.deepEqual(prompts,[transfer]);
    assert.deepEqual(requests,['check','prepare','preflight','cancel']);
    assert.equal(await saved(),null);
    await pay();
    await page.getByText(/Waiting for Ethereum finality/).waitFor();
    assert.deepEqual(prompts,[transfer,transfer]);
    assert.deepEqual(await saved(),{id,hash});
    const walletCount=calls.length;

    await page.reload({timeout:60000});
    await open();
    await button('Already paid? Check payment').click();
    assert.equal(await page.getByLabel('Ethereum transaction hash').inputValue(),hash);
    const [print]=await Promise.all([
      page.waitForResponse(origin+'/guest.php?action=image&id='+id),
      button('Check payment').click()
    ]);
    assert.deepEqual(await print.body(),art[1]);
    await page.getByRole('heading',{name:'Now on display'}).waitFor();
    assert.match(await page.getByRole('dialog',{name:'VVIP exhibition'}).innerText(),
      /2028-01-31 08:05 UTC\s+to 2028-02-29 08:05 UTC/);
    assert.equal(await page.getByRole('link',{name:/View receipt/}).getAttribute('href'),
      'https://etherscan.io/tx/'+hash);
    assert.equal(await saved(),null);
    await button('Close panel').click();
    await page.locator('#gHint').filter({hasText:'1 on view'}).waitFor();
    assert.equal(calls.length,walletCount,'Recovery must never prompt the wallet.');
    assert.deepEqual(requests,['check','prepare','preflight','cancel','preflight','verify','verify']);
    assert.deepEqual(previews,automatic?[{method:'GET',type:'image',referer:undefined}]:[]);
    assert.deepEqual(errors,[]);
    console.log('PASS offline VVIP',automatic?'automatic lookup':'first upload','with consent, cancellation, simulated payment and recovery.');
  }catch(e){
    console.error('Checkout diagnostics', {automatic,requests,errors,methods:calls.map(c=>c.method)});
    throw e;
  }finally{
    await context.close();
  }
}

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined});
try{
  await testCheckout(browser,false);
  await testCheckout(browser,true);
}finally{
  await browser.close();
}
