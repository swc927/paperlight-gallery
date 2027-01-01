import {nickname,nameLength,nameError} from './room-chat-protocol.js';
import {roomChat} from './room-chat.js';
import {linkRoom,readCode} from './friend-link.js';
import {volume} from './edition.js';
import {capacity} from './visit-state.js';
import {salons,bayFor} from './arcade-plan.js';
import {halls} from './plan.js';

const byId=id=>document.getElementById(id);
const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8M18 14q4 1 4 6"/></svg>';
const where=({wing:w,x,z,y,privateSalon})=>privateSalon?'VVIP':document.body.dataset.hideTags?'Hide and seek':w===7&&y>3?'Sky bridge':w===8?'Marina Bay rooftop':w===7?'Lightboxes · '+salons[bayFor({x,z})].name:w===6?'Jay Chou Theatre':w<0?'Marina Bay Lobby':halls[w];
const displayCode=s=>s.match(/.{4}/g).join(' ');
const fromLink=()=>location.hash.startsWith('#room=')?readCode(location.hash):'';
const shareURL=code=>(location.protocol==='file:'?'https://swc927.github.io/paperlight-gallery/':
  location.origin+location.pathname)+(volume.current>1?'?volume='+volume.current:'')+'#room='+code;

export function makeVisit({openPanel,exit,notify,bears,canOpen,face,current,update,finish,meet,album,print,viewPrint,stage}){
  let link=null,rows=[],self='',notice='',signature='',pending=-1,claimTimer;
  const initial=fromLink();
  const chat=roomChat({bears,print,viewPrint,canOpen,send:value=>link?.say(value)});
  const button=document.createElement('button');
  button.id='friends';button.title='Visit with friends';
  byId('company').parentElement.append(button);
  button.onclick=()=>{if(canOpen())open()};
  const mine=()=>rows.find(r=>r.id===self);
  const playerName=r=>r.nick?r.nick+' #'+bears[r.bear].number:bears[r.bear].name;
  const others=()=>rows.filter(r=>r.id!==self);
  const taken=i=>rows.some(r=>r.id!==self&&r.bear===i);
  function status(){
    chat.members(rows,self);
    button.classList.toggle('live',!!self);
    button.innerHTML=icon+'<span>Friends</span>'+(self?'<b>'+rows.length+'</b>':'');
  }
  const picture=i=>'<img alt="" src="'+face(i)+'">';
  function list(){
    if(!byId('visitRoster'))return;
    byId('visitCount').textContent=rows.length+' / '+capacity;
    byId('visitRoster').innerHTML=rows.map(r=>{
      const b=bears[r.bear],me=self===r.id;
      return '<div data-guest="'+r.id+'" data-bear="'+r.bear+'">'+picture(r.bear)+
        '<div><strong><bdi></bdi> <em>#'+b.number+'</em></strong><span>'+where(r)+'</span></div>'+
        (r.id==='host'?'<small>Host</small>':'')+
        (me?'<span class="you">You</span>':'<button data-meet="'+r.id+'">Meet</button>')+'</div>';
    }).join('');
    byId('visitRoster').querySelectorAll('bdi').forEach((node,i)=>{
      node.textContent=rows[i].nick||bears[rows[i].bear].name;
    });
  }
  function showNotice(msg){
    notice=msg;
    const node=byId('friendNote');
    if(node)node.textContent=msg;
    else if(msg)notify(msg);
  }
  function open(){
    const live=!!self,joining=link&&!live,code=fromLink();
    const chosen=current().bear;
    const close='<button class="round x" id="closeFriends" data-cmd="close" aria-label="Close friends"><svg><use href="#close"/></svg></button>';
    const profile='<div class="visitName"><label for="roomNick">Nickname</label><div>'+
      '<input id="roomNick" autocomplete="off" spellcheck="false" autocapitalize="words" placeholder="Use my bear’s name" maxlength="'+nameLength+'" dir="auto" aria-describedby="nickHint">'+
      (live?'<button type="button" id="saveNick" class="secondary">Save name</button>':'')+'</div>'+
      '<p id="nickHint" class="fine">Visible to everyone in this room. Leave blank to use your bear’s name.</p></div>';
    const start='<div class="welcomeFaces">'+[4,chosen,8].map(picture).join('')+'</div>'+
      '<p>Walk, swim and chat as different bears. Up to 12 players per room.</p>'+profile+
      '<button class="primary" id="hostVisit">Create room</button>'+
      '<div class="divide">or join a friend</div><form id="joinForm">'+
      '<input id="roomCode" aria-label="Room code or invite link" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Room code or link" maxlength="300">'+
      '<button id="joinVisit" class="secondary">Join room</button></form>'+
      '<p class="fine">Hosting passes to another player when you leave. Invite people you trust. Peer connections can reveal your IP address to other players. No camera or microphone is used.</p>';
    const waiting='<div class="bar"></div><p>Connecting browsers…</p><button data-cancel class="secondary">Cancel</button>';
    const room=live?'<div class="visitCode"><small>Room code</small><strong>'+displayCode(link.code)+'</strong></div>'+
      '<div class="inviteRow"><input readonly id="inviteLink" aria-label="Invite link"><button class="secondary" id="copyVisit">Copy link</button></div>'+
      '<p class="fine">Hosting passes to another player. The room closes when everyone leaves. Anyone with this link can join, invite others and read new messages.</p>'+profile+
      '<div class="visitHead"><b>In the room</b><span id="visitCount"></span></div><div id="visitRoster"></div>'+
      '<div class="visitActions"><button class="secondary" id="chooseVisit">Choose bear</button><button class="primary" data-cmd="close">Walk together</button></div>'+
      '<button class="secondary" id="openRoomChat">Room chat</button>'+
      '<button id="leaveVisit">Leave room</button>':'';
    openPanel('friends','<section class="panel friendsPanel">'+close+
      '<div class="caps">'+icon+' PhantaBear · Friends</div><h2>'+(live?'Your room':joining?'Opening room':code?'You’re invited':'Visit together')+
      '</h2><div id="friendNote" role="status"></div>'+(live?room:joining?waiting:start)+'</section>');
    byId('friendNote').textContent=notice;
    if(live){
      list();
      const nick=byId('roomNick'),save=byId('saveNick');
      nick.value=mine().nick||'';
      if(!link.nameSupport){
        nick.disabled=save.disabled=true;
        byId('nickHint').textContent='Ask the host to refresh the gallery to enable nicknames.';
      }
      save.onclick=()=>{
        const name=nickname(nick.value);
        if(name==null){showNotice(nameError);nick.focus();return}
        if(name===(mine().nick||'')){nick.value=name;return}
        const error=link.rename(name);
        if(error)showNotice(error);
      };
      nick.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save.click()}
      };
      const input=byId('inviteLink');
      input.value=shareURL(link.code);input.onclick=()=>input.select();
      byId('copyVisit').onclick=async()=>{
        try{
          await navigator.clipboard.writeText(input.value);
          if(byId('inviteLink')===input)showNotice('Invite link copied. Send it to your friends.');
        }catch{input.focus();input.select();showNotice('Copy the selected link or share the room code.')}
      };
      byId('visitRoster').onclick=e=>{
        const id=e.target.closest('button')?.dataset.meet;
        if(id)meet(id);
      };
      byId('chooseVisit').onclick=album;
      byId('openRoomChat').onclick=()=>{exit();chat.open()};
      byId('leaveVisit').onclick=()=>{link?.stop();exit();notify('Back to solo play.')};
    }else if(joining)document.querySelector('[data-cancel]').onclick=()=>link?.stop();
    else{
      const field=byId('roomCode');
      if(code){
        field.value=displayCode(code);byId('joinVisit').className='primary';byId('hostVisit').className='secondary';
      }
      byId('hostVisit').onclick=()=>startVisit('');
      byId('joinForm').onsubmit=e=>{
        e.preventDefault();
        const key=readCode(field.value);
        if(!key){showNotice('Enter the 16-character room code or paste the invite link.');field.focus();return}
        startVisit(key);
      };
    }
  }
  function clearClaim(){
    clearTimeout(claimTimer);pending=-1;
  }
  function startVisit(joinCode){
    if(link)return;
    const field=byId('roomNick'),nick=nickname(field.value);
    if(nick==null){showNotice(nameError);field.focus();return}
    notice='';
    const start=current();
    link=linkRoom({stage,joinCode,nick,preferred:start.bear,start,changed,stopped,receive:chat.receive,notice:showNotice,
      denied:()=>{clearClaim();showNotice('That bear is unavailable. Choose another one.')}});
    open();
  }
  function changed(next,id,recovered=false){
    const first=!self,was=mine(),before=rows;
    self=id;rows=next;
    const key=rows.map(r=>[r.id,r.nick,r.bear,r.wing,r.privateSalon,r.wing===7?bayFor(r):null].join('/')).join(',');
    if(key===signature)return;
    signature=key;
    const me=mine(),switched=was&&was.bear!==me.bear;
    if(was&&me.nick!==was.nick&&byId('roomNick')){
      byId('roomNick').value=me.nick||'';showNotice('Name updated.');
    }
    if(switched){clearClaim();showNotice('')}
    if(first&&me.bear!==current().bear)notice='Your first choice was taken. You joined as '+bears[me.bear].name+'.';
    if(recovered)clearClaim();
    status();
    update({first,switched,me});
    if(first){
      if(byId('closeFriends'))open();
      else notify('Joined the room as '+playerName(me));
    }else{
      list();
      if(recovered)return;
      const arrived=rows.find(r=>!before.some(b=>b.id===r.id));
      const left=before.find(r=>!rows.some(b=>b.id===r.id));
      if(arrived)notify(playerName(arrived)+' joined your room.');
      if(left)notify(playerName(left)+' left the room.');
      if(switched)notify('Playing as '+bears[me.bear].name+' #'+bears[me.bear].number);
    }
  }
  function stopped(message){
    const active=!!self;
    self='';rows=[];link=null;clearClaim();signature='';notice=message;
    status();
    if(active)finish();
    if(active&&fromLink())try{history.replaceState(null,'',location.pathname+location.search)}catch{}
    if(byId('closeFriends'))open();
    else if(message)notify(message);
  }
  function choose(i){
    if(taken(i))return notify('A friend is already playing as that bear.');
    if(i===mine()?.bear)return exit();
    if(pending!==-1)return;
    pending=i;
    claimTimer=setTimeout(()=>{
      clearClaim();showNotice('Still waiting for the host. Try choosing your bear again.');
    },8000);
    link?.choose(i);
  }
  status();
  if(initial)open();
  return {open,choose,mine,others,taken,speech:chat.speech,signal:data=>link?.signal(data),get active(){return !!self},get rows(){return rows},
    get connecting(){return !!link&&!self},cancel(){if(link&&!self)link.stop()},
    holding:id=>link?.holding(id),move(p){link?.applyPose(p)}};
}
