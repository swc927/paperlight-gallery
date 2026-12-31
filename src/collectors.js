import {printNumbers,printImage} from './collection-view.js';
const shelf='paperlight.club.2',cache=new Set();
try{
  const entries=JSON.parse(localStorage.getItem(shelf));
  if(Array.isArray(entries))for(const k of entries)if(typeof k==='string')cache.add(k);
}catch{}
export const has=k=>cache.has(k);
export function mark(k,on=true){
  if(on)cache.add(k);else cache.delete(k);
  try{localStorage.setItem(shelf,JSON.stringify([...cache]))}catch{}
}
const primary=['https://phantabear.com','https://www.phantabear.com'].includes(location.origin);
const mirror=location.origin==='https://swc927.github.io';
export async function shareLink(hash,button){
  const link='https://phantabear.com/#'+hash;
  try{
    if(navigator.share&&matchMedia('(pointer: coarse)').matches)
      return await navigator.share({title:'Paperlight · PhantaBear Gallery',url:link});
    await navigator.clipboard.writeText(link);
    const old=button.textContent;
    button.textContent='Copied';
    setTimeout(()=>button.textContent=old,1800);
  }catch(e){if(e.name!=='AbortError')window.prompt('Copy the gallery link',link)}
}
export function certificate(number,image,exhibition=false,until=0){
  const c=document.createElement('canvas');c.width=1440;c.height=990;
  const g=c.getContext('2d');
  const sky=g.createLinearGradient(0,0,1440,990);
  sky.addColorStop(0,'#472335');sky.addColorStop(.6,'#201522');sky.addColorStop(1,'#121827');
  g.fillStyle=sky;g.fillRect(0,0,1440,990);
  g.strokeStyle='#e5bf80';
  for(const pad of [32,42,56])g.strokeRect(pad,pad,1440-2*pad,990-2*pad);
  for(let a=0;a<4;a++){
    g.save();g.translate(a%2?1384:56,a>1?934:56);g.scale(a%2?-1:1,a>1?-1:1);
    for(let r=40;r<=164;r+=14){g.beginPath();g.arc(0,0,r,0,Math.PI/2);g.stroke()}g.restore();
  }
  const label=(s,y,px,font='Display',color='#ffe1aa')=>{
    g.textAlign='center';g.fillStyle=color;g.font=px+'px '+font+',serif';g.fillText(s,720,y);
  };
  label('P A P E R L I G H T     /     M A R I N A   B A Y',124,24,'Nunito');
  label(exhibition?'Certificate of exhibition':'Collector’s keepsake',213,73);
  g.drawImage(image,525,265,390,390);g.lineWidth=3;g.strokeRect(516,256,408,408);
  label('PhantaBear #'+number,746,59,'Display','#fff4e3');
  const date=new Date(until?until*1000:Date.now()).toLocaleDateString('en-GB',{timeZone:'UTC',dateStyle:'long'});
  label(exhibition?'VVIP Collectors’ Salon    ·    On view through '+date:'Gallery visit    ·    '+date,806,30,'Nunito');
  label('phantabear.com    /    Souvenir only    /    No proof of ownership',891,22,'Nunito');
  const a=document.createElement('a');
  a.href=c.toDataURL('image/png');a.download='Paperlight-'+number+'.png';a.click();
}
const symbols={save:'♡',heart:'♥',star:'★',clap:'👏'};
const labels={save:'Favourite',heart:'Love',star:'Star',clap:'Applaud'};
export function engagement(parent,n,guest=false){
  if(!/^\d{1,5}$/.test(n))return;
  const controls=document.createElement('div');
  controls.className='editionActions';
  const line=document.createElement('div');
  const quote=document.createElement('small');
  quote.textContent='See OpenSea for current availability';
  const counts={},buttons={};
  controls.append(line,quote);parent.append(controls);
  function render(){
    for(const [k,b] of Object.entries(buttons)){
      const active=has(k+n);
      b.setAttribute('aria-pressed',String(active));
      b.textContent=(k==='save'&&active?'✓':symbols[k])+(k==='save'?(active?' Saved':' Save'):'')+
        (Number.isSafeInteger(counts[k])?' '+counts[k]:'');
      b.setAttribute('aria-label',labels[k]+(counts[k]!=null?' · '+counts[k]:''));
    }
  }
  async function sync(action){
    if(!primary&&(!mirror||action))return;
    const url=(primary?'':'https://phantabear.com')+'/collector.php?number='+n;
    const options={cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'origin'};
    if(action)Object.assign(options,{method:'POST',headers:{'X-Gallery':'applause'},body:new URLSearchParams({react:action})});
    try{
      const r=await fetch(url,options);
      if(!r.ok)throw Error();
      const {counts:c,listing:q,checked}=await r.json();
      if(action)mark('sent-'+action+n);
      if(!controls.isConnected)return;
      for(const k of Object.keys(symbols))if(Number.isSafeInteger(c?.[k]))counts[k]=Math.max(c[k],counts[k]||0);
      render();
      if(!action&&q&&Math.abs(checked-Date.now()/1000)<150){
        if(q.status==='none')quote.textContent='OpenSea · No active listing found';
        if(q.status==='listed'&&['ETH','WETH','USDC'].includes(q.currency)&&Number.isFinite(q.amount)&&q.amount>0&&q.until*1000>Date.now()){
          quote.textContent='OpenSea · '+q.amount+' '+q.currency+' · Checked '+new Date(checked*1000).toLocaleTimeString();
          setTimeout(()=>quote.textContent='Refresh on OpenSea for the latest price',Math.min(90000,q.until*1000-Date.now()));
        }
      }
    }catch{if(action&&controls.isConnected)quote.textContent='Saved on this device · Counts unavailable'}
  }
  for(const k of Object.keys(symbols)){
    const b=document.createElement('button');
    b.title=labels[k]+' · total reactions';buttons[k]=b;line.append(b);
    b.onclick=async()=>{
      const add=!has(k+n);
      mark(k+n,add);render();
      if(add&&!has('sent-'+k+n)){
        b.disabled=true;
        await sync(k);b.disabled=false;
      }
    };
  }
  if(!guest){
    for(const label of ['Share','Certificate']){
      const b=document.createElement('button');b.textContent=label;line.append(b);
      b.onclick=()=>label==='Share'?shareLink('bear-'+n,b):certificate(n,parent.closest('.collector').querySelector('.plaqueImage img'));
    }
  }
  render();sync();
}
export function thumbnails(indices){
  return '<div class="skyCards">'+indices.map(i=>'<button data-cmd="collect-'+i+'"><img alt="" loading="lazy" src="'+printImage(i)+'">#'+printNumbers[i]+'</button>').join('')+'</div>';
}
