import {maxLength} from './room-chat-protocol.js';

// Keep only the recent conversation in this tab. The room has no history
// endpoint, and a late arrival only receives messages sent after joining.
export function roomChat({bears,print,viewPrint,canOpen,send}){
  const hud=document.getElementById('hud'),overlay=document.getElementById('overlay');
  const root=document.createElement('section');
  root.id='roomChat';root.hidden=true;root.setAttribute('aria-label','Friends chat');
  root.innerHTML='<button id="chatToggle" aria-expanded="false" aria-controls="chatPanel" title="Room chat (Enter)">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14q2 0 2 2v10q0 2-2 2h-9l-6 4v-4q-1 0-1-2V6q0-2 2-2zM8 9h8m-8 4h5"/></svg>Chat<b hidden></b></button>'+
    '<div id="chatPanel" hidden><div class="chatHeading"><strong>Room chat</strong><span></span>'+
    '<button id="chatHide" aria-label="Minimize room chat"><svg aria-hidden="true"><use href="#close"/></svg></button></div>'+
    '<div id="chatThread" role="log" aria-label="Messages" aria-live="polite" tabindex="0"></div>'+
    '<button id="chatArt" hidden></button><div id="chatAlert" role="status"></div>'+
    '<form id="chatForm"><input id="chatText" aria-label="Message to everyone in the room" placeholder="Message everyone…" autocomplete="off" enterkeyhint="send" dir="auto">'+
    '<button id="chatSend">Send</button></form></div>';
  hud.append(root);
  const get=s=>root.querySelector(s);
  const toggle=get('#chatToggle'),badge=get('b'),panel=get('#chatPanel'),thread=get('#chatThread');
  const input=get('#chatText'),alert=get('#chatAlert'),artButton=get('#chatArt'),count=get('.chatHeading span');
  input.maxLength=maxLength;
  let roster=[],me='',unread=0;
  function mark(n){
    unread=n;badge.textContent=n>9?'9+':String(n);badge.hidden=!n;
    toggle.setAttribute('aria-label',n?'Room chat, '+n+' unread':'Room chat');
  }
  function fit(){
    if(panel.hidden)return;
    // An on-screen keyboard can shrink the visual viewport only.
    const v=window.visualViewport;
    const keyboard=v&&v.scale<=1.01?Math.max(0,innerHeight-v.height-v.offsetTop):0;
    root.style.setProperty('--chat-keyboard',keyboard+'px');
    root.style.setProperty('--chat-space',Math.max(120,(v?.height||innerHeight)-30)+'px');
    thread.scrollTop=thread.scrollHeight;
  }
  function open(){
    if(!me||!canOpen())return;
    panel.hidden=false;toggle.hidden=true;toggle.setAttribute('aria-expanded','true');
    mark(0);fit();input.focus({preventScroll:true});
  }
  function close(){
    panel.hidden=true;toggle.hidden=false;toggle.setAttribute('aria-expanded','false');
    alert.textContent='';input.blur();
  }
  function place(){
    const viewing=overlay.matches('.printView:not([hidden]),.printZoom:not([hidden])');
    const inside=overlay.matches('.vvip:not([hidden])');
    const parent=viewing||inside?overlay:hud;
    if(root.parentElement!==parent)parent.append(root);
    if(!inside&&!viewing&&hud.hidden)close();
    const current=viewing?bears[print?.()]:null;
    artButton.hidden=!current;
    if(current)artButton.textContent='Share #'+current.number+' in chat';
    fit();
  }
  const observer=new MutationObserver(place);
  function members(rows,self){
    const previous=me;
    me=self;roster=rows;root.hidden=!me;
    if(!me){
      observer.disconnect();close();hud.append(root);mark(0);
      thread.replaceChildren();input.value='';count.textContent='';return;
    }
    count.textContent=rows.length+' here';
    if(!previous){
      observer.observe(overlay,{attributes:true,attributeFilter:['hidden','class'],childList:true});
      place();
    }
  }
  function receive({sender,bear,text,art}){
    if(!me||!roster.some(row=>row.id===sender&&row.bear===bear))return;
    const own=sender===me;
    const line=document.createElement('div'),label=document.createElement('strong');
    line.className=own?'chatMine':'chatTheir';
    label.textContent=(own?'You':bears[bear].name)+' · #'+bears[bear].number;
    line.append(label);
    if(text){
      const body=document.createElement('bdi');
      body.textContent=text;line.append(body);
    }
    if(art!=null&&bears[art]&&viewPrint){
      const button=document.createElement('button');
      button.textContent='View #'+bears[art].number+' ↗';
      button.onclick=()=>{if(canOpen()){close();viewPrint(art)}};
      line.append(button);
    }
    const following=!thread.childElementCount||thread.scrollHeight-thread.clientHeight-thread.scrollTop<40;
    thread.append(line);
    if(thread.childElementCount>60)thread.firstElementChild.remove();
    if(panel.hidden&&!own)mark(unread+1);
    else if(own||following)thread.scrollTop=thread.scrollHeight;
  }
  function submit(art){
    const error=roster.length<2?'Invite a friend to start chatting.':send({text:input.value,art});
    alert.textContent=error||'';
    if(!error)input.value='';
    input.focus({preventScroll:true});
  }
  get('#chatForm').onsubmit=e=>{e.preventDefault();submit()};
  artButton.onclick=()=>submit(print?.());
  input.onfocus=()=>hud.dispatchEvent(new Event('roomtyping'));
  input.oninput=()=>{alert.textContent=''};
  toggle.onclick=open;
  get('#chatHide').onclick=close;
  root.onclick=e=>e.stopPropagation();
  root.onkeydown=e=>{
    if(e.key==='Tab')return;
    if(e.target===input||e.key==='Enter'||e.key===' '||e.key==='Escape')e.stopPropagation();
    if(e.key==='Escape'&&!e.isComposing)close();
  };
  document.addEventListener('keydown',e=>{
    if(!me||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||!panel.hidden||e.key!=='Enter')return;
    if((!hud.hidden||overlay.matches('.vvip:not([hidden])'))&&e.target===document.body&&canOpen()){e.preventDefault();e.stopPropagation();open()}
  });
  window.visualViewport?.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('scroll',fit);
  return {open,members,receive};
}
