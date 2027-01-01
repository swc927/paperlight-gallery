// One shared, interruptible effect. Only opening a print or pressing replay plays it.
export const phrase='哎哟，不错哦';
export const printControls=link=>`<div id="printCue">
  <button data-cmd="printPlay" title="Replay print voice" aria-label="Replay print voice">
    <span aria-hidden="true" class="wave"><i></i><i></i><i></i><i></i><i></i></span><span lang="zh-Hans">${phrase}</span></button>
  <button data-cmd="printMute"><svg aria-hidden="true"><use href="#speak"/></svg></button>
  ${link}<small role="status"></small></div>`;
export function printVoice(duck){
  const audio=new Audio();
  audio.id='printAudio';audio.preload='auto';
  audio.src=document.getElementById('print-recording').textContent;
  document.body.append(audio);
  let muted=false,attempt=0,sounding=false;
  try{muted=localStorage.getItem('paperlight-print-muted')==='1'}catch{}
  const panel=()=>document.getElementById('printCue');
  function paint(message=''){
    const row=panel();
    if(!row)return;
    const toggle=row.querySelector('[data-cmd="printMute"]');
    row.classList.toggle('sounding',sounding);
    toggle.title=muted?'Enable print voice':'Mute print voice';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.setAttribute('aria-pressed',String(!muted));
    toggle.querySelector('use').setAttribute('href',muted?'#silent':'#speak');
    row.querySelector('small').textContent=message;
  }
  function finish(message=''){
    if(sounding)duck(false);
    sounding=false;paint(message);
  }
  function stop(){
    ++attempt;
    audio.pause();
    if(sounding)finish();
  }
  function play(){
    if(!panel())return;
    const id=++attempt;
    audio.currentTime=0;
    audio.play().catch(()=>{
      if(id===attempt)finish('Tap to replay the voice');
    });
  }
  audio.onplaying=()=>{
    if(audio.paused||audio.ended)return;
    sounding=true;duck(true);paint();
  };
  audio.onended=audio.onpause=()=>{if(audio.paused||audio.ended)finish()};
  audio.onerror=()=>finish('Voice unavailable');
  function show(announce){
    if(!panel())return;
    paint();
    if(announce&&!muted)play();
  }
  function toggle(){
    muted=!muted;
    try{localStorage.setItem('paperlight-print-muted',muted?'1':'0')}catch{}
    stop();show(true);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  return {show,play,stop,toggle};
}
