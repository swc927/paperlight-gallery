// Run before the embedded artwork arrives. Recovery controls never wait for a request.
(function(){
  const panel=document.getElementById('loading');
  const status=panel.querySelector('small'),bar=panel.querySelector('.bar');
  const help=document.getElementById('bootHelp'),note=document.getElementById('bootNote');
  const backup=document.getElementById('bootBackup');
  const max=Number(bar.getAttribute('aria-valuemax'));
  let timer;
  if(location.origin==='https://swc927.github.io'){
    backup.href='https://phantabear.com/';
    backup.textContent='Main site';
  }
  document.getElementById('bootRetry').onclick=()=>location.reload();
  function slow(){
    help.hidden=false;
    note.textContent='Still loading? Try the photo view or open the other site.';
  }
  function phase(step,message){
    clearTimeout(timer);
    status.textContent=message;
    bar.setAttribute('aria-valuenow',String(step));
    bar.style.setProperty('--completed',(100*step/max)+'%');
    timer=setTimeout(slow,15000);
  }
  function finish(){
    clearTimeout(timer);
    help.hidden=true;
    note.hidden=true;
    bar.hidden=true;
  }
  function failed(graphics){
    clearTimeout(timer);
    panel.hidden=false;
    bar.hidden=true;
    status.textContent=graphics?'3D graphics unavailable':'Gallery could not open';
    note.textContent=graphics?'This browser could not start WebGL 2. Browse the photos here or try a different browser.':
      'Check your connection and retry, or browse the photos without 3D.';
    note.hidden=false;
    help.hidden=false;
  }
  // Start the existing public snapshot read while the browser is receiving
  // artwork. Only public-entry can validate it against the embedded collection.
  async function snapshot(){
    const site=location.origin,mirror=site==='https://swc927.github.io';
    if(!mirror&&site!=='https://phantabear.com'&&site!=='https://www.phantabear.com')return null;
    let expiry;
    try{
      const controller=new AbortController();
      expiry=setTimeout(()=>controller.abort(),4500);
      const response=await fetch(mirror?'https://phantabear.com/holdings.php':'/holdings.php',{
        signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'
      });
      // A full inventory can contain 10,000 decimal ID strings, even on the mirror.
      const limit=96*1024;
      if(response.ok&&Number(response.headers.get('Content-Length'))<=limit){
        const raw=await response.text();
        if(raw.length<=limit)return JSON.parse(raw);
      }
    }catch{}finally{clearTimeout(expiry)}
    return null;
  }
  window.paperlightBoot={phase,finish,failed,snapshot:snapshot()};
  phase(1,'Downloading the gallery');
})();
