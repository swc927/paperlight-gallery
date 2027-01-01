import {readTrack,separateTrack} from './gallery-audio.js';
// One gapless voice track per performer. Timing indices are shared by
// ambient conversations, the cinematic camera and the dialogue panels.
const {tracks,cues}=JSON.parse(document.getElementById('cast-voice').textContent);
const baseRate=[1.05,1.01,.995,1.06,1.08,.965];
function emotion(text,k){
  if(text.endsWith('!'))return 'surprise';
  if(text.endsWith('?'))return k===2?'surprise':'ponder';
  if(k===3)return 'laugh';
  if(/moon|bay|silence|night|ink|quiet/i.test(text))return 'soft';
  return 'smile';
}
export function voices(button,notify){
  let context,enabled=false,chosen=false,current,source;
  const cache=[];
  let rate=baseRate;
  function tune(pitches){
    stop();
    rate=pitches?baseRate.map((value,i)=>value*pitches[i]):baseRate;
  }
  function decode(i){
    if(!cache[i]){
      const src=tracks[i];
      const load=separateTrack(src)?readTrack(src):Promise.resolve(Uint8Array.from(atob(src),x=>x.charCodeAt(0)).buffer);
      cache[i]=load.then(bytes=>context.decodeAudioData(bytes)).catch(error=>{
        cache[i]=null;throw error;
      });
    }
    return cache[i];
  }
  function silence(){
    if(source){source.stop();source.disconnect();source=null}
  }
  function stop(){silence();current=null}
  function update(){
    const label=enabled?'Turn off voices':'Turn on voices';
    button.title=label+' (M)';
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-pressed',String(enabled));
    button.querySelector('use').setAttribute('href',enabled?'#speak':'#silent');
    const chat=document.getElementById('chatVoice');
    if(chat){
      chat.setAttribute('aria-label',label);
      chat.setAttribute('aria-pressed',String(enabled));
      chat.querySelector('use').setAttribute('href',enabled?'#speak':'#silent');
      chat.title=label;
    }
    const control=document.querySelector('.sceneActions [data-cmd="volume"]');
    if(control)control.textContent=enabled?'Voices on':'Voices off';
  }
  function clock(){
    if(!current)return Infinity;
    return source?context.currentTime-current.at:(performance.now()-current.start)/1000;
  }
  async function play(line,resume=false){
    const {i,offset,duration}=line;
    try{
      const data=await decode(i);
      if(!enabled||current!==line||source)return;
      const delta=resume?clock():0;
      if(delta>duration)return;
      source=context.createBufferSource();
      source.buffer=data;
      source.playbackRate.value=rate[i];
      source.connect(context.destination);
      line.at=context.currentTime-delta;
      line.start=performance.now()-delta*1000;
      source.start(0,offset+delta*rate[i],(duration-delta)*rate[i]);
    }catch{
      if(current!==line)return;
      enabled=false;silence();update();notify('Could not play this voice. Subtitles remain available.');
    }
  }
  function toggle(automatic=false,restart=false){
    if(automatic&&chosen)return;
    chosen=true;
    enabled=!enabled;
    if(enabled){
      try{
        context??=new AudioContext();
        context.resume().catch(()=>notify('Tap the speaker to resume audio.'));
        if(current){
          if(restart)current.start=performance.now();
          play(current,!restart);
        }
      }catch{enabled=false;notify('This browser does not support audio.')}
    }else silence();
    update();
  }
  function say(i,text,id,listener=-1){
    stop();
    const [offset,seconds]=cues[id],duration=seconds/rate[i];
    current={i,text,offset,duration,listener,start:performance.now(),mood:emotion(text,id<120?id%4:-1)};
    if(enabled)play(current);
    return duration;
  }
  function acting(i){
    if(!current)return {};
    const {listener,mood,offset,duration,text}=current;
    if(listener===i)return {listening:true,mood:mood==='laugh'?'smile':mood==='surprise'?'surprise':'soft'};
    if(current.i!==i)return {};
    const t=clock();
    if(t>=duration)return {mood};
    // A 34 ms sample window tracks syllables even during frame drops. The
    // vowel estimate only shapes the mouth. Silence closes it independently.
    const f=t/duration;
    const letter=text[Math.floor(f*text.length)]?.toLowerCase()||'';
    const round=/[ouqw]/.test(letter)?.81:.11,wide=/[ieay]/.test(letter)?.86:.2;
    let jaw;
    if(source){
      const data=source.buffer.getChannelData(0),hz=source.buffer.sampleRate;
      const from=Math.floor((offset+rate[i]*t)*hz);
      const end=Math.min(data.length,from+Math.floor(.034*hz));
      let power=0;
      for(let j=from;j<end;j+=3)power+=data[j]*data[j];
      const rms=Math.sqrt(power*3/Math.max(1,end-from));
      jaw=Math.min(1,Math.sqrt(Math.max(0,rms-.004)*6.9));
    }
    return {speaking:true,mood,jaw,round,wide};
  }
  button.addEventListener('click',()=>toggle());
  update();
  return {say,stop,toggle,acting,update,tune,get enabled(){return enabled},get over(){return !current||clock()>current.duration+.56}};
}
