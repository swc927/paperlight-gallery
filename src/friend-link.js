// PeerJS introduces browsers. The host alone assigns seats and accepts bear changes.
import {chatPayload,chatLimit,nickname,nameError} from './room-chat-protocol.js';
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
const unavailable='Could not reach the room. Check your link or ask a friend.';
const ended='The room could not reconnect. You can keep exploring solo.';
const delay=4500;
function send(c,msg){
  if(!c?.open||c.dataChannel?.bufferedAmount>65536)return false;
  try{c.send(msg);return true}catch{return false}
}
export function linkRoom({joinCode,preferred,start,nick,changed,stopped,denied,receive,notice,stage}){
  const code=joinCode||randomCode(),hostId='pl-v3-'+editionKey+'-'+code;
  const visitorId='pl-visitor-v'+randomCode().toLowerCase().slice(1);
  const guests=new Map(),pending=new Set(),reserved=new Set();
  let hosting=!joinCode,room=hosting?visitState(stage?.admits):null;
  // Only the channel's own seat can be renamed. Send the optional, aligned
  // list once at join and on changes, never in the continuous pose stream.
  const names=new Map(),allowRename=chatLimit();
  let nameVersion=0,nameSupport=hosting,myName=nickname(nick)||'';
  function setName(id,name){
    if(name)names.set(id,name);
    else names.delete(id);
    nameVersion++;
  }
  function withNames(rows){
    for(const r of rows)if(names.has(r.id))r.nick=names.get(r.id);
    return rows;
  }
  function rename(raw){
    if(closed||!connected)return 'Reconnect to change your name.';
    if(!nameSupport)return 'Ask the host to refresh the gallery to enable nicknames.';
    const nick=nickname(raw);
    if(nick==null)return nameError;
    if(!allowRename())return 'Please wait before changing your name again.';
    if(hosting){setName('host',nick);publish()}
    else if(!send(upstream,{type:'rename',nick}))return 'Connection busy. Try again.';
    return '';
  }
  let roster=[],self='',recovering=false,claim,election,release,watchdog;
  let PeerClass,closed=false,peer,upstream,connected=false,sequence=0;
  let dirty=true,poseNow,previous='',lastSend=0,lastHeard=Date.now(),retryTimer;
  const dialing=new Set();
  let attempt=0,dialTimer;
  let timeout=setTimeout(()=>stop(hosting?'Unable to open a room. Check your connection and try again.':unavailable),28000);
  const pulse=setInterval(tick,67);
  const leaving=()=>stop();
  window.addEventListener('pagehide',leaving);
  function stop(message=''){
    if(closed)return;
    closed=true;
    clearTimeout(timeout);clearTimeout(retryTimer);clearTimeout(dialTimer);clearInterval(pulse);
    clearTimeout(election);clearTimeout(release);clearTimeout(watchdog);
    claim?.destroy();
    window.removeEventListener('pagehide',leaving);
    if(hosting)for(const {conn} of guests.values())send(conn,{type:'ended'});
    else send(upstream,{type:'leave'});
    peer?.destroy();
    guests.clear();pending.clear();dialing.clear();stopped(message);
  }
  function publish(promoted=false){
    if(closed)return;
    const list=room.list().filter(row=>!reserved.has(row.id));
    let nicks;
    for(const [id,g] of guests)if(g.ready){
      const msg={type:'state',id,list,chat:true};
      if(g.names!==nameVersion)msg.names=nicks??=list.map(r=>names.get(r.id)||'');
      if(send(g.conn,msg))g.names=nameVersion;
    }
    changed(withNames(list.map(r=>({...r}))),'host',promoted);
    dirty=false;lastSend=Date.now();
  }
  let leader,lastStage=0,echo=0,latency=0;
  function signal(data){
    if(!connected||closed||!stage)return false;
    if(!hosting)return send(upstream,{type:'request',data});
    leader?.request('host',data,room.list());
    return !!leader;
  }
  function sendStage(now){
    // Only send the occupied salon, even when the gallery grows. The
    // ordinary state heartbeat is independent of this disposable stream.
    const crowded=guests.size>4;
    if(!stage||now-lastStage<(crowded?115:45))return;
    const rows=room.list().filter(r=>!reserved.has(r.id));
    leader??=stage.create();
    const span=lastStage?Math.min(.33,(now-lastStage)/1000):.067;
    const steps=Math.ceil(span/.035);
    for(let i=0;i<steps;i++)leader.advance(rows,span/steps);
    lastStage=now;
    for(const row of rows){
      const data=leader.packet(row);
      data.buffer=crowded?175:105;
      if(row.id==='host')stage.receive(data,row);
      else send(guests.get(row.id)?.conn,{type:'stage',data});
    }
  }
  function tick(){
    if(closed||!connected)return;
    const now=Date.now();
    if(hosting){
      for(const g of pending)if(now-g.last>30000)g.drop();
      for(const g of guests.values())if(now-g.last>65000)g.drop();
      // Bound the host's outbound traffic for larger groups. Remote
      // actors interpolate between samples. Chat is sent immediately.
      const interval=guests.size>6?100:0;
      if(now-lastSend>delay||dirty&&now-lastSend>=interval)publish();
      sendStage(now);
    }else{
      if(now-lastHeard>15000)return recover();
      if(stage&&now-echo>3500){
        echo=now;send(upstream,{type:'ping',stamp:echo});
      }
      if(poseNow&&(dirty||now-lastSend>delay)&&send(upstream,{type:'move',pose:poseNow})){
        dirty=false;lastSend=now;
      }
    }
  }
  function applyPose(p){
    if(closed||!connected&&!recovering)return;
    const value=pose(p);
    if(!value)return;
    const key=JSON.stringify(value);
    if(previous===key)return;
    poseNow=value;previous=key;dirty=true;
    if(hosting)room.move('host',value);
  }
  function choose(bear){
    if(!connected||closed)return denied();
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
    if(pending.size>=capacity*4){conn.close();return}
    // Use the channel's signalling ID to match returning seats. Ignore
    // claimed IDs in the join payload. Nicknames are cosmetic only.
    const id=/^pl-visitor-v[a-z0-9]{15}$/.test(conn.peer)?conn.peer.slice(-16):'p'+(++sequence);
    const g={conn,ready:false,rename:chatLimit(),allowChat:chatLimit(),allowSky:chatLimit(),last:Date.now(),count:0,window:Date.now()};
    pending.add(g);
    g.drop=()=>{
      if(!pending.delete(g)){
        if(guests.get(id)!==g)return;
        guests.delete(id);names.delete(id);room.remove(id);dirty=true;
      }
      conn.close();
    };
    conn.on('close',g.drop);conn.on('error',g.drop);
    conn.on('data',msg=>{
      if(!msg||closed||!pending.has(g)&&guests.get(id)!==g)return;
      const now=Date.now();
      if(now-g.window>1000){g.window=now;g.count=0}
      if(++g.count>60)return g.drop();
      if(msg.type==='leave')return g.drop();
      if(!g.ready){
        if(msg.type!=='join')return g.drop();
        // Several channels can race on a slow network. An unfinished
        // duplicate must never evict an already connected player.
        if(guests.has(id)){
          const old=guests.get(id);
          guests.delete(id);old.conn.close();
          reserved.add(id);
        }
        if(!reserved.delete(id)){
          const list=room.list(),host=list[0];
          if(list.length>=capacity){
            send(conn,{type:'full'});
            pending.delete(g);setTimeout(()=>conn.close(),400);return;
          }
          const landing=stage?.arrival?.(host,list);
          if(!room.add(id,msg.bear,{...host,...landing,privateSalon:false,salon:null,speed:0,pose:'',round:null,action:null,points:0}))return g.drop();
        }
        setName(id,nickname(msg.nick));
        pending.delete(g);guests.set(id,g);g.ready=true;g.last=now;publish();return;
      }
      if(msg.type==='ping'&&Number.isSafeInteger(msg.stamp)&&now-(g.echo||0)>1000){
        g.echo=now;send(conn,{type:'pong',stamp:msg.stamp});return;
      }
      if(msg.type==='request'){
        // Show-offs have a per-bear cooldown. Answers require a matching
        // live offer and seat. Neither spends the weather or chat budget.
        if(leader&&(msg.data?.op!=='sky'||g.allowSky()))leader.request(id,msg.data,room.list());
        return;
      }
      if(msg.type==='rename'){
        const nick=nickname(msg.nick);
        if(nick!=null&&g.rename()){setName(id,nick);publish()}
        return;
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
  // The signalling service grants the room's original ID to only one
  // browser. Earlier seats get a head start. If that player also left,
  // subsequent seats can claim it. A fresh invite can only dial, never
  // create an empty room using someone else's link.
  function recover(){
    if(closed||hosting||recovering||!self)return;
    connected=false;recovering=true;
    const conn=upstream;upstream=null;conn?.close();
    notice?.('Reconnecting your room…');
    timeout=setTimeout(()=>stop(ended),95000);
    const order=roster.findIndex(r=>r.id===self)-1;
    if(order<=0)scheduleClaim(200);
    else election=setTimeout(connect,750+120*order);
  }
  function scheduleClaim(ms){
    if(closed||!recovering)return;
    clearTimeout(election);clearTimeout(watchdog);
    election=setTimeout(()=>{
      if(closed||!recovering||claim||upstream||dialing.size)return;
      const candidate=claim=new PeerClass(hostId,{debug:0,secure:true});
      const retry=()=>{
        if(candidate!==claim||closed)return;
        claim=null;candidate.destroy();clearTimeout(watchdog);
        // An occupied ID may be the original peer's stale registration.
        // Retry election if dialing it fails.
        connect();
      };
      watchdog=setTimeout(retry,7000);
      candidate.on('error',retry);
      candidate.on('open',()=>{
        if(candidate!==claim||closed)return;
        claim=null;clearTimeout(watchdog);clearTimeout(timeout);clearTimeout(retryTimer);
        const mine=roster.find(r=>r.id===self),round=roster[0].round;
        const old=peer;peer=candidate;hosting=connected=chatEnabled=true;recovering=false;
        old.destroy();listen(peer);
        room=visitState(stage?.admits);
        names.clear();nameSupport=true;
        setName('host',mine.nick||myName);
        if(!room.add('host',mine.bear,{...(poseNow||mine),round}))return stop(ended);
        for(const r of roster){
          if(r.id===self||r.id==='host')continue;
          room.add(r.id,r.bear,r);reserved.add(r.id);
        }
        // Hold the seats, never the chat. Only reconnected players are
        // visible, receive messages or count toward the active roster.
        release=setTimeout(()=>{
          for(const id of reserved)room.remove(id);
          reserved.clear();
        },24000);
        publish(true);
        notice?.('You’re now hosting. The invite link stays the same.');
      });
    },ms);
  }
  function retryGuest(){
    if(closed||connected||upstream||claim||dialing.size)return;
    clearTimeout(dialTimer);
    if(recovering)return scheduleClaim(900+Math.random()*600);
    if(attempt>=3)return stop(unavailable);
    dialTimer=setTimeout(connect,500);
  }
  function connect(){
    if(closed||upstream||connected||claim||dialing.size&&recovering)return;
    const conn=peer.connect(hostId,{serialization:'json',reliable:true});
    if(!conn)return recovering?scheduleClaim(1500):stop(unavailable);
    dialing.add(conn);
    if(recovering){
      watchdog=setTimeout(()=>{
        if(closed||!recovering)return;
        upstream=null;dialing.clear();conn.close();scheduleClaim(500);
      },8000);
    }else if(++attempt<3)dialTimer=setTimeout(connect,8000);
    conn.on('open',()=>{
      if(closed||upstream||!dialing.has(conn))return conn.close();
      upstream=conn;clearTimeout(dialTimer);
      for(const other of dialing)if(other!==conn)other.close();
      dialing.clear();
      const bear=recovering?roster.find(r=>r.id===self).bear:preferred;
      send(conn,myName?{type:'join',bear,nick:myName}:{type:'join',bear});
    });
    conn.on('data',msg=>{
      if(!msg||closed||conn!==upstream)return;
      if(msg.type==='ended')return connected?recover():conn.close();
      if(msg.type==='full')return stop('This room has 12 players. Try again when a seat is free.');
      if(msg.type==='taken')return denied();
      if(msg.type==='chat'&&connected&&chatEnabled){
        const payload=chatPayload(msg);
        if(payload)receive?.({sender:msg.sender,bear:msg.bear,...payload});
        return;
      }
      if(msg.type==='pong'&&msg.stamp===echo&&connected){
        const rtt=Date.now()-echo;
        if(rtt>0&&rtt<600)latency=latency ? .8*latency+.2*rtt/2000 : rtt/2000;
        return;
      }
      if(msg.type==='stage'&&connected&&stage){
        stage.receive(msg.data,roster.find(r=>r.id===self),latency);return;
      }
      if(msg.type!=='state')return;
      chatEnabled=msg.chat===true;
      const rows=snapshot(msg.list);
      if(!rows||rows[0].id!=='host'||msg.id==='host'||!rows.some(r=>r.id===msg.id))return stop(unavailable);
      if(!connected){names.clear();nameSupport=false}
      if(Array.isArray(msg.names)&&msg.names.length===rows.length){
        names.clear();nameSupport=true;
        for(const [i,r] of rows.entries())setName(r.id,nickname(msg.names[i]));
        myName=names.get(msg.id)||'';
      }else for(const id of names.keys())if(!rows.some(r=>r.id===id))names.delete(id);
      withNames(rows);
      if(!self)poseNow=pose(rows.find(r=>r.id===msg.id));
      if(!connected)dirty=true;
      const restored=recovering;
      self=msg.id;roster=rows;
      lastHeard=Date.now();connected=true;recovering=false;
      clearTimeout(timeout);clearTimeout(watchdog);changed(rows,msg.id,restored);
      if(restored)notice?.('You’re back in the room.');
    });
    const lost=()=>{
      if(closed||hosting)return;
      if(upstream===conn){
        upstream=null;
        if(connected)return recover();
      }else if(!dialing.delete(conn))return;
      retryGuest();
    };
    conn.on('close',lost);conn.on('error',lost);
  }
  function listen(p){
    p.on('call',call=>call.close());
    p.on('connection',accept);
    p.on('disconnected',()=>{
      if(p!==peer||closed)return;
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{
        if(p===peer&&!closed&&!p.destroyed&&p.disconnected)try{p.reconnect()}catch{stop('Connection lost. Please reopen Friends.')}
      },2000);
    });
    p.on('error',e=>{
      if(p!==peer||closed)return;
      if(!hosting&&!upstream&&e.type==='peer-unavailable'){
        // PeerJS reports a missing destination on Peer, not DataConnection.
        for(const c of [...dialing]){dialing.delete(c);c.close()}
        if(recovering)return retryGuest();
        if(!connected&&attempt<3){clearTimeout(dialTimer);dialTimer=setTimeout(connect,1800);return}
      }
      if(!hosting&&!upstream&&e.type==='webrtc'&&!p.destroyed)return;
      if((connected||recovering)&&!p.destroyed&&['network','server-error','socket-error','socket-closed','webrtc','peer-unavailable'].includes(e.type))return;
      stop(hosting?'Unable to host the room. Try creating a new one.':unavailable);
    });
  }
  loadPeer().then(Peer=>{
    if(closed)return;
    PeerClass=Peer;
    peer=new Peer(hosting?hostId:visitorId,{debug:0,secure:true});
    listen(peer);
    peer.on('open',()=>{
      if(closed||connected||upstream||dialing.size||recovering)return;
      if(!hosting)return connect();
      if(!room.add('host',preferred,start))return stop('Choose a bear and try again.');
      setName('host',myName);
      connected=true;clearTimeout(timeout);publish();
    });
  }).catch(()=>stop('The room service is unavailable. Check your connection and try again.'));
  return {code,signal,rename,get nameSupport(){return nameSupport},get hosting(){return hosting},stop,choose,applyPose,say,holding:id=>reserved.has(id)};
}
