// Live hints only. Hostinger verifies each transfer and reads finalized ownership.
// No wallet access, collector address, scheduled balance checks or automatic reloads.
(()=>{
  'use strict';
  const {origin,pathname}=location,mirror=origin==='https://swc927.github.io';
  if(mirror?!['/paperlight-gallery/','/paperlight-gallery/index.html'].includes(pathname):
     !['https://phantabear.com','https://www.phantabear.com'].includes(origin))return;
  const endpoint=mirror?'https://phantabear.com/transfer.php':'/transfer.php';
  const address='0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
  const topic='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  const word=/^0x[\da-f]{64}$/i,quantity=/^0x[1-9a-f][\da-f]{0,12}$/i;
  let socket,logs,heads,checking=false,pending=0,stopped=false,retry,attempts=0;
  let visiting=false,announced=0;
  const seen=new Set(),queue=new Set();

  async function announce({block,changed}){
    const initial=await window.paperlightBoot?.snapshot;
    const displayed=initial?.block||Number(document.body.dataset.block);
    if((displayed?block<=displayed:!changed)||block<=announced)return;
    announced=block;
    if(document.getElementById('collectionUpdate'))return;
    const notice=document.createElement('div');
    notice.id='collectionUpdate';
    notice.setAttribute('role','status');
    notice.style.cssText='position:fixed;z-index:200;left:50%;transform:translateX(-50%);top:calc(84px + env(safe-area-inset-top));display:flex;align-items:center;background:#412433;color:#fff3db;border:1px solid #ffdfad;padding:4px 6px;border-radius:28px;box-shadow:0 6px 20px #25101f55;white-space:nowrap';
    document.body.append(notice);
    const control=(label,name,action)=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=label;button.setAttribute('aria-label',name);
      button.style.cssText='min-width:40px;height:40px;padding:0 11px;color:inherit;background:transparent;border:0;box-shadow:none;font:bold 14px system-ui;cursor:pointer';
      button.onclick=action;notice.append(button);
    };
    control('Collection updated · Reload','Reload to see the updated collection',()=>location.reload());
    control('×','Dismiss collection update',()=>notice.remove());
  }

  function send(id,method,params){
    socket.send(JSON.stringify({jsonrpc:'2.0',id,method,params}));
  }
  function watchFinality(){
    if(!logs||socket?.readyState!==1)return;
    if(pending&&heads===null){
      heads=false; // Waiting for the subscription ID.
      send(2,'eth_subscribe',['newHeads']);
    }else if(!pending&&heads){
      send(4,'eth_unsubscribe',[heads]);heads=null;
    }
  }

  // Serialize hints. A transfer arriving during catch-up still gets verified.
  async function signal(hash){
    if(hash){
      if(seen.has(hash))return;
      if(seen.size>=64)seen.delete(seen.values().next().value);
      seen.add(hash);
    }
    if(queue.size>=12)hash=null; // A visit recovers the complete range.
    queue.add(hash||null);
    if(visiting)return;
    visiting=true;
    for(const tx of queue){
      try{
        const response=await fetch(endpoint,{
          method:'POST',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
          headers:{'Content-Type':'application/json','X-Gallery':'events'},
          body:JSON.stringify(tx?{transactionHash:tx}:{visit:true}),signal:AbortSignal.timeout(90000)
        });
        if(!response.ok)throw Error();
        const reply=await response.json();
        if(!Number.isSafeInteger(reply.block)||reply.block<1||!Number.isSafeInteger(reply.pending)||
           reply.pending<0||typeof reply.changed!=='boolean')throw Error();
        pending=reply.pending;
        watchFinality();
        await announce(reply);
      }catch{seen.delete(tx)} // A failed hint never blocks a visit.
      queue.delete(tx);
    }
    visiting=false;
  }

  function receive(event){
    if(typeof event.data!=='string'||event.data.length>32768)return;
    const msg=JSON.parse(event.data);
    if(msg?.jsonrpc!=='2.0')return;
    if(msg.error){if(msg.id!==4)socket.close();return}
    if((msg.id===1||msg.id===2)&&/^0x[\da-f]{1,64}$/i.test(msg.result)){
      if(msg.id===1&&!logs){
        logs=msg.result;
        // Cover the connection gap. A still-running visit is coalesced.
        signal();
      }else if(msg.id===2&&heads===false)heads=msg.result;
      watchFinality();
      return;
    }
    if(msg.id===3&&checking){
      checking=false;
      const height=msg.result?.number;
      if(pending&&quantity.test(height)&&parseInt(height,16)>=pending)signal();
      return;
    }
    if(msg.method!=='eth_subscription')return;
    const {subscription,result:r}=msg.params||{};
    if(heads&&subscription===heads&&pending&&!checking&&!visiting&&quantity.test(r?.number)){
      checking=true;
      send(3,'eth_getBlockByNumber',['finalized',false]);
    }
    if(!logs||subscription!==logs||r?.address?.toLowerCase()!==address||r.removed!==false||
       r.data!=='0x'||!quantity.test(r.blockNumber)||!word.test(r.transactionHash))return;
    const t=r.topics;
    if(!Array.isArray(t)||t.length!==4||t[0]!==topic||
       ![t[1],t[2]].every(value=>/^0x0{24}[\da-f]{40}$/i.test(value))||
       !word.test(t[3])||BigInt(t[3])>10000n)return;
    signal(r.transactionHash.toLowerCase());
  }

  function connect(){
    if(stopped||socket||navigator.onLine===false||document.hidden)return;
    let ws;
    try{ws=new WebSocket('wss://ethereum-rpc.publicnode.com')}catch{return}
    socket=ws;logs=heads=null;checking=false;
    ws.onopen=()=>{if(socket===ws)send(1,'eth_subscribe',['logs',{address,topics:[topic]}])};
    ws.onmessage=event=>{if(socket===ws)try{receive(event)}catch{}};
    ws.onclose=()=>{
      if(socket!==ws)return;
      socket=null;
      // Only a disconnect can schedule a bounded transport reconnect.
      if(attempts<3&&!stopped&&!document.hidden&&navigator.onLine!==false)
        retry=setTimeout(connect,1000*2**attempts++);
    };
  }
  function start(){
    if(navigator.onLine===false||document.hidden)return;
    stopped=false;attempts=0;clearTimeout(retry);
    signal();connect();
  }
  function stop(){
    stopped=true;clearTimeout(retry);
    const ws=socket;socket=null;ws?.close();
  }
  window.addEventListener('online',start);
  window.addEventListener('offline',stop);
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',e=>{if(e.persisted)start()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)start()});
  start();
})();
