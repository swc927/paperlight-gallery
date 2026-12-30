// Static photo lookup. No game or checkout code is loaded by this page.
(()=>{
  'use strict';
  const el=id=>document.getElementById(id);
  const form=el('find'),button=el('lookup'),message=el('message'),input=el('number');
  const original=el('original'),result=el('result'),save=el('save');
  const market='https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/';
  let resource=null,provider=null,epoch=0;
  const clear=()=>{
    epoch++;
    result.hidden=true;
    original.removeAttribute('src');
    save.removeAttribute('href');
    if(resource)URL.revokeObjectURL(resource);
    resource=null;
    message.textContent='';
  };
  input.addEventListener('input',clear);
  window.addEventListener('pagehide',clear);
  function changed(){
    clear();
    message.textContent='The selected account changed. Check the number again.';
  }

  async function metamask(){
    if(provider)return provider;
    const other=new Set();
    const announced=await new Promise(resolve=>{
      const finish=p=>{
        window.removeEventListener('eip6963:announceProvider',announce);
        clearTimeout(timer);
        resolve(p);
      };
      const announce=({detail})=>{
        if(detail?.info?.rdns==='io.metamask'&&typeof detail.provider?.request==='function')finish(detail.provider);
        else if(detail?.provider)other.add(detail.provider);
      };
      const timer=setTimeout(()=>finish(null),220);
      window.addEventListener('eip6963:announceProvider',announce);
      window.dispatchEvent(new Event('eip6963:requestProvider'));
    });
    const injected=window.ethereum;
    const list=Array.isArray(injected?.providers)?injected.providers:[injected];
    provider=announced||list.find(p=>p?.isMetaMask===true&&!p.isCoinbaseWallet&&!p.isBraveWallet&&
      !other.has(p)&&typeof p.request==='function');
    return provider;
  }

  const selected=accounts=>Array.isArray(accounts)&&typeof accounts[0]==='string'&&
    /^0x[a-fA-F0-9]{40}$/.test(accounts[0])?accounts[0].toLowerCase():'';
  form.onsubmit=async e=>{
    e.preventDefault();
    if(button.disabled)return;
    clear();
    const number=String(Number(input.value));
    if(!/^(?:0|[1-9][0-9]{0,3}|10000)$/.test(number)){
      message.textContent='Enter a valid PhantaBear number.';return;
    }
    button.disabled=true;
    const version=epoch;
    const active=()=>epoch===version;
    const abort=new AbortController();
    let timer;
    try {
      message.textContent='Waiting for MetaMask…';
      const wallet=await metamask();
      if(!active())return;
      if(!wallet){
        message.textContent='Open this page in the MetaMask browser or use the MetaMask extension.';return;
      }
      wallet.removeListener?.('accountsChanged',changed);
      wallet.removeListener?.('disconnect',changed);
      const account=selected(await wallet.request({method:'eth_requestAccounts'}));
      if(!active())return;
      if(!account){message.textContent='Select a MetaMask account.';return}
      wallet.on?.('accountsChanged',changed);
      wallet.on?.('disconnect',changed);
      message.textContent='Checking ownership on Ethereum and fetching the original…';
      const body=new FormData();
      body.set('number',number);body.set('account',account);
      timer=setTimeout(()=>abort.abort(),48000);
      const response=await fetch('/prints.php',{method:'POST',body,credentials:'omit',redirect:'error',
        signal:abort.signal,cache:'no-store',headers:{'X-Gallery':'photos'}});
      if(!active())return;
      if(!response.ok){
        const data=await response.json();
        if(active())message.textContent=data.error||'Photo unavailable. Try again later.';
        return;
      }
      const side=Number(response.headers.get('X-Print-Size')),image=await response.blob();
      if(!Number.isSafeInteger(side)||side<1||side>5656||image.type!=='image/png'||image.size>8388608)throw Error();
      if(!active())return;
      if(selected(await wallet.request({method:'eth_accounts'}))!==account){
        if(active())changed();return;
      }
      if(!active())return;
      resource=URL.createObjectURL(image);
      original.src=resource;original.alt='PhantaBear #'+number;
      await original.decode();
      if(!active())return;
      if(original.naturalWidth!==side||original.naturalHeight!==side)throw Error();
      save.href=resource;save.download='PhantaBear-'+number.padStart(4,'0')+'.png';
      el('name').textContent='PhantaBear #'+number;
      el('dimensions').textContent=side+' × '+side+' px · Original PNG';
      el('market').href=market+number;
      message.textContent='The selected account matches the Ethereum owner.';
      result.hidden=false;
      result.scrollIntoView({block:'start'});
    } catch(error) {
      if(active()){
        clear();
        message.textContent=error?.code===4001?'MetaMask request cancelled.':'Could not load this original. Please try again.';
      }
    } finally {
      clearTimeout(timer);
      button.disabled=false;
    }
  };
  button.disabled=false;
})();
