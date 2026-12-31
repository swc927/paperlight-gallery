// Keep the escape control in the visible part of a pinch-zoomed page, even
// when a modal owns the focus loop. Page zoom is independent of camera zoom.
export function bindFitView(resetCamera){
  const view=window.visualViewport,button=document.getElementById('fitView');
  const dock=button.parentElement,overlay=document.getElementById('overlay');
  const meta=document.querySelector('meta[name=viewport]');
  let queued=false,resetting=false,fittedScale=0;
  function place(){
    queued=false;
    const scale=view?.scale||1;
    // If the browser retains its pinch, fit the entire game in the visible
    // rectangle. A subsequent pinch hands magnification back to the browser.
    if(fittedScale){
      if(Math.abs(fittedScale-scale)>.003){
        fittedScale=0;
        document.body.style.removeProperty('--fit-layout');
      }else{
        document.body.style.setProperty('--fit-layout',
          'translate('+view.offsetLeft+'px,'+view.offsetTop+'px) scale('+(1/scale)+')');
      }
    }
    const zoomed=scale>1.003&&!fittedScale;
    const parent=zoomed&&!overlay.hidden?overlay:dock;
    if(button.parentElement!==parent)parent.append(button);
    button.toggleAttribute('data-floating',zoomed);
    if(zoomed){
      // The visual viewport may pan while the layout viewport stays still.
      const x=view.offsetLeft+view.width,y=view.offsetTop+view.height;
      button.style.transform='translate('+x+'px,'+y+'px) scale('+(1/scale)+') translate(calc(-100% - 12px - env(safe-area-inset-right)),calc(-100% - 12px - env(safe-area-inset-bottom)))';
    }else button.style.removeProperty('transform');
    button.hidden=false;
  }
  function schedule(){
    if(!queued){queued=true;requestAnimationFrame(place)}
  }
  view?.addEventListener('resize',schedule);
  view?.addEventListener('scroll',schedule);
  window.addEventListener('pageshow',schedule);
  new MutationObserver(schedule).observe(overlay,{childList:true,attributes:true,attributeFilter:['hidden']});
  button.addEventListener('click',e=>{
    e.stopPropagation();
    resetCamera();
    if(resetting||fittedScale||!meta||!view||view.scale<=1.003)return;
    // There is no writable VisualViewport.scale. Prompt a fresh layout with
    // a near-identical initial scale, then restore the exact author setting.
    // Never lock zoom, reload the session or leave a viewport override behind.
    const original=meta.content;
    resetting=true;
    meta.content=original.replace(/initial-scale=[\d.]+/,'initial-scale=1.001');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      meta.content=original;
      requestAnimationFrame(()=>{
        if(view.scale>1.003)fittedScale=view.scale;
        resetting=false;
        schedule();
      });
    }));
  });
  place();
}
