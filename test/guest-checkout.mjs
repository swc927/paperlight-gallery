// Run after building the Pages edition. This stays offline, with no wallet extension
// or network requests. All fixture data exists only in this test process.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const html=await readFile(new URL('../dist/pages/index.html',import.meta.url));
assert.ok(html.includes('gApply'),'Rebuild the Pages edition with --pages to include the VVIP room.');
const origin='https://phantabear.com';
const number='258',id='b'.repeat(32),nonce='c'.repeat(32),hash='0x'+'de'.repeat(32);
const payer='0x'+'ab'.repeat(20),recipient='0x'+'2'.repeat(40);
const contract='0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
const original='https://raw2.seadn.io/ethereum/'+contract+'/'+id+'.png';
const word=n=>n.toString(16).padStart(64,'0');
const reference='PhantaBear #'+number+' VVIP '+id;
const data='0x'+Buffer.from(reference).toString('hex');
const value='0x'+(10n**16n).toString(16),chainId='0x1';
const order={id,number,payer,recipient,value,chainId,data};
const starts=Date.UTC(2028,0,31,8,5)/1000,expires=Date.UTC(2028,1,29,8,5)/1000;
async function testCheckout(browser,automatic,discover=false,photo=false){
  const touch=automatic||discover||photo;
  const initial=photo?['check','photo']:['check'];
  const calls=[],prompts=[],requests=[],previews=[],errors=[];
  let chain='0xaa36a7',checks=0,entry,wrongOwner=false;
  let allowPhoto=false,selectedFile=false,checksAtPhoto=0;
  const ownerChecks=()=>calls.filter(c=>c.method==='eth_call'&&c.params[0].data.startsWith('0x6352211e')).length;
  const context=await browser.newContext({offline:true,serviceWorkers:'block',reducedMotion:'reduce',
    viewport:touch?{width:390,height:844}:{width:1200,height:820},isMobile:touch,hasTouch:touch});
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
    const images=['image/png','image/jpeg'].map(type=>canvas.toDataURL(type).split(',')[1]);
    ctx.fillStyle='#000';ctx.fillRect(0,0,32,32);
    return [...images,canvas.toDataURL('image/png').split(',')[1]];
  }).then(images=>images.map(s=>Buffer.from(s,'base64')));
  const size=art[0].readUInt32BE(16);
  assert.equal(size,art[0].readUInt32BE(20));
  const sha256=createHash('sha256').update(art[0]).digest('hex');
  await page.route(original,route=>{
    const req=route.request();
    previews.push({method:req.method(),type:req.resourceType(),referer:req.headers().referer});
    return route.fulfill({contentType:'image/png',body:art[0]});
  });
  await page.route(origin+'/**',async route=>{
    try{
      const req=route.request(),url=new URL(req.url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
      if(url.pathname==='/transfer.php')return route.fulfill({json:{block:1,pending:0,changed:false}});
      if(url.pathname==='/holdings.php')return route.fulfill({json:{}});
      if(url.pathname==='/favicon.ico')return route.fulfill({status:204});
      if(url.pathname==='/prints.php'){
        requests.push('photo');
        assert.ok(photo&&allowPhoto&&!wrongOwner,'Photo requested without the owner and consent');
        assert.equal(req.method(),'POST');
        assert.equal(req.headers()['x-gallery'],'photos');
        assert.equal(url.search,'');
        const fields=await new Response(req.postDataBuffer(),{headers:req.headers()}).formData();
        assert.deepEqual([...fields.keys()].sort(),['account','number']);
        assert.deepEqual(Object.fromEntries(fields),{number,account:payer});
        checksAtPhoto=ownerChecks();
        assert.ok(checksAtPhoto>0);
        return route.fulfill({contentType:'image/png',headers:{'X-Print-Size':String(size)},body:art[0]});
      }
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
        return reply({enabled:true,number,original,recipient,automatic,sha256,size});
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
        assert.ok(selectedFile,'Preparing an exhibition requires a visitor-selected original');
        const {art:file,...rest}=fields;
        assert.deepEqual(rest,{number,payer,consent:'yes'});
        assert.equal(file.type,'image/png');
        assert.equal(file.name,'original.png');
        assert.equal(form.getAll('art').length,1);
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
    if(method==='eth_blockNumber'&&discover)return '0x1234';
    if(method==='eth_call'){
      const [tx,tag]=params;
      assert.equal(tx.to,contract);
      const owner=payer.slice(2).padStart(64,'0');
      if(tx.data==='0x6352211e'+word(Number(number))&&tag==='latest')return '0x'+(wrongOwner?'f'.repeat(40).padStart(64,'0'):owner);
      if(discover&&tag==='0x1234'){
        if(tx.data==='0x70a08231'+owner)return '0x'+word(2);
        if(tx.data==='0x2f745c59'+owner+word(0))return '0x'+word(Number(number));
        if(tx.data==='0x2f745c59'+owner+word(1))return '0x'+word(259);
      }
    }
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
  async function open(){
    // The default bear has a gold-lettered bag only. Pick an eligible avatar
    // for both the first visit and the saved-receipt recovery after reload.
    const before=calls.length;
    await page.locator('#wealthGate').waitFor({timeout:60000});
    assert.equal(await page.locator('#gApply,#wealthGate [data-wealth="0"]').count(),0);
    await page.locator('#wealthGate [data-wealth="23"]').click();
    await page.locator('#gApply').waitFor();
    assert.equal(calls.length,before,'Choosing a character must not prompt the wallet');
    await page.locator('#gApply').click();
  }
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('paperlight-vvip-receipt')));
  const clickConnect=()=>button(discover||photo?'Verify & review':'Connect MetaMask & verify').click();
  const pay=()=>button('Pay 0.01 ETH in MetaMask').click();
  try{
    await page.goto(origin+'/#vvip',{timeout:60000});
    await open();
    const input=page.getByLabel('PhantaBear number');
    await input.fill('10001');
    await button('Check bear').click();
    await page.getByText('Enter a valid PhantaBear number.').waitFor();
    assert.deepEqual(requests,[]);
    assert.deepEqual(calls,[]);
    if(discover){
      await button('Find my bears in MetaMask').click();
      await button('#259').waitFor();
      assert.deepEqual(requests,[]);
      await button('#'+number).click();
    }else{
      await input.fill(number);
      await button('Check bear').click();
    }
    const consent=page.locator('#gCard input[type=checkbox]');
    await consent.waitFor();
    assert.equal(ownerChecks(),discover?1:0);
    const beforeConsent=calls.length;
    if(automatic){
      assert.equal(await page.getByRole('link',{name:/original PNG/i}).getAttribute('href'),original);
      assert.match(await page.locator('#gCard').innerText(),/32\s*×\s*32/);
      assert.equal(await page.locator('#gCard input[type=file]').count(),0);
      const preview=page.getByRole('img',{name:'PhantaBear #'+number,exact:true});
      assert.equal(await preview.getAttribute('src'),original);
      await preview.evaluate(img=>img.decode());
      assert.ok(await preview.isVisible());
    }else{
      const save=page.locator('a#gSave[download]');
      const fetchPhoto=button('Verify & get original');
      assert.equal(await page.locator('#gCard img:visible').count(),0);
      assert.ok(!await save.isVisible());
      assert.ok(!await consent.isChecked());
      if(await fetchPhoto.isEnabled())await fetchPhoto.click();
      assert.equal(calls.length,beforeConsent);
      assert.deepEqual(requests,['check']);
      assert.deepEqual(previews,[]);
      if(photo){
        await consent.check();
        wrongOwner=true;
        await fetchPhoto.click();
        await page.getByText(/does not own PhantaBear/).waitFor();
        assert.deepEqual(requests,['check']);
        assert.deepEqual(prompts,[]);
        assert.ok(!await save.isVisible());
        const rejected=ownerChecks();
        wrongOwner=false;allowPhoto=true;
        await fetchPhoto.click();
        await save.waitFor();
        allowPhoto=false;
        assert.ok(checksAtPhoto>rejected,'Owner checked before requesting the PNG');
        assert.ok(ownerChecks()>checksAtPhoto,'Ownership rechecked after fetching the PNG');
        assert.match(await save.getAttribute('href'),/^blob:/);
        const preview=page.locator('#gCard img:visible').first();
        await preview.evaluate(img=>img.decode());
        assert.equal(await preview.evaluate(img=>img.naturalWidth),size);
        const [download]=await Promise.all([page.waitForEvent('download'),save.click()]);
        assert.deepEqual(await readFile(await download.path()),art[0]);
        assert.deepEqual(requests,initial);
        assert.deepEqual(prompts,[]);
      }else{
        await page.locator('#gLocal').click();
      }
      const file=page.locator('.gDrop input[type=file]');
      await file.waitFor({state:'attached'});
      assert.equal(await file.evaluate(el=>el.files.length),0);
      await clickConnect();
      assert.ok(await file.evaluate(el=>el.validity.valueMissing));
      assert.deepEqual(requests,initial);
      assert.deepEqual(prompts,[]);
      const other={name:'another.png',mimeType:'image/png',buffer:art[2]};
      await file.setInputFiles(other);
      await page.getByText(/No match. Choose/).waitFor();
      if(!photo)assert.ok(!await page.locator('#gCard img').count());
      assert.deepEqual(requests,initial);
      selectedFile=true;
      if(discover){
        await page.locator('.gDrop').evaluate((box,files)=>{
          const transfer=new DataTransfer();
          for(const file of files){
            const png=Uint8Array.from(atob(file),s=>s.charCodeAt(0));
            transfer.items.add(new File([png],'visitor.png',{type:'image/png'}));
          }
          box.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}));
        },[art[2],art[0]].map(bytes=>bytes.toString('base64')));
      }else{
        await file.setInputFiles([other,{name:'visitor.png',mimeType:'image/png',buffer:art[0]}]);
      }
      await page.getByText(/Matched #258/).waitFor();
      assert.match(await page.locator('#gCard img').first().getAttribute('src'),/^blob:/);
    }
    if(photo){
      assert.ok(await consent.isChecked(),'Permission carries over only from the owner’s explicit consent');
    }else{
      await clickConnect();
      assert.ok(await consent.evaluate(el=>el.validity.valueMissing));
      assert.equal(calls.length,beforeConsent);
    }
    assert.deepEqual(requests,initial);
    assert.ok(await page.locator('#gCard').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'mobile artwork step width');

    const beforePrepare=ownerChecks();
    await consent.check();
    if(discover){
      wrongOwner=true;
      await clickConnect();
      await page.getByText(/does not own PhantaBear/).waitFor();
      assert.deepEqual(requests,initial);
      assert.deepEqual(prompts,[]);
      wrongOwner=false;
    }
    await clickConnect();
    await page.getByText(reference,{exact:true}).waitFor();
    for(const text of [payer,recipient,'0.01 ETH'])await page.getByText(text,{exact:true}).waitFor();
    assert.deepEqual(requests,[...initial,'prepare']);
    assert.deepEqual(calls.filter(c=>c.method==='wallet_switchEthereumChain'),
      [{method:'wallet_switchEthereumChain',params:[{chainId}]}]);
    assert.deepEqual(prompts,[]);

    assert.equal(ownerChecks()-beforePrepare,discover?2:1);
    // A rejected typed-number lookup needs a fresh connection. Inventory
    // selections have already established the owner's account.
    assert.equal(calls.filter(c=>c.method==='eth_requestAccounts').length,photo&&!discover?2:1);
    const transfer=[{from:payer,to:recipient,chainId,value,data}];
    await pay();
    await page.getByText('Request cancelled in MetaMask.').waitFor();
    assert.deepEqual(prompts,[transfer]);
    assert.deepEqual(requests,[...initial,'prepare','preflight','cancel']);
    assert.equal(await saved(),null);
    await pay();
    await page.getByText(/Waiting for Ethereum finality/).waitFor();
    assert.deepEqual(prompts,[transfer,transfer]);
    assert.deepEqual(await saved(),{id,hash});
    const walletCount=calls.length;

    await page.reload({timeout:60000});
    const [print]=await Promise.all([
      page.waitForResponse(origin+'/guest.php?action=image&id='+id),
      open()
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
    assert.deepEqual(requests,[...initial,'prepare','preflight','cancel','preflight','verify','verify']);
    assert.deepEqual(previews,automatic?[{method:'GET',type:'image',referer:undefined}]:[]);
    assert.deepEqual(errors,[]);
    console.log('PASS offline VVIP',automatic?'archive reuse':photo?(discover?'verified wallet download and separate upload':'verified typed number download and separate upload'):discover?'wallet discovery and drop':'manual number and multiple PNGs','with consent, cancellation, simulated payment and recovery.');
  }catch(e){
    console.error('Checkout diagnostics', {automatic,discover,photo,requests,errors,methods:calls.map(c=>c.method)});
    throw e;
  }finally{
    await context.close();
  }
}

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined});
try{
  await testCheckout(browser,false);
  await testCheckout(browser,true);
  await testCheckout(browser,false,true);
  await testCheckout(browser,false,true,true);
  await testCheckout(browser,false,false,true);
}finally{
  await browser.close();
}
