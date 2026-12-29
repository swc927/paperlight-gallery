// One local recording. Only a deliberate "Keep" action writes a copy to this browser.
const byId=id=>document.getElementById(id);
const stamp=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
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
  const audio=document.createElement('audio');
  audio.id='salonAudio';audio.loop=true;audio.preload='auto';audio.volume=.42;
  document.body.append(audio);
  let track=null,url='',inside=false,quiet=false,wanted=false,waiting=false;
  let restored=false,kept=false,busy=false,revision=0,attempt=0,note='';
  const ready=()=>track&&wanted&&inside&&!quiet&&!document.hidden;
  const button=()=>document.querySelector('[data-trip=music]');
  const playing=()=>!!track&&!audio.paused&&!audio.ended;
  function progress(){
    const slider=byId('songSeek');
    if(!slider||!track)return;
    const length=Number.isFinite(audio.duration)?audio.duration:track.duration;
    slider.max=length;slider.value=audio.currentTime;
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
    byId('songTitle').textContent=track?.title||'Gallery music';
    byId('songTitle').title=track?.title||'';
    byId('songIntro').hidden=!!track;
    byId('songTransport').hidden=!track;
    byId('songToggle').textContent=playing()?'Pause':'Play';
    byId('songChoose').textContent=track?'Change song':'Choose song';
    byId('songVolume').value=audio.volume;
    byId('songKeep').checked=kept;
    byId('songKeep').disabled=busy;
    byId('songChoose').disabled=busy;
    byId('songClear').disabled=busy;byId('songClear').hidden=!track;
    byId('songStatus').textContent=note||(waiting?'Press Play to start the song.':kept?
      'Saved in this browser.':track?'This song stays in this tab only.':'MP3, WAV or a compatible audio file. Nothing is uploaded.');
    progress();
  }
  function resume(){
    const id=++attempt;
    if(!ready()){
      waiting=false;audio.pause();paint();return;
    }
    if(!audio.paused){paint();return}
    audio.play().then(()=>{
      if(id!==attempt)return;
      waiting=false;paint();
    }).catch(error=>{
      if(id!==attempt||!ready())return;
      if(error.name==='NotAllowedError'){
        waiting=true;
        if(!byId('musicDesk'))notify('Tap the gallery to start your music.');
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
      await storage(save?'save':'clear',track);
      kept=save;note='';
      return true;
    }catch{
      note=save?'Could not save in this browser. You can still listen here.':
        'The saved song could not be removed. Check browser storage.';
      return false;
    }finally{busy=false;paint()}
  }
  function detach(){
    ++attempt;audio.pause();audio.removeAttribute('src');audio.load();
    if(url)URL.revokeObjectURL(url);
    url='';track=null;wanted=waiting=false;
  }
  function load(record,saved){
    detach();
    track=record;kept=saved;note='';wanted=true;
    url=URL.createObjectURL(track.blob);audio.src=url;
    resume();paint();
  }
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
      '<h2 id="songTitle"></h2>'+
      '<p id="songIntro">Choose a Jay Chou song or a piano cover from your device. It will loop while you explore this room.</p>'+
      '<div id="songTransport" hidden>'+
      '<div class="songTime"><input type="range" id="songSeek" min="0" step=".1" aria-label="Song position"><output id="songClock"></output></div>'+
      '<div class="songLevels"><button id="songToggle">Play</button><label for="songVolume">Volume</label><input id="songVolume" type="range" min="0" max="1" step=".01"></div>'+
      '<label class="saveMusic"><input type="checkbox" id="songKeep"> Keep a copy in this browser</label></div>'+
      '<div class="songActions"><input id="songFile" type="file" accept="audio/*,.m4a,.mp3,.wav,.flac,.ogg" hidden>'+
      '<button id="songChoose">Choose song</button><button id="songClear">Remove</button></div>'+
      '<p id="songStatus" role="status"></p></section>');
    const input=byId('songFile');
    input.onchange=()=>{choose(input.files[0]);input.value=''};
    byId('songChoose').onclick=()=>input.click();
    byId('songToggle').onclick=()=>{wanted=!playing();note='';resume()};
    byId('songKeep').onchange=e=>persist(e.target.checked);
    byId('songVolume').oninput=e=>{audio.volume=+e.target.value};
    byId('songSeek').oninput=e=>{audio.currentTime=+e.target.value;progress()};
    byId('songClear').onclick=async()=>{
      if(kept&&!await persist(false))return;
      ++revision;detach();note='Recording removed.';paint();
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
      storage('read').then(record=>{
        if(id===revision&&record?.blob instanceof Blob)load(record,true);
      }).catch(()=>{}); // File-origin storage can be disabled. Local playback still works.
    }
    if(changed)resume();
    else paint();
  }
  audio.ontimeupdate=audio.onloadedmetadata=progress;
  audio.onplay=audio.onpause=paint;
  function retry(e){
    if(waiting&&ready()&&!e.target.closest?.('#musicDesk'))resume();
  }
  document.addEventListener('click',retry,true);
  document.addEventListener('keydown',retry,true);
  document.addEventListener('visibilitychange',resume);
  return {open,sync};
}
