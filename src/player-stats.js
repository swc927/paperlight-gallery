// First-party estimates only. Never send names, room codes or wallet data.
import {words} from './social-menu.js';

const dailyKey='phanta.daily', offKey='phanta.privacy';
const fields=['art','salon','interest','lounge'];
const host=()=>['https://phantabear.com','https://www.phantabear.com'].includes(location.origin);
const blocked=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||!!navigator.webdriver;
const day=()=>Math.floor((Date.now()+28800000)/86400000);
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
let enabled=false,visit,lastInput=0,started=false;

function dailyID(date){
  let key='';
  try{key=localStorage.getItem(dailyKey)||''}catch{}
  if(key.startsWith(date+'.')&&/^[a-f0-9]{32}$/.test(key.split('.')[1]))return key.split('.')[1];
  const id=randomId();
  try{localStorage.setItem(dailyKey,date+'.'+id)}catch{}
  return id;
}

export function recordPlay(kind){
  if(visit&&fields.includes(kind)&&document.visibilityState==='visible'&&performance.now()-lastInput<30000)
    visit.data[kind]=Math.min(9999,visit.data[kind]+1);
}

// Only broad categories enter the report. No screen size, model, full locale
// or location permission. The existing seven-field POST stays backwards compatible.
function audienceHeaders(){
  const ua=navigator.userAgent||'';
  const tablet=/iPad|Tablet|Kindle|Silk\//i.test(ua)||
    (/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1)||(/Android/i.test(ua)&&!/Mobile/i.test(ua));
  const phone=/iPhone|iPod|Mobile|Windows Phone/i.test(ua)||navigator.userAgentData?.mobile;
  const desktop=/Windows NT|Macintosh|X11|CrOS/i.test(ua);
  const lang=document.documentElement.lang;
  const primary=navigator.language?.split('-')[0]?.toLowerCase();
  return {
    'X-Gallery-Device':tablet?'tablet':phone?'phone':desktop?'desktop':'unknown',
    'X-Gallery-Language':['en','zh-Hans','zh-Hant'].includes(lang)?lang:'unknown',
    'X-Gallery-Browser-Language':/^[a-z]{2}$/.test(primary)?primary:'unknown'
  };
}

function send(now){
  const v=visit;
  if(!v||!enabled||blocked())return;
  v.sent=now;
  v.data.seconds=Math.floor(v.ms/1000);
  // Totals per page make a retried or out-of-order message safe.
  try{
    fetch('/players.php',{method:'POST',body:JSON.stringify(v.data),keepalive:true,
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json','X-Gallery':'Play',
        ...(v.data.seconds>=5?audienceHeaders():{})}}).then(r=>{
        // A page aged out, or its initial message never arrived. Start anew
        // on the next interaction. Never resend a string of old actions.
        if(r.status===409&&v===visit&&v.data.seconds>=15)visit=null;
      }).catch(()=>{});
  }catch{}
}

function tick(now,flush=false){
  if(!visit)return;
  if(day()!==visit.date){visit=null;return}
  const v=visit;
  const until=Math.min(now,lastInput+30000);
  v.ms+=Math.max(0,Math.min(2000,until-v.last));
  v.last=now;
  // Stop reporting while idle. Hidden tabs have no active clock.
  if(v.ms===v.flushed&&!flush)return;
  if(flush||(v.ms>=5200&&v.data.seconds<5)||now-v.sent>=15000||now>=lastInput+30000){
    send(now);v.flushed=v.ms;
  }
}

function input(e){
  if(!enabled||!e.isTrusted||document.visibilityState!=='visible'||e.target?.closest?.('input,textarea,select,[contenteditable], [data-sky="privacy"], [data-sky="menu"]'))return;
  if(e.type==='keydown'&&(e.ctrlKey||e.metaKey||e.altKey||!/^(?:Key[WASDE]|Arrow\w+|Enter|Space)$/.test(e.code)))return;
  if(e.type==='pointermove'&&!e.buttons)return;
  if(e.type==='pointerdown'&&e.button!==0)return;
  const now=performance.now();
  if(e.type==='pointermove'&&now-lastInput<500)return;
  tick(now);
  lastInput=now;
  if(!visit){
    const date=day();
    visit={date,last:now,ms:0,flushed:0,data:{id:dailyID(date),page:randomId(),seconds:0,art:0,salon:0,interest:0,lounge:0}};
    send(now);
  }
}

function preference(){
  try{return localStorage.getItem(offKey)!=='off'}catch{return true}
}
export function startPlayerStats(){
  if(started||!host())return;
  const refresh=()=>{
    const el=document.querySelector('[data-play-privacy]');
    if(el)el.outerHTML=privacyMenu();
  };
  window.addEventListener('languagechange',refresh);
  if(blocked()||!globalThis.crypto?.getRandomValues)return;
  started=true;enabled=preference();
  for(const event of ['pointerdown','pointermove','keydown'])
    document.addEventListener(event,input,{capture:true,passive:true});
  document.addEventListener('gallery:engage',e=>{if(e.detail==='lounge')recordPlay('lounge')});
  const pause=()=>{
    if(!(lastInput>0))return;
    tick(performance.now(),true);lastInput=-Infinity;
  };
  window.addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('storage',e=>{if(e.key===offKey){enabled=preference();visit=null;refresh()}});
  setInterval(()=>{if(visit&&!document.hidden&&lastInput>0)tick(performance.now())},1000);
}

export function togglePlayerStats(){
  if(!started)return;
  enabled=!enabled;visit=null;
  try{
    localStorage.setItem(offKey,enabled?'on':'off');
    if(!enabled)localStorage.removeItem(dailyKey);
  }catch{}
}
export function privacyMenu(){
  if(!host())return '';
  const label=enabled?words('Play statistics · On','游玩统计 · 开','遊玩統計 · 開'):words('Play statistics · Off','游玩统计 · 关','遊玩統計 · 關');
  return '<div data-play-privacy data-no-translate><h3>'+words('Privacy','隐私','隱私')+'</h3><p>'+
    words('A random daily browser ID measures play time and actions. We count approximate country from your network, device type, and browser and gallery languages separately. Statistics expire after 30 days and exclude IP addresses, precise locations, names, chats and wallet data.',
      '本站用每日更换的随机浏览器编号统计游玩时长与互动，另按网络估算的国家或地区、设备类型、浏览器语言及画廊语言分别计数。统计保留 30 天，不记录 IP 地址、精确位置、昵称、聊天或钱包信息。',
      '本站用每日更換的隨機瀏覽器編號統計遊玩時長與互動，另按網路估算的國家或地區、裝置類型、瀏覽器語言及畫廊語言分別計數。統計保留 30 天，不記錄 IP 位址、精確位置、暱稱、聊天或錢包資訊。')+
    '</p><div class="skyOptions"><button data-sky="privacy" aria-pressed="'+enabled+'" '+(started?'':'disabled')+'>'+label+'</button></div></div>';
}
