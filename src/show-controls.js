import {lighting,views,takeLength,shot} from './show.js';

const list=labels=>labels.map((label,i)=>`<option value="`+i+`">`+label+`</option>`).join('');
export function openShow(room,open,overlay,svg,close,initial=0){
  const engine=room.show;
  let index=initial,timer=0,playing=engine.moving;
  open('showtime',`<div class="showBrand"><span>Jay Chou</span><small>LIGHT SHOW</small></div>`+
    close+`<button class="round cleanFrame" data-cmd="hideRail" aria-label="Hide controls" title="Hide controls (H). Tap anywhere to restore.">`+svg('expand')+`</button>
    <button class="restoreFrame" data-cmd="hideRail" aria-label="Show controls"></button>
    <div class="cinemaRail">
    <button data-cmd="playTour" title="Toggle camera tour (Space)"></button>
    <div class="showAngles">
      <button data-cmd="rewind" aria-label="Previous view">`+svg('arrow')+`</button>
      <select id="showView" aria-label="Camera view">`+list(views)+`</select>
      <button data-cmd="advance" aria-label="Next view">`+svg('arrow')+`</button>
      <div class="shotTime"></div>
    </div>
    <label class="showLook"><svg viewBox="0 0 24 24"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="4.5"/></svg>
    <select id="showLook" aria-label="Lighting">`+list(lighting)+`</select></label>
    <button data-cmd="motion" title="Switch room motion on or off"></button>
    </div>`);
  const get=s=>overlay.querySelector(s);
  const select=get('#showView'),look=get('#showLook'),bar=get('.shotTime');
  const run=get('[data-cmd=playTour]'),motion=get('[data-cmd=motion]');
  function sync(){
    select.value=String(index);look.value=String(engine.style);
    run.textContent=playing?'Pause tour':'Play tour';
    motion.textContent=engine.moving?'Freeze lights':'Run lights';
    motion.setAttribute('aria-pressed',String(!engine.moving));
  }
  function go(i,auto=false){
    index=(i+views.length)%views.length;playing=auto;
    timer=auto?0:takeLength*.5;sync();
  }
  select.onchange=()=>go(Number(select.value));
  look.onchange=()=>engine.lighting(Number(look.value));
  function command(cmd){
    if(cmd==='rewind'||cmd==='advance')go(index+(cmd==='advance'?1:-1));
    if(cmd==='hideRail'){
      const away=overlay.classList.toggle('clean');
      get(away?'.restoreFrame':'.cleanFrame').focus({preventScroll:true});
    }
    if(cmd==='motion')engine.move(!engine.moving);
    if(cmd==='playTour')playing=!playing;
    sync();
  }
  if(!playing)timer=takeLength*.5;
  sync();
  return {command,step(camera,dt){
    if(playing){
      timer+=dt;
      if(timer>=takeLength)go(index+1,true);
    }
    const progress=timer/takeLength;
    bar.style.transform='scaleX('+(playing?progress:0)+')';
    const frame=shot(index,progress,camera.aspect);
    camera.position.set(...frame.eye);camera.lookAt(...frame.focus);
    return frame.fov;
  }};
}
