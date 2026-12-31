import {ownerPhoto,watchOwner} from './guest-photo.js';
import {matchingOriginal} from './guest-original.js';
import {connectWallet,ownedBears,phantaContract,validateOrder,verifyOwner,sendPayment,walletPageSize} from './guest-wallet.js';
import {openSeaItem} from './opensea.js';
import {words as w} from './social-menu.js';
import {isSlot,slotPrice,slotValue,dateLabel,validQuote,validFeed,bookingPicker,
  selectionText,quotePanel,unavailable,receiptLine} from './booking.js';

const home='https://phantabear.com';
const primary=[home,'https://www.phantabear.com'].includes(location.origin);
export const endpoint=(primary?location.origin:home)+'/guest.php?action=';
const storage='paperlight-vvip-receipt';
const hashPattern=/^0x[a-fA-F0-9]{64}$/;
const idPattern=/^[a-f0-9]{32}$/;
export {dateLabel};

export async function api(action,fields){
  const options={cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'};
  if(fields){
    if(!primary)throw Error('Go to phantabear.com to exhibit a bear.');
    const body=new FormData();
    for(const [key,value] of Object.entries(fields))body.append(key,value);
    Object.assign(options,{method:'POST',body,headers:{'X-Gallery':'VVIP'},keepalive:!fields.art});
  }
  let result,response;
  try{
    response=await fetch(endpoint+action,options);
    result=await response.json();
  }catch{throw Error('The salon is unreachable. If you paid, keep the hash and use Check payment.')}
  if(!response.ok)throw Error(result.error||'Could not complete the check. Try again later.');
  return result;
}

// Private browsing can block storage. Keep this tab's hash available even then.
let inMemory;
function receipt(){
  if(inMemory)return inMemory;
  try{
    const r=JSON.parse(localStorage.getItem(storage));
    if((!r.id||typeof r.id==='string'&&idPattern.test(r.id))&&
        typeof r.hash==='string'&&hashPattern.test(r.hash)&&!/^0x0+$/.test(r.hash))
      return {id:r.id||'',hash:r.hash.toLowerCase()};
  }catch{}
}
function remember(r){
  try{
    if(r)localStorage.setItem(storage,JSON.stringify(r));else localStorage.removeItem(storage);
    inMemory=null;
  }catch{inMemory=r}
}
const external=' target="_blank" rel="noopener noreferrer"';
const savedBooking='paperlight-vvip-turn';
const resumeButton='<button id="gResume">Already paid? Check payment</button>';
function tracked(){
  try{
    const r=JSON.parse(localStorage.getItem(savedBooking));
    if(typeof r?.hash==='string'&&hashPattern.test(r.hash)&&
       typeof r.id==='string'&&(!r.id||idPattern.test(r.id)))return {hash:r.hash,id:r.id};
  }catch{}
}
function rememberTurn(saved){
  try{
    if(saved)localStorage.setItem(savedBooking,JSON.stringify(saved));else localStorage.removeItem(savedBooking);
    return true;
  }catch{return false}
}
const rights='I own this PhantaBear and have permission to display its artwork publicly here for one month.';

export function checkout({card,show,refresh}){
  let timer,version=0,locked=false,preview,releasePhoto,quote;
  const get=s=>card.querySelector(s);
  const current=v=>v===version;
  function releasePreview(){
    if(preview){URL.revokeObjectURL(preview);preview=null}
  }
  function clear(){
    releasePreview();clearTimeout(timer);version++;
    releasePhoto?.();releasePhoto=null;
  }
  function render(step,title,markup){
    clear();
    show('<small>'+step+'</small><h2>'+title+'</h2>'+markup+'<p role="status" class="gNote"></p>');
    return version;
  }
  function note(text){get('.gNote').textContent=text}
  function submit(fn){
    const form=get('form'),button=form.querySelector('[type=submit]'),v=version;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(button.disabled||!current(v))return;
      button.disabled=true;
      try{await fn(v)}catch(err){if(current(v))note(err.message)}
      finally{if(current(v))button.disabled=false}
    };
  }
  function start(selected){
    if(!primary||window.top!==window.self){
      render('VVIP · Collectors’ Salon','Exhibit your bear',
        '<p>Reservations and payment checks are available on the gallery’s main site.</p>'+
        '<a class="gGold" href="'+home+'/#vvip"'+external+'>Open phantabear.com ↗</a>');
      return;
    }
    const saved=receipt();
    if(saved)return recover(saved,true);
    selectFrame(isSlot(selected)?selected:undefined);
  }

  // Looking at the queue never asks for a wallet or locks a spot.
  async function selectFrame(selected){
    const title=w('Choose a frame','选择展位','選擇展位');
    const v=render('VVIP · Collectors’ Salon',title,'<p>Checking the exhibition…</p>'+resumeButton);
    get('#gResume').onclick=()=>recover(receipt());
    let feed;
    try{feed=await api('feed')}catch{}
    if(!current(v))return;
    const available=validFeed(feed);
    const body=available?bookingPicker(feed,selected):'<p>'+unavailable()+'</p><button id="gRetry">'+
      w('Retry','重试','重試')+'</button>';
    const saved=tracked();
    render('VVIP · Collectors’ Salon',title,body+
      (saved?'<button id="gTrack">'+w('Check my saved booking','查看已保存的预约','查看已儲存的預約')+'</button>':'')+resumeButton);
    if(saved)get('#gTrack').onclick=()=>recover(saved,true);
    get('#gResume').onclick=()=>recover(receipt());
    if(!available){get('#gRetry').onclick=()=>selectFrame(selected);return}
    const proceed=get('#gContinue');
    function pick(slot){
      selected=slot;
      for(const b of card.querySelectorAll('[data-frame]'))b.setAttribute('aria-pressed',String(+b.dataset.frame===slot));
      get('.bookingDetail').innerHTML=selectionText(feed,slot);
      proceed.disabled=!isSlot(slot)||!feed.enabled;
      proceed.textContent=w('Continue','继续','繼續')+(isSlot(slot)?' · '+slotPrice(slot):'');
    }
    for(const b of card.querySelectorAll('[data-frame]'))b.onclick=()=>pick(+b.dataset.frame);
    proceed.onclick=()=>{
      if(!feed.enabled||!isSlot(selected))return;
      quote=feed.slots[selected];
      choose();
    };
    pick(selected);
  }
  function choose(){
    const v=render('01   /   03     ·     Exhibition','Exhibit your bear',quotePanel(quote)+
      '<button id="gPickFrame">'+w('Change frame','更换展位','更換展位')+'</button>'+
      '<button id="gFind">Find my bears in MetaMask</button>'+
      '<p class="gHelp">Read-only lookup on Ethereum Mainnet. Connect the owning wallet or enter a number below.</p>'+
      '<div id="gOwned" hidden></div>'+
      '<form><label>PhantaBear number<input name="number" inputmode="numeric" pattern="[0-9]{1,5}" maxlength="5" placeholder="Enter your bear’s number" required></label>'+
      '<button type="submit" class="gGold">Check bear</button></form>'+
      resumeButton);
    get('#gPickFrame').onclick=()=>selectFrame(quote.slot);
    const find=get('#gFind'),list=get('#gOwned'),input=get('input'),form=get('form');
    let wallet,reading=false;
    get('#gResume').onclick=()=>recover(receipt());
    find.onclick=()=>discover(0,true);
    list.onclick=e=>{
      const button=e.target.closest('button');
      if(!button||reading||form.querySelector('button').disabled)return;
      if(button.dataset.offset)return discover(Number(button.dataset.offset));
      if(button.dataset.number){
        input.value=button.dataset.number;
        form.requestSubmit();
      }
    };
    async function discover(offset,reconnect=false){
      if(reading||form.querySelector('button').disabled)return;
      reading=true;find.disabled=true;list.hidden=true;
      try{
        if(reconnect){
          note('Choose the owner’s account in MetaMask. Switch to Ethereum Mainnet if asked.');
          wallet=await connectWallet();
          if(!current(v))return;
        }
        note('Reading PhantaBears in this account…');
        const {total,ids}=await ownedBears(wallet,offset);
        if(!current(v))return;
        if(!ids.length){
          note(total?'The list changed. Refresh your bears.':'No PhantaBears found. Check the selected MetaMask account.');
          return;
        }
        const end=offset+ids.length;
        input.value='';
        get('.gHelp').textContent='Ethereum Mainnet · '+wallet.payer.slice(0,6)+'…'+wallet.payer.slice(-4);
        list.innerHTML='<p>Choose a bear · '+(offset+1)+'–'+end+' of '+total+'</p>'+
          '<div class="gNumbers">'+ids.map(n=>'<button data-number="'+n+'">#'+n+'</button>').join('')+'</div>'+
          (offset?'<button data-offset="'+(offset-walletPageSize)+'">Previous</button>':'')+
          (end<total?'<button data-offset="'+end+'">Next</button>':'');
        list.hidden=false;find.textContent='Refresh my bears';note('');
      }catch(err){
        wallet=null;
        if(current(v)){
          get('.gHelp').textContent='Reconnect the owner’s account or enter a number below.';
          note(err.message);
        }
      }finally{
        reading=false;find.disabled=false;
      }
    }
    submit(async v=>{
      if(reading)return note('Finish the MetaMask lookup first.');
      const n=String(Number(input.value));
      if(!openSeaItem('PhantaBear',n))throw Error('Enter a valid PhantaBear number.');
      if(wallet){
        note('Checking ownership of #'+n+' on Ethereum…');
        await verifyOwner(wallet,n);
        if(!current(v))return;
      }
      note('Looking up the bear and its original artwork…');
      const info=await api('check&number='+n);
      if(!current(v))return;
      if(info.enabled!==true)throw Error('Reservations are paused. You can still check a previous transfer.');
      const prefix='https://raw2.seadn.io/ethereum/'+phantaContract+'/';
      if(info.number!==n||!Number.isSafeInteger(info.size)||info.size<1||info.size>5656||
          typeof info.original!=='string'||!info.original.startsWith(prefix)||
          !/^[a-f0-9]{32}\.png$/i.test(info.original.slice(prefix.length))||
          typeof info.sha256!=='string'||!/^[a-f0-9]{64}$/.test(info.sha256))
        throw Error('The original print could not be verified.');
      if(info.automatic===true)artwork(info,wallet);
      else requestPhoto(info,wallet);
    });
  }

  function changedWallet(){
    choose();
    note('The wallet changed. Choose your bear again to verify ownership.');
  }

  function requestPhoto(info,connected){
    const v=render('02   /   03     ·     Ownership','PhantaBear #'+info.number,
      '<p class="gFee"><strong>OpenSea · '+info.size+' × '+info.size+' px</strong><br>Verify ownership to get the original PNG. Save it and select it once for your first exhibition.</p>'+
      '<form><label class="gRights"><input type="checkbox" required>'+rights+'</label>'+
      '<button type="submit" class="gGold">Verify &amp; get original</button></form>'+
      '<p class="gHelp">Read-only check on Ethereum Mainnet. You’ll review the fee before paying.</p>'+
      '<button id="gLocal">I have the original PNG</button><button id="gRestart">Change bear</button>');
    const consent=get('input[type=checkbox]'),local=get('#gLocal');
    get('#gRestart').onclick=choose;
    local.onclick=()=>artwork(info,connected,null,consent.checked);
    submit(async()=>{
      if(!consent.checked)return;
      const controller=new AbortController();
      let off,timeout;
      function stop(){controller.abort();clearTimeout(timeout);off?.()}
      releasePhoto=stop;
      consent.disabled=true;local.disabled=true;
      try{
        note('Checking the owner’s account in MetaMask…');
        const wallet=connected||await connectWallet();
        if(!current(v))return;
        off=watchOwner(wallet.provider,changedWallet);
        timeout=setTimeout(()=>controller.abort(),48000);
        note('Verifying ownership and retrieving the original from OpenSea…');
        const url=await ownerPhoto(wallet,info,controller.signal);
        if(!current(v)){URL.revokeObjectURL(url);return}
        artwork(info,wallet,url,consent.checked);
      }finally{
        if(current(v)){
          stop();releasePhoto=null;
          consent.disabled=false;local.disabled=false;
        }
      }
    });
  }

  function artwork(info,connected,download=null,consented=false){
    const {number,size,sha256}=info;
    const known=info.automatic===true;
    const resolution=size+' × '+size+' px';
    const field=known?'':'<label class="gDrop">Original artwork<span>Choose or drop PNGs</span>'+
      '<input type="file" required multiple accept=".png,image/png"></label><p id="gMatch" role="status"></p>';
    const help=known?'Verified archive match. Your exhibition can reuse this artwork.':download?
      'Save the original above, then choose it from Downloads or Files. Only your selected PNG can be exhibited.':
      'Select one or more original PNGs, up to 8 MiB each. Only the matching file will be uploaded.';
    const v=render('02   /   03     ·     '+(download?'Original verified':'Ownership'),'PhantaBear #'+number,
      '<div class="gSource">'+(known||download?'<img alt="PhantaBear #'+number+'">':'')+
      '<div><strong>'+resolution+'</strong>'+(download?'<a id="gSave">Save original PNG ↓</a>':
        '<a id="gOriginal"'+external+'>OpenSea original PNG ↗</a>')+'</div></div>'+
      '<p>'+help+'</p><form>'+field+
      '<label class="gRights"><input type="checkbox" required>'+rights+'</label>'+
      (download?'':'<p>'+(connected?'Ownership checked in MetaMask. We’ll verify again before payment.':
        'Connect the owner’s account in MetaMask. If asked, approve switching to Ethereum Mainnet.')+' You’ll review the payment next.</p>')+
      '<button type="submit" class="gGold">'+(connected?'Verify &amp; review':'Connect MetaMask &amp; verify')+'</button></form>'+
      '<button id="gRestart">Change bear</button>');
    const grant=get('input[type=checkbox]');
    grant.checked=consented;
    if(download){
      const off=watchOwner(connected.provider,changedWallet);
      releasePhoto=()=>{off?.();URL.revokeObjectURL(download)};
      grant.onchange=()=>{if(!grant.checked)requestPhoto(info,connected)};
      get('.gSource img').src=download;
      const save=get('#gSave');
      save.href=download;save.download='PhantaBear-'+number.padStart(4,'0')+'.png';
    }else get('#gOriginal').href=info.original;
    let art=null,matching=false,selection=0;
    const picker=get('input[type=file]');
    if(known){
      const image=get('.gSource img');
      image.referrerPolicy='no-referrer';
      image.onerror=()=>image.hidden=true;
      image.src=info.original;
    }else{
      const drop=get('.gDrop'),status=get('#gMatch');
      const chooseFiles=async files=>{
        const run=++selection;
        const valid=()=>current(v)&&run===selection;
        matching=true;art=null;picker.required=true;note('');
        drop.querySelector('span').textContent='Choose or drop PNGs';
        releasePreview();if(!download)get('.gSource img')?.remove();
        try{
          const match=await matchingOriginal(files,sha256,valid,(i,n)=>{
            status.textContent='Checking on this device · '+i+' / '+n;
          });
          if(!valid())return;
          if(!match){
            status.textContent='No match. Choose the unchanged original PNG for #'+number+' (up to 8 MiB).';
            return;
          }
          art=match;picker.required=false;
          drop.querySelector('span').textContent='Change PNG';
          status.textContent='Matched #'+number+' · Ready to verify';
          if(download)return;
          const image=document.createElement('img');
          image.alt='PhantaBear #'+number;
          preview=URL.createObjectURL(match);
          image.src=preview;
          get('.gSource').prepend(image);
        }catch{
          if(valid())status.textContent='Could not check these files. Choose an original PNG again.';
        }finally{if(valid())matching=false}
      };
      picker.onchange=()=>chooseFiles([...picker.files]);
      drop.ondragover=e=>{e.preventDefault();if(!picker.disabled)drop.classList.add('dragging')};
      drop.ondragleave=()=>drop.classList.remove('dragging');
      drop.ondrop=e=>{
        e.preventDefault();drop.classList.remove('dragging');
        if(!picker.disabled){
          picker.value='';
          chooseFiles([...e.dataTransfer.files]);
        }
      };
    }
    get('#gRestart').onclick=choose;
    submit(async v=>{
      if(matching)throw Error('Please wait for the local file check to finish.');
      if(!known&&!art)throw Error('Choose the unchanged original PNG before continuing.');
      const consent=get('input[type=checkbox]');
      if(!consent.checked)return;
      if(picker)picker.disabled=true;
      consent.disabled=true;
      try{
        note('Verifying the owner’s account with MetaMask…');
        const wallet=connected||await connectWallet();
        if(!current(v))return;
        await verifyOwner(wallet,number);
        if(!current(v))return;
        note('Confirming ownership and checking the original print with the gallery…');
        const source=known?{sourceHash:sha256}:{art};
        const slot=quote.slot;
        const order=await api('prepare',{number,payer:wallet.payer,consent:'yes',slot,value:slotValue(slot),...source});
        if(!current(v))return;
        validateOrder(wallet,order,number,slot);
        if(!validQuote(order,slot,order.now))throw Error(unavailable());
        if(order.recipient!==info.recipient)throw Error('The recipient changed. No payment requested.');
        review(wallet,order);
      }finally{
        if(picker)picker.disabled=false;
        consent.disabled=false;
      }
    });
  }

  function review(wallet,order){
    const {id,number,payer,recipient,slot}=order,price=slotPrice(slot);
    render('03   /   03     ·     Review','PhantaBear #'+number,quotePanel(order)+
      '<dl><dt>From</dt><dd>'+payer+'</dd><dt>Gallery recipient</dt><dd>'+recipient+'</dd>'+
      '<dt>Public transfer reference</dt><dd>PhantaBear #'+number+' VVIP '+id+'</dd></dl>'+
      '<p>Check the address and gas in MetaMask. ETH transfers are irreversible. This payment only displays the artwork. You keep the NFT.</p>'+
      '<p data-no-translate>'+w(
        'Keep the bear until payment is verified. Verification sets your place in line. Your start may shift if another payment clears first. Your month ends on the same date and time next month (UTC), or on its last day if shorter.',
        '请持有小熊直至付款核验完成。按核验顺序排队，其他人先完成核验时展期可能顺延。展期至下个月相同日期与时间（UTC）结束，若无对应日期则在月底结束。',
        '請持有小熊直至付款核驗完成。依核驗順序排隊，其他人先完成核驗時展期可能順延。展期至下個月相同日期與時間（UTC）結束，若無對應日期則於月底結束。')+'</p>'+
      '<form><button type="submit" class="gGold" data-no-translate>'+w('Pay '+price+' in MetaMask','在 MetaMask 支付 '+price)+
      '</button></form><button id="gRestart">Back</button>');
    get('#gRestart').onclick=()=>start(slot);
    submit(async v=>{
      const pending=receipt();
      if(pending)return recover(pending,true);
      note('Checking the reservation again…');
      const fresh=await api('preflight',{id});
      try{
        validateOrder(wallet,fresh,number,slot);
        if(fresh.recipient!==recipient||fresh.id!==id||typeof fresh.nonce!=='string'||!idPattern.test(fresh.nonce)||!validQuote(fresh,slot,fresh.now))
          throw Error('Payment details changed. Please start again.');
        if(fresh.ahead!==order.ahead||fresh.queued!==order.queued||(fresh.ahead&&fresh.nextStart!==order.nextStart)){
          await api('cancel',{id,nonce:fresh.nonce});
          if(current(v)){
            review(wallet,fresh);
            note(w('The queue changed. Review the new dates before paying.',
              '队列已变化，请先核对新展期再付款。','佇列已變更，請先核對新展期再付款。'));
          }
          return;
        }
        if(!current(v)){await api('cancel',{id,nonce:fresh.nonce});return}
        locked=true;get('#gRestart').disabled=true;
        note('Review the single transfer in MetaMask. Keep this page open.');
        const hash=await sendPayment(wallet,order,slot);
        const saved={id,hash};
        remember(saved);
        if(current(v))recover(saved,true);
        else api('verify',saved).catch(()=>{});
      }catch(err){
        if(!err.paymentUncertain)await api('cancel',{id,nonce:fresh.nonce}).catch(()=>{});
        if(current(v)&&err.paymentUncertain){recover();note(err.message);return}
        if(current(v))get('#gRestart').disabled=false;
        throw err;
      }finally{locked=false}
    });
  }

  function recover(saved,automatic=false){
    const v=render('VVIP · Transfer receipt','Check payment',
      '<p>'+(automatic?'Checking your saved transfer.':'Paste the transaction hash from MetaMask Activity.')+
        ' Checking never sends funds. If you already sent ETH, do not pay again.</p>'+
      '<form><label>Ethereum transaction hash<input required spellcheck="false" autocomplete="off" placeholder="0x…" maxlength="66"></label>'+
      '<a hidden id="gExplorer"'+external+'>View on Etherscan ↗</a><button type="submit" class="gGold">Check payment</button></form>'+
      '<button id="gRestart">Back</button>');
    get('#gRestart').onclick=()=>selectFrame(quote?.slot);
    const input=get('input'),link=get('#gExplorer');
    let attempts=0;
    input.value=saved?.hash||'';
    input.oninput=()=>{clearTimeout(timer);link.hidden=true;attempts=0;note('')};
    submit(async()=>{
      clearTimeout(timer);
      const hash=input.value.trim().toLowerCase();
      if(!hashPattern.test(hash))throw Error('Enter the full transaction hash from MetaMask.');
      const id=saved?.hash===hash?saved.id:'';
      link.href='https://etherscan.io/tx/'+hash;link.hidden=false;
      note('Checking the Ethereum receipt…');
      const result=await api('verify',{hash,id});
      if(!current(v)||input.value.trim().toLowerCase()!==hash)return;
      const state=result.status;
      if(state==='pending'||state==='confirming'){
        note((state==='pending'?'Waiting for the transfer to appear on Ethereum.':'Waiting for Ethereum finality.')+
          ' Checking again automatically. Do not pay again.');
        timer=setTimeout(()=>{if(current(v))get('form').requestSubmit()},Math.min(120000,45000+15000*attempts++));
        return;
      }
      if(['active','scheduled','expired'].includes(state)&&openSeaItem('PhantaBear',result.number)){
        if(!Number.isSafeInteger(result.starts)||!Number.isSafeInteger(result.expires)||
          result.starts<=0||result.starts>=result.expires||result.expires>=253402300800)
          throw Error(w('Keep your transaction hash and try Check payment again.',
            '请保留交易哈希，稍后再次查询付款。','請保留交易雜湊，稍後再次查詢付款。'));
        if(receipt()?.hash===hash)remember(null);
        if(state!=='scheduled'&&tracked()?.hash===hash)rememberTurn(null);
        render('PhantaBear #'+result.number,({active:'Now on display',scheduled:'Place reserved',expired:'Exhibition ended'})[state],
          receiptLine(result)+'<p>'+dateLabel(result.starts)+'<br>to '+dateLabel(result.expires)+'</p>'+
          '<a href="https://etherscan.io/tx/'+hash+'"'+external+'>View receipt ↗</a>'+
          (state==='scheduled'?'<button id="gSaveTurn" data-no-translate></button>':''));
        if(state==='scheduled'){
          const save=get('#gSaveTurn');
          const update=()=>save.textContent=tracked()?.hash===hash?
            w('Forget this booking on this device','清除此设备上的预约记录','清除此裝置上的預約記錄'):
            w('Remember this booking on this device','在此设备上记住本次预约','在此裝置上記住本次預約');
          save.onclick=()=>{
            if(!rememberTurn(tracked()?.hash===hash?null:{hash,id}))
              note(w('Save the transaction hash to check again.','请保存交易哈希，以便再次查询。','請儲存交易雜湊，以便再次查詢。'));
            update();
          };
          update();
        }
        refresh(state==='active'?result.number:undefined);return;
      }
      if(['failed','invalid'].includes(state)&&receipt()?.hash===hash)remember(null);
      note(state==='failed'?'This transaction failed on Ethereum. No place was activated.':
        'No matching payment found. Check your hash and the transaction details before taking further action.');
    });
    if(automatic)get('form').requestSubmit();
  }
  return {start,clear,get locked(){return locked}};
}
