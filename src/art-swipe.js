// Listen once on the persistent overlay. Cards are replaced on every turn.
const surface='.printView .collector,.printZoom .enlargedPrint,.printZoom .fullPrint,.gViewing #gCard,#jayDetail';
const picture='.plaqueImage img,.fullPrint,#gCard>img,.jayArt';
const controls='a,button:not(.plaqueImage),input,select,textarea,[contenteditable]';

export function artSwipe(overlay,turn){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let drag,blockUntil=0,animation;
  function settle(art,from){
    if(!art||!from||reduced.matches)return;
    animation=art.animate([{translate:from+'px',opacity:.83},{translate:'0px',opacity:1}],
      {duration:155,easing:'cubic-bezier(.2,.75,.3,1)'});
  }
  function cancel(){
    if(!drag)return;
    const {art,shift}=drag;
    drag=null;
    art.style.translate='';
    settle(art,shift);
  }
  overlay.addEventListener('dragstart',e=>{
    if(drag)e.preventDefault();
  });
  overlay.addEventListener('pointerdown',e=>{
    blockUntil=0;
    if(drag){cancel();return}
    if(!e.isPrimary||e.button!==0||
      (window.visualViewport?.scale>1.01&&!document.body.style.getPropertyValue('--fit-layout'))||e.target.closest(controls))return;
    const card=e.target.closest(surface);
    const art=card?.matches(picture)?card:card?.querySelector(picture);
    if(!art||e.pointerType==='mouse'&&!art.contains(e.target))return;
    animation?.cancel();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,art,shift:0,axis:'',
      threshold:Math.min(58,Math.max(32,art.clientWidth*.14))};
    if(e.isTrusted)e.target.setPointerCapture(e.pointerId);
  },true);
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,ax=Math.abs(dx),ay=Math.abs(e.clientY-drag.y);
    if(!drag.axis&&Math.max(ax,ay)>9)drag.axis=ax>ay*1.35?'x':'y';
    if(drag.axis!=='x'||reduced.matches)return;
    // Transform just the artwork, without reading layout or redrawing the room.
    drag.shift=Math.max(-24,Math.min(24,dx*.24));
    drag.art.style.translate=drag.shift+'px';
  }
  overlay.addEventListener('pointermove',move,{passive:true});
  for(const name of ['pointercancel','lostpointercapture']){
    overlay.addEventListener(name,e=>{if(e.pointerId===drag?.id)cancel()});
  }
  window.addEventListener('blur',cancel);
  window.addEventListener('resize',cancel);
  overlay.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.id)return;
    move(e);
    const {x,y,axis,art,threshold,shift}=drag;
    drag=null;
    const dx=e.clientX-x;
    art.style.translate='';
    if(!axis)return;
    // A synthesized click can otherwise reach the *new* card after a swipe.
    blockUntil=performance.now()+500;
    if(!art.isConnected)return;
    if(axis!=='x'||Math.abs(dx)<Math.max(threshold,Math.abs(e.clientY-y)*1.35)){
      settle(art,shift);return;
    }
    const direction=dx<0?1:-1;
    turn(direction);
    const next=overlay.querySelector(picture);
    settle(next,next===art?shift:direction*22);
  });
  overlay.addEventListener('click',e=>{
    if(e.detail&&performance.now()<blockUntil){
      blockUntil=0;e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
}
