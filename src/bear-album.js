import * as T from 'three';
import {makeBear} from './bear-rig.js';
import {lookup} from './companions.js';
import {findPhoto,photoGallery,photoArrivals} from './edition.js';

export const paw=`<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor;stroke:none"><ellipse cx="4.4" cy="10" rx="2.5" ry="3.2" transform="rotate(-27 4.4 10)"/><ellipse cx="9" cy="5.6" rx="2.45" ry="3.45"/><ellipse cx="15" cy="5.6" rx="2.45" ry="3.45"/><ellipse cx="19.6" cy="10" rx="2.5" ry="3.2" transform="rotate(27 19.6 10)"/><path d="M12 10c-3 0-8 5-8 8 0 4.5 4.9 3 8 2.4 3.1.6 8 2.1 8-2.4 0-3-5-8-8-8Z"/></svg>`;
const hex=c=>'#'+c.toString(16).padStart(6,'0');

// Small offscreen photographs of the actual models. The album captures
// only visible rows, without adding a second WebGL context or 90 live rigs.
export function makeAlbum(renderer,studio,bears){
  const pictures=[],size=238;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.665,.665,.665,-.665,.1,9);
  camera.position.set(0,1.35,3);camera.lookAt(0,1.235,0);
  const sun=new T.DirectionalLight(0xfff1de,1.58);sun.position.set(-3,5,4);
  scene.add(sun,new T.HemisphereLight(0xf9f9ff,0xd9b7be,1.7));
  const target=new T.WebGLRenderTarget(size,size,{samples:2});
  target.texture.colorSpace=T.SRGBColorSpace;
  const buffer=new Uint8Array(size*size*4),sheet=document.createElement('canvas');
  sheet.width=sheet.height=size;
  const pen=sheet.getContext('2d'),pixels=pen.createImageData(size,size);
  function take(i,model){
    if(pictures[i])return pictures[i];
    const spec=bears[i],actor=model??makeBear(spec,studio);
    const {root}=actor,old=root.parent,where=root.position.clone(),before=root.rotation.clone();
    const visible=root.visible,rt=renderer.getRenderTarget();
    const matched=!!spec.traits;
    const span=matched?.813:.665;
    Object.assign(camera,{left:-span,right:span,top:span,bottom:-span});
    camera.updateProjectionMatrix();
    scene.background=new T.Color(spec.accent).lerp(new T.Color(0xffecd3),.48);
    try{
      const center=matched?1.196:spec.hat===4?1.375:1.29;
      camera.position.set(matched?.08:0,center+.115,3);
      camera.lookAt(camera.position.x,center,0);
      scene.add(root);root.visible=true;root.position.set(0,0,0);
      root.rotation.set(0,matched?.38:i%2?.24:-.24,0);
      actor.update(0,0,false,true,true,{mood:'smile'});
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,size,size,buffer);
      for(let y=0;y<size;y++){
        const offset=(size-y-1)*size*4;
        pixels.data.set(buffer.subarray(offset,offset+size*4),y*size*4);
      }
      pen.putImageData(pixels,0,0);
      return pictures[i]=sheet.toDataURL('image/webp',.9);
    }finally{
      renderer.setRenderTarget(rt);scene.remove(root);
      root.position.copy(where);root.rotation.copy(before);root.visible=visible;
      if(old)old.add(root);
      if(!model)actor.dispose();
    }
  }
  let watcher,task,refresh;
  function close(){
    refresh=null;watcher?.disconnect();watcher=null;cancelAnimationFrame(task);task=0;
  }
  function show(panel,members,player,visit){
    const list=panel.querySelector('.bearCards'),search=panel.querySelector('input');
    const filter=panel.querySelector('select'),count=panel.querySelector('output');
    if(visit)panel.querySelector('[data-cmd=newTeam]').hidden=true;
    if(player<0)filter.options[1].textContent='Last group';
    const shown=new Set();
    function job(){
      task=0;
      if(!panel.isConnected||!shown.size)return;
      const node=shown.values().next().value;
      shown.delete(node);
      if(node.isConnected)node.src=take(+node.dataset.id);
      if(shown.size)task=requestAnimationFrame(job);
    }
    const observer=new IntersectionObserver(rows=>{
      if(watcher!==observer)return;
      for(const row of rows){
        if(row.isIntersecting&&!row.target.hasAttribute('src'))shown.add(row.target);
        else shown.delete(row.target);
      }
      if(!task&&shown.size)task=requestAnimationFrame(job);
    },{root:list,rootMargin:'70px'});
    watcher=observer;
    function draw(){
      watcher.disconnect();shown.clear();
      const present=visit?visit.rows.map(r=>r.bear):members;
      const results=bears.filter(b=>(filter.value==='all'||present.includes(b.i))&&lookup(b,search.value));
      count.textContent=results.length+' / '+bears.length;
      list.innerHTML=results.map(({i,name,number,style,accent})=>{
        const active=members[player]===i,guest=present.includes(i);
        const locked=visit?.taken(i),disabled=locked?' disabled':'';
        return `<article class="bearCard" style="--felt:${hex(accent)}" data-bear="${i}">
          <button class="bearPic"${disabled} data-cmd="wear-${i}" aria-label="Play as ${name} number ${number}">
            <img alt="" data-id="${i}" ${pictures[i]?'src="'+pictures[i]+'"':''}>
            ${guest?'<small>'+(active?'Playing':locked?'In use':player<0?'Group':'Here')+'</small>':''}
            <span><b>${name}</b><strong>#${number}</strong></span></button>
          <span class="accessory">${style[0]} · ${style[1]}</span>
          <div><button${disabled} data-cmd="wear-${i}">${active?'Resume':locked?'In use':'Play'}</button>
          ${visit?'':`<button data-cmd="${active?'portraitBear':'meet-'+i}">${active?'Portrait':'Talk'}</button>`}</div>
        </article>`;
      }).join('')||'<p>No bears match. Try a number, a name or a piece of clothing.</p>';
      const photo=__PAGES__&&findPhoto(search.value);
      if(photo){
        if(!results.length)list.replaceChildren();
        list.insertAdjacentHTML('afterbegin',`<a class="bearPhotoLink" href="${photo.href}" target="_blank" rel="noopener noreferrer">View #${photo.id} in the photo gallery ↗</a>`);
      }
      list.scrollTop=0;
      list.querySelectorAll('img:not([src])').forEach(img=>watcher.observe(img));
    }
    refresh=()=>{const top=list.scrollTop;draw();list.scrollTop=top};
    draw();search.oninput=draw;filter.onchange=draw;
    search.onkeydown=e=>{
      if(e.key==='Enter')list.querySelector('a.bearPhotoLink,[data-cmd]:not(:disabled)')?.click();
      if(!['Escape','Tab'].includes(e.key))e.stopPropagation();
    };
  }
  function markup(closeButton){
    return `<section class="panel bearBook">${closeButton}
      <div class="bearTitle"><div><div class="caps">${paw} Paperlight companions</div>
      <h2>Choose a bear</h2></div>
      ${__PAGES__?`<a class="bearPhotoLink" href="${photoGallery}" target="_blank" rel="noopener noreferrer">${photoArrivals.length?`<b>${photoArrivals.length} new</b>`:''} Photo gallery ↗</a>`:''}
      <button data-cmd="newTeam">New group</button></div>
      <div class="bearFilter"><input type="search" aria-label="Find a bear" placeholder="Name, # or outfit" autocomplete="off">
      <select aria-label="Show bears"><option value="all">All bears</option><option value="here">Here now</option></select>
      <output aria-live="polite"></output></div>
      <div class="bearCards"></div></section>`;
  }
  return {take,show,close,markup,refresh:()=>refresh?.()};
}
