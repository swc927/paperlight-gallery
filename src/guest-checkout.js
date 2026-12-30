import {connectWallet,validateOrder,sendPayment} from './guest-wallet.js';
import {openSeaItem} from './opensea.js';

const home='https://phantabear.com';
const primary=[home,'https://www.phantabear.com'].includes(location.origin);
export const endpoint=(primary?location.origin:home)+'/guest.php?action=';
const storage='paperlight-vvip-receipt';
const hashPattern=/^0x[a-fA-F0-9]{64}$/;
const idPattern=/^[a-f0-9]{32}$/;
export const dateLabel=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';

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

function receipt(){
  try{
    const r=JSON.parse(localStorage.getItem(storage));
    if((!r.id||idPattern.test(r.id))&&hashPattern.test(r.hash))return r;
  }catch{}
}
function remember(r){
  try{if(r)localStorage.setItem(storage,JSON.stringify(r));else localStorage.removeItem(storage)}catch{}
}
const external=' target="_blank" rel="noopener noreferrer"';
const fee='<p class="gFee"><strong>0.01 ETH</strong> + gas · Ethereum Mainnet<br>One calendar month · No renewal</p>';
const rights='I own this PhantaBear and have permission to display its artwork publicly here for one month.';

export function checkout({card,show,refresh}){
  let timer,version=0,locked=false;
  const get=s=>card.querySelector(s);
  const current=v=>v===version;
  function clear(){
    clearTimeout(timer);version++;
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
  function start(){
    if(!primary||window.top!==window.self){
      render('VVIP · Collectors’ Salon','Exhibit your bear',fee+
        '<p>Reservations and payment checks are available on the gallery’s main site.</p>'+
        '<a class="gGold" href="'+home+'/#vvip"'+external+'>Open phantabear.com ↗</a>');
      return;
    }
    render('01   /   03     ·     Exhibition','Exhibit your bear',fee+
      '<form><label>PhantaBear number<input name="number" inputmode="numeric" pattern="[0-9]{1,5}" maxlength="5" placeholder="Enter your bear’s number" required></label>'+
      '<button type="submit" class="gGold">Check bear</button></form>'+
      '<button id="gResume">Already paid? Check payment</button>');
    get('#gResume').onclick=()=>recover(receipt());
    get('input').focus({preventScroll:true});
    submit(async v=>{
      const n=String(Number(get('input').value));
      if(!openSeaItem('PhantaBear',n))throw Error('Enter a valid PhantaBear number.');
      note('Looking up the bear and its original artwork…');
      const info=await api('check&number='+n);
      if(!current(v))return;
      if(!info.enabled)throw Error('Reservations are paused. You can still check a previous transfer.');
      if(info.number!==n||!/^https:\/\/raw2\.seadn\.io\/ethereum\/0x[0-9a-f]{40}\/[a-f0-9]{32}\.png$/i.test(info.original))
        throw Error('The original print could not be verified.');
      artwork(info);
    });
  }

  function artwork(info){
    const {number,size,sha256}=info;
    const known=info.automatic===true&&/^[0-9a-f]{64}$/.test(sha256);
    const resolution=Number.isSafeInteger(size)&&size>0&&size<=5656?size+' × '+size+' px':'PNG';
    const field=known?'':'<label>Original artwork · Up to 8 MiB<input type="file" required accept=".png,image/png"></label>';
    const help=known?'Your original matches the gallery archive. It’s ready to display.':
      'First exhibition? Save the original PNG and choose it once. Future exhibitions can reuse this exact artwork.';
    render('02   /   03     ·     Ownership','PhantaBear #'+number,
      '<div class="gSource">'+(known?'<img alt="PhantaBear #'+number+'">':'')+
      '<div><strong>'+resolution+'</strong><a id="gOriginal"'+external+'>OpenSea original PNG ↗</a></div></div>'+
      '<p>'+help+'</p><form>'+field+
      '<label class="gRights"><input type="checkbox" required>'+rights+'</label>'+
      '<p>Connect the owner’s account in MetaMask. If needed, approve switching to <b>Ethereum Mainnet</b>. You’ll review the payment next.</p>'+
      '<button type="submit" class="gGold">Connect MetaMask &amp; verify</button></form>'+
      '<button id="gRestart">Change bear</button>');
    get('#gOriginal').href=info.original;
    if(known){
      const image=get('.gSource img');
      image.referrerPolicy='no-referrer';
      image.onerror=()=>image.hidden=true;
      image.src=info.original;
    }
    get('#gRestart').onclick=start;
    submit(async v=>{
      const art=get('input[type=file]')?.files[0];
      if(!known&&(!art||art.size>8388608))throw Error('Choose the original PNG up to 8 MiB.');
      note('Waiting for MetaMask…');
      const wallet=await connectWallet();
      if(!current(v))return;
      note('Verifying your ownership and the original print…');
      const source=known?{sourceHash:sha256}:{art};
      const order=await api('prepare',{number,payer:wallet.payer,consent:'yes',...source});
      if(!current(v))return;
      validateOrder(wallet,order,number);
      if(order.recipient!==info.recipient)throw Error('The recipient changed. No payment requested.');
      review(wallet,order);
    });
  }

  function review(wallet,order){
    const {id,number,payer,recipient}=order;
    render('03   /   03     ·     Review','PhantaBear #'+number,fee+
      '<dl><dt>From</dt><dd>'+payer+'</dd><dt>Gallery recipient</dt><dd>'+recipient+'</dd>'+
      '<dt>Public transfer reference</dt><dd>PhantaBear #'+number+' VVIP '+id+'</dd></dl>'+
      '<p>Check the address and gas in MetaMask. ETH transfers are irreversible. This payment only displays the artwork. You keep the NFT.</p>'+
      '<p>Keep the bear until payment is verified. Display starts at activation and ends automatically on the same date and time next month (UTC), or the last day if shorter.</p>'+
      '<form><button type="submit" class="gGold">Pay 0.01 ETH in MetaMask</button></form><button id="gRestart">Back</button>');
    get('#gRestart').onclick=start;
    submit(async v=>{
      if(receipt()?.id===id)return recover(receipt());
      note('Checking the reservation again…');
      const fresh=await api('preflight',{id});
      try{
        validateOrder(wallet,fresh,number);
        if(fresh.recipient!==recipient||fresh.id!==id)throw Error('Payment details changed. Please start again.');
        if(!current(v)){await api('cancel',{id,nonce:fresh.nonce});return}
        locked=true;get('#gRestart').disabled=true;
        note('Review the single transfer in MetaMask. Keep this page open.');
        const hash=await sendPayment(wallet,order);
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
      '<p>Paste the transaction hash from MetaMask Activity. Checking never sends funds. If you already sent ETH, do not pay again.</p>'+
      '<form><label>Ethereum transaction hash<input required spellcheck="false" autocomplete="off" placeholder="0x…" maxlength="66"></label>'+
      '<a hidden id="gExplorer"'+external+'>View on Etherscan ↗</a><button type="submit" class="gGold">Check payment</button></form>'+
      '<button id="gRestart">Back</button>');
    get('#gRestart').onclick=start;
    const input=get('input'),link=get('#gExplorer');
    input.value=saved?.hash||'';
    input.oninput=()=>{clearTimeout(timer);link.hidden=true};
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
        note('Waiting for Ethereum finality. This can take several minutes. Checking again automatically…');
        timer=setTimeout(()=>{if(current(v))get('form').requestSubmit()},22000);
        return;
      }
      if(['active','scheduled','expired'].includes(state)&&openSeaItem('PhantaBear',result.number)){
        if(receipt()?.hash===hash)remember(null);
        render('PhantaBear #'+result.number,({active:'Now on display',scheduled:'Place reserved',expired:'Exhibition ended'})[state],
          '<p>'+dateLabel(result.starts)+'<br>to '+dateLabel(result.expires)+'</p>'+
          '<a href="https://etherscan.io/tx/'+hash+'"'+external+'>View receipt ↗</a>');
        refresh(state==='active'?result.number:undefined);return;
      }
      if(state==='failed'&&receipt()?.hash===hash)remember(null);
      note(state==='failed'?'This transaction failed on Ethereum. No place was activated.':
        'No matching payment found. Check your hash and the transaction details before taking further action.');
    });
    if(automatic)get('form').requestSubmit();
  }
  return {start,clear,get locked(){return locked}};
}
