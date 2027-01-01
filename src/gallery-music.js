import {readTrack,separateTrack} from './gallery-audio.js';
// Embedded piano pieces play in order. An optional personal recording
// stays separate and only goes into browser storage on a deliberate save.
const byId=id=>document.getElementById(id);
const two=n=>String(Math.floor(n)).padStart(2,'0');
const stamp=s=>(s>=3600?Math.floor(s/3600)+':'+two(s%3600/60):Math.floor(s/60))+':'+two(s%60);
function storage(action,record){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('paperlight-theatre',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('music');
    request.onerror=request.onblocked=()=>reject();
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction('music',action==='read'?'readonly':'readwrite');
      const store=tx.objectStore('music');
      const operation=action==='save'?store.put(record,'track'):
        action==='clear'?store.delete('track'):store.get('track');
      tx.oncomplete=()=>resolve(operation.result);
      tx.onabort=tx.onerror=()=>reject();
      db.close();
    };
  });
}
export function galleryMusic(notify){
  const piano=JSON.parse(byId('piano-recordings').textContent);
  const local=!__PAGES__&&JSON.parse(byId('local-soundtrack')?.textContent??'null');
  const tracks=local?.src==='media/soundtrack.mp3'?[...piano,local]:piano;
  const initial=tracks.length>piano.length?piano.length:0;
  let index=0,personal=null;
  const audio=document.createElement('audio');
  let level=.48,gain=1,ramp=0;
  audio.id='salonAudio';audio.volume=level;
  document.body.append(audio);
  // The print voice briefly lowers the soundtrack, preserving the volume slider.
  function duck(active){
    cancelAnimationFrame(ramp);
    const from=gain,to=active ? .18 : 1,start=performance.now();
    function fade(t){
      const k=Math.min(1,Math.max(0,(t-start)/(active?85:270)));
      gain=k===1?to:from+(to-from)*k;
      audio.volume=level*gain;
      if(k<1)ramp=requestAnimationFrame(fade);
    }
    fade(start);
  }
  let track=null,url='',inside=false,quiet=false,wanted=false,waiting=false;
  // A phone shouldn't download audio while the visitor is still on the loader.
  let activated=false,request=null,seekTo=0;
  let restored=false,kept=false,busy=false,revision=0,attempt=0,note='';
  const ready=()=>track&&wanted&&inside&&!quiet&&!document.hidden;
  const button=()=>document.querySelector('[data-trip=music]');
  const playing=()=>!!track&&!audio.paused&&!audio.ended;
  function progress(){
    const slider=byId('songSeek');
    if(!slider||!track)return;
    const length=Number.isFinite(audio.duration)?audio.duration:(track.duration||0);
    slider.disabled=!length;slider.max=length;slider.value=audio.currentTime;
    byId('songClock').textContent=stamp(audio.currentTime)+' / '+stamp(length);
  }
  function paint(){
    const key=button();
    if(key){
      key.classList.toggle('spinning',playing());
      key.title=playing()?'Playing · '+track.title+' (U)':'Gallery music (U)';
    }
    const panel=byId('musicDesk');
    if(!panel)return;
    panel.classList.toggle('spinning',playing());
    const custom=index===tracks.length;
    const catalog=byId('pianoSelect');
    if(!catalog.length)for(const item of tracks)catalog.add(new Option(item.title));
    if(personal&&catalog.length===tracks.length)catalog.add(new Option(personal.title));
    else if(!personal&&catalog.length>tracks.length)catalog.remove(tracks.length);
    if(personal)catalog.options[tracks.length].text=personal.title;
    catalog.selectedIndex=index;
    catalog.disabled=byId('songPrev').disabled=byId('songNext').disabled=busy;
    byId('songTitle').textContent=track?.title||piano[0].title;
    byId('songTitle').title=byId('songTitle').textContent;
    byId('songIntro').textContent=custom?'YOUR RECORDING · REPEAT':track?.src?'LOCAL MP3 · REPEAT':'SOLO PIANO · '+(index+1)+' / '+piano.length;
    byId('songToggle').textContent=playing()?'Pause':'Play';
    byId('songToggle').disabled=!track;
    byId('songChoose').textContent=personal?'Change song':'Add your song';
    byId('songVolume').value=level;
    byId('saveMusic').hidden=!custom;
    byId('songKeep').checked=kept;
    byId('songKeep').disabled=busy;
    byId('songChoose').disabled=busy;
    byId('songClear').disabled=busy;byId('songClear').hidden=!custom;
    byId('songStatus').textContent=note||(waiting?'Press Play to start the music.':track?.src?
      'Playing from this device. Select the title to switch to piano.':!custom?
      'Three original piano pieces play in rotation.':kept?'Saved in this browser.':'This song stays in this tab only.');
    progress();
  }
  function fallback(){
    if(!track?.src)return;
    select(0);
    note='Local MP3 unavailable. Keep the media folder beside the gallery to play it.';
    paint();
  }
  audio.onerror=fallback;
  function resume(){
    const id=++attempt;
    if(!ready()){
      waiting=false;audio.pause();paint();return;
    }
    if(!audio.hasAttribute('src')&&separateTrack(track.audio)){
      if(!activated){waiting=true;paint();return}
      if(request)return;
      const pending=request=new AbortController();
      const timeout=setTimeout(()=>pending.abort(),20000);
      readTrack(track.audio,pending.signal).then(bytes=>{
        if(request!==pending)return;
        request=null;
        url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
        audio.src=url;
        if(seekTo>0)audio.currentTime=seekTo;
        resume();
      }).catch(()=>{
        if(request!==pending)return;
        request=null;wanted=false;
        note='This file could not play. Choose another recording.';paint();
      }).finally(()=>clearTimeout(timeout));
      waiting=false;note='';paint();return;
    }
    if(!audio.paused){paint();return}
    audio.play().then(()=>{
      if(id!==attempt)return;
      waiting=false;paint();
    }).catch(error=>{
      if(id!==attempt||!ready())return;
      if(error.name==='NotAllowedError'){
        waiting=true;
        if(!byId('musicDesk'))notify('Tap the gallery to start the music.');
      }else if(track.src){
        return fallback();
      }else{
        wanted=false;note='This file could not play. Choose another recording.';
      }
      paint();
    });
  }
  async function persist(save){
    if(busy)return;
    busy=true;note=save?'Saving on this device…':'Removing saved song…';paint();
    try{
      await storage(save?'save':'clear',personal);
      kept=save;note='';
      return true;
    }catch{
      note=save?'Could not save in this browser. You can still listen here.':
        'The saved song could not be removed. Check browser storage.';
      return false;
    }finally{busy=false;paint()}
  }
  function detach(){
    request?.abort();request=null;seekTo=0;
    ++attempt;audio.pause();audio.removeAttribute('src');audio.load();
    if(url)URL.revokeObjectURL(url);
    url='';track=null;wanted=waiting=false;
  }
  function select(i){
    detach();
    index=i;
    const custom=index===tracks.length;
    track=custom?personal:tracks[index];
    audio.preload=track.src?'metadata':'auto';
    audio.loop=custom||!!track.src;note='';wanted=true;
    audio.dataset.preset=index<piano.length?String(index):'';
    if(custom){
      url=URL.createObjectURL(track.blob);audio.src=url;
    }else if(track.src){
      audio.src=track.src;
    }else if(!separateTrack(track.audio)){
      audio.src='data:audio/mpeg;base64,'+track.audio;
    }
    resume();paint();
  }
  function load(record,saved){
    personal=record;kept=saved;
    select(tracks.length);
  }
  function skip(step){
    const n=tracks.length;
    select(index===n?(step>0?0:n-1):(index+step+n)%n);
  }
  audio.onended=()=>{if(wanted&&index<piano.length)select((index+1)%piano.length)};
  async function choose(file){
    if(!file||busy)return;
    ++revision;busy=true;note='Opening your recording…';paint();
    // Validate a replacement before giving up either the current track or a saved copy.
    const sample=new Audio(),source=URL.createObjectURL(file);
    let duration;
    try{
      duration=await new Promise((resolve,reject)=>{
        const limit=setTimeout(reject,12000);
        sample.oncanplay=()=>{clearTimeout(limit);resolve(sample.duration)};
        sample.onerror=()=>{clearTimeout(limit);reject()};
        sample.preload='auto';sample.src=source;
      });
      if(!Number.isFinite(duration)||duration<=0)throw Error();
    }catch{
      note='Cannot play this file. Choose a supported audio recording.';
      return;
    }finally{
      sample.onerror=sample.oncanplay=null;sample.removeAttribute('src');sample.load();
      URL.revokeObjectURL(source);busy=false;paint();
    }
    if(kept&&!await persist(false))return;
    load({blob:file.slice(0,file.size,file.type),title:file.name.replace(/\.[^.]+$/,'')||'Local recording',duration},false);
  }
  function open(openPanel,close){
    openPanel('music','<section id="musicDesk" class="panel">'+close+
      '<div class="caps">Jay Chou · Tribute theatre</div>'+
      '<div class="record" aria-hidden="true"><div><i>J</i></div></div>'+
      '<div id="songIntro" class="caps"></div>'+
      '<div class="trackPicker"><h2 id="songTitle"></h2><svg aria-hidden="true"><use href="#arrow"/></svg>'+
      '<select id="pianoSelect" aria-label="Select music"></select></div>'+
      '<div id="songTransport">'+
      '<div class="songTime"><input type="range" id="songSeek" min="0" step=".1" aria-label="Song position"><output id="songClock"></output></div>'+
      '<div class="songButtons"><button id="songPrev" aria-label="Previous track"><svg><use href="#arrow"/></svg></button>'+
      '<button id="songToggle">Play</button><button id="songNext" aria-label="Next track"><svg><use href="#arrow"/></svg></button></div>'+
      '<div class="songLevels"><label for="songVolume">Volume</label><input id="songVolume" type="range" min="0" max="1" step=".01"></div>'+
      '<label class="saveMusic" id="saveMusic" hidden><input type="checkbox" id="songKeep"> Keep a copy in this browser</label></div>'+
      '<div class="songActions"><input id="songFile" type="file" accept="audio/*,.m4a,.mp3,.wav,.flac,.ogg" hidden>'+
      '<button id="songChoose">Add your song</button><button id="songClear">Remove</button></div>'+
      '<p id="songStatus" role="status"></p></section>');
    const list=byId('pianoSelect');
    list.onchange=()=>{++revision;select(list.selectedIndex)};
    byId('songPrev').onclick=()=>{++revision;skip(-1)};
    byId('songNext').onclick=()=>{++revision;skip(1)};
    const input=byId('songFile');
    input.onchange=()=>{choose(input.files[0]);input.value=''};
    byId('songChoose').onclick=()=>input.click();
    byId('songToggle').onclick=()=>{wanted=!playing();note='';resume()};
    byId('songKeep').onchange=e=>persist(e.target.checked);
    byId('songVolume').oninput=e=>{level=+e.target.value;audio.volume=level*gain};
    byId('songSeek').oninput=e=>{audio.currentTime=+e.target.value;progress()};
    byId('songClear').onclick=async()=>{
      if(kept&&!await persist(false))return;
      ++revision;personal=null;select(initial);
    };
    paint();
    (track?byId('songToggle'):byId('songChoose')).focus({preventScroll:true});
  }
  function sync(here,dialogue){
    const changed=here!==inside||quiet!==dialogue;
    inside=here;quiet=dialogue;
    if(here&&!restored){
      restored=true;
      const id=revision;
      // Read once before starting so a saved recording never has to
      // compete with the opening notes. Restricted storage is optional.
      storage('read').catch(()=>null).then(record=>{
        if(id!==revision)return;
        if(record?.blob instanceof Blob)load(record,true);
        else select(initial);
      });
    }
    if(changed)resume();
    else paint();
  }
  audio.ontimeupdate=audio.onloadedmetadata=progress;
  audio.onplay=audio.onpause=paint;
  function retry(e){
    if(e.isTrusted)activated=true;
    if(waiting&&ready()&&!e.target.closest?.('#musicDesk'))resume();
  }
  document.addEventListener('click',retry,true);
  document.addEventListener('keydown',retry,true);
  document.addEventListener('visibilitychange',resume);
  // Only the packaged piano presets are addressable through Friends.
  // A listener opts in before switching away from their own soundtrack.
  function tune(i,offset=0){
    if(!Number.isInteger(i)||i<0||i>=piano.length)return;
    ++revision;select(i);
    if(offset>0){
      seekTo=Math.min(offset,30);
      if(audio.hasAttribute('src'))audio.currentTime=seekTo;
    }
    notify('♫  '+piano[i].title);
  }
  return {open,sync,duck,tune,tracks:piano.map(song=>song.title)};
}
