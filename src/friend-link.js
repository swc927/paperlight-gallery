// PeerJS introduces browsers. The host alone assigns seats and accepts bear changes.
import {chatPayload,chatLimit} from './room-chat-protocol.js';
import {editionKey} from './edition.js';
import {capacity,visitState,pose,snapshot} from './visit-state.js';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>alphabet[x%32]).join('');
export function readCode(text){
  const value=text.trim().split('#room=').at(-1).replace(/[\s-]/g,'').toUpperCase();
  return value.length===16&&Array.from(value).every(c=>alphabet.includes(c))?value:'';
}
let dependency;
function loadPeer(){
  if(dependency)return dependency;
  // Opt in on Create or Join. No requests when people play solo.
  dependency=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
    s.crossOrigin='anonymous';s.referrerPolicy='no-referrer';
    s.integrity='sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
    const fail=()=>{s.remove();dependency=null;reject(Error('Unavailable'))};
    s.onerror=fail;
    s.onload=()=>typeof window.Peer==='function'?resolve(window.Peer):fail();
    document.head.append(s);
  });
  return dependency;
}
const unavailable='Could not reach the room. Check the link and keep the host tab open.';
const ended='The host disconnected. You can keep exploring solo.';
const delay=4500;
function send(c,msg){
  if(!c?.open||c.dataChannel?.bufferedAmount>65536)return false;
  try{c.send(msg);return true}catch{return false}
}
export function linkRoom({joinCode,preferred,start,changed,stopped,denied,receive}){
  const hosting=!joinCode,code=joinCode||randomCode(),hostId='pl-v2-'+editionKey+'-'+code;
  const room=hosting?visitState():null,guests=new Map();
  let closed=false,peer,upstream,connected=false,sequence=0;
  let dirty=true,poseNow,previous='',lastSend=0,lastHeard=Date.now(),retryTimer;
  const dialing=new Set();
  let attempt=0,dialTimer;
  const timeout=setTimeout(()=>stop(hosting?'Unable to open a room. Check your connection and try again.':unavailable),28000);
  const pulse=setInterval(tick,67);
  const leaving=()=>stop();
  window.addEventListener('pagehide',leaving);
  function stop(message=''){
    if(closed)return;
    closed=true;
    clearTimeout(timeout);clearTimeout(retryTimer);clearTimeout(dialTimer);clearInterval(pulse);
    window.removeEventListener('pagehide',leaving);
    if(hosting)for(const {conn} of guests.values())send(conn,{type:'ended'});
    else send(upstream,{type:'leave'});
    peer?.destroy();
    guests.clear();dialing.clear();stopped(message);
  }
  function publish(){
    if(closed)return;
    const list=room.list();
    changed(list,'host');
    for(const [id,g] of guests)if(g.ready)send(g.conn,{type:'state',id,list,chat:true});
    dirty=false;lastSend=Date.now();
  }
  function tick(){
    if(closed||!connected)return;
    const now=Date.now();
    if(hosting){
      for(const g of guests.values())if(now-g.last>(g.ready?65000:30000))g.drop();
      if(dirty||now-lastSend>delay)publish();
    }else{
      if(now-lastHeard>65000)return stop(ended);
      if(poseNow&&(dirty||now-lastSend>delay)&&send(upstream,{type:'move',pose:poseNow})){
        dirty=false;lastSend=now;
      }
    }
  }
  function applyPose(p){
    if(!connected||closed)return;
    const value=pose(p);
    if(!value)return;
    const key=JSON.stringify(value);
    if(previous===key)return;
    poseNow=value;previous=key;dirty=true;
    if(hosting)room.move('host',value);
  }
  function choose(bear){
    if(!connected||closed)return;
    if(hosting){
      if(room.take('host',bear))publish();else denied();
    }else if(!send(upstream,{type:'choose',bear}))denied();
  }
  const allowed=chatLimit();
  let chatEnabled=hosting;
  function relay(id,payload){
    // Ignore a sender name or claimed bear. Only the host's assignment counts.
    const player=room.list().find(p=>p.id===id);
    if(!player)return;
    const message={type:'chat',sender:id,bear:player.bear,...payload};
    for(const g of guests.values())if(g.ready)send(g.conn,message);
    receive?.(message);
  }
  function say(input){
    if(closed||!connected)return 'Reconnect to chat.';
    if(!chatEnabled)return 'The host needs to update the gallery to use chat.';
    const payload=chatPayload(input);
    if(!payload)return 'Write a short message first.';
    if(!allowed())return 'Please wait a few seconds before sending more.';
    if(hosting)relay('host',payload);
    else if(!send(upstream,{type:'say',...payload}))return 'Connection busy. Try again.';
    return '';
  }
  function accept(conn){
    if(closed||!hosting||conn.serialization!=='json'){conn.close();return}
    // An offer can stall before WebRTC opens. Only a completed join owns a
    // seat, so slow handshakes cannot lock everyone else out of the room.
    if(guests.size>=capacity*4){conn.close();return}
    const id='p'+(++sequence),g={conn,ready:false,allowChat:chatLimit(),last:Date.now(),count:0,window:Date.now()};
    guests.set(id,g);
    g.drop=()=>{
      if(!guests.delete(id))return;
      room.remove(id);conn.close();dirty=true;
    };
    conn.on('close',g.drop);conn.on('error',g.drop);
    conn.on('data',msg=>{
      if(!msg||closed||!guests.has(id))return;
      const now=Date.now();
      if(now-g.window>1000){g.window=now;g.count=0}
      if(++g.count>60)return g.drop();
      if(msg.type==='leave')return g.drop();
      if(!g.ready){
        if(msg.type!=='join')return g.drop();
        const list=room.list(),host=list[0];
        if(list.length>=capacity){
          send(conn,{type:'full'});
          guests.delete(id);setTimeout(()=>conn.close(),400);return;
        }
        if(!room.add(id,msg.bear,{...host,speed:0}))return g.drop();
        g.ready=true;g.last=now;publish();return;
      }
      if(msg.type==='say'){
        const payload=chatPayload(msg);
        if(payload&&g.allowChat()){g.last=now;relay(id,payload)}
        return;
      }
      if(msg.type==='move'&&room.move(id,msg.pose)){dirty=true;g.last=now}
      if(msg.type==='choose'){
        if(room.take(id,msg.bear))publish();else send(conn,{type:'taken'});
      }
    });
  }
  function connect(){
    if(closed||upstream||connected)return;
    const conn=peer.connect(hostId,{serialization:'json',reliable:true});
    if(!conn)return stop(unavailable);
    // Give a stalled handshake two fresh chances. Only the first channel
    // to open sends a join. Losing channels never request a second seat.
    dialing.add(conn);
    if(++attempt<3)dialTimer=setTimeout(connect,8000);
    conn.on('open',()=>{
      if(closed||upstream||!dialing.has(conn))return conn.close();
      upstream=conn;clearTimeout(dialTimer);
      for(const other of dialing)if(other!==conn)other.close();
      dialing.clear();send(conn,{type:'join',bear:preferred});
    });
    conn.on('data',msg=>{
      if(!msg||closed||conn!==upstream)return;
      if(msg.type==='ended')return stop(ended);
      if(msg.type==='full')return stop('This room has six players. Ask a friend to start another room.');
      if(msg.type==='taken')return denied();
      if(msg.type==='chat'&&connected&&chatEnabled){
        const payload=chatPayload(msg);
        if(payload)receive?.({sender:msg.sender,bear:msg.bear,...payload});
        return;
      }
      if(msg.type!=='state')return;
      chatEnabled=msg.chat===true;
      const rows=snapshot(msg.list);
      if(!rows||rows[0].id!=='host'||msg.id==='host'||!rows.some(r=>r.id===msg.id))return stop(unavailable);
      if(!connected)poseNow=pose(rows.find(r=>r.id===msg.id));
      lastHeard=Date.now();connected=true;clearTimeout(timeout);changed(rows,msg.id);
    });
    const lost=()=>{
      dialing.delete(conn);
      if(upstream===conn)return stop(connected?ended:unavailable);
      if(!upstream&&!closed&&!dialing.size){
        if(attempt>=3)return stop(unavailable);
        clearTimeout(dialTimer);dialTimer=setTimeout(connect,500);
      }
    };
    conn.on('close',lost);conn.on('error',lost);
  }
  loadPeer().then(Peer=>{
    if(closed)return;
    peer=new Peer(hosting?hostId:'pl-visitor-'+randomCode(),{debug:0,secure:true});
    peer.on('call',call=>call.close());
    peer.on('connection',accept);
    peer.on('open',()=>{
      if(closed||connected||upstream||dialing.size)return;
      if(!hosting)return connect();
      if(!room.add('host',preferred,start))return stop('Choose a bear and try again.');
      connected=true;clearTimeout(timeout);publish();
    });
    peer.on('disconnected',()=>{
      if(closed||!connected)return;
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{
        if(!closed&&!peer.destroyed&&peer.disconnected)try{peer.reconnect()}catch{stop('Connection lost. Please reopen Friends.')}
      },2000);
    });
    peer.on('error',e=>{
      if(closed)return;
      if(!hosting&&!upstream&&e.type==='webrtc'&&!peer.destroyed)return;
      if(connected&&!peer.destroyed&&['network','server-error','socket-error','socket-closed','webrtc','peer-unavailable'].includes(e.type))return;
      stop(hosting?'Unable to host the room. Try creating a new one.':unavailable);
    });
  }).catch(()=>stop('The room service is unavailable. Check your connection and try again.'));
  return {code,hosting,stop,choose,applyPose,say};
}
