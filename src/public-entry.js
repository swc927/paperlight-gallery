import {activate,checkedSelection,selectEdition} from './edition.js';
import {openSeaItem} from './opensea.js';

const revision=__PRINT_REVISION__,store='paperlight-owned-'+revision;
const manifest=document.getElementById('prints');
const data=JSON.parse(manifest.textContent);
const ids=data.items.map(item=>item.number);
const now=Math.floor(Date.now()/1000);
const check=value=>checkedSelection(value,revision,ids,now);

async function holdings(){
  const site=location.origin;
  const mirror=site==='https://swc927.github.io';
  if(!mirror&&site!=='https://phantabear.com'&&site!=='https://www.phantabear.com')return null;
  // No wallet request or visitor-side Ethereum calls. The endpoint can only hide approved IDs.
  let saved=null;
  try{saved=check(JSON.parse(localStorage.getItem(store)))}catch{}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
  try{
    const response=await fetch(mirror?'https://phantabear.com/holdings.php':'/holdings.php',{
      signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'
    });
    if(response.ok&&Number(response.headers.get('Content-Length'))<=8192){
      const latest=check(await response.json());
      if(latest&&(!saved||latest.block>=saved.block)){
        try{localStorage.setItem(store,JSON.stringify(latest))}catch{}
        return latest;
      }
    }
  }catch{}finally{clearTimeout(timer)}
  return saved;
}

async function launch(){
  const selection=await holdings();
  const edition=selectEdition(data.items,revision,selection);
  activate(edition);
  const count=edition.active.length;
  if(count!==ids.length){
    data.items=edition.active;
    manifest.textContent=JSON.stringify(data);
    document.title=document.title.replace(/\d+ PhantaBears/,count+' PhantaBears');
  }
  if(count<6){
    // The walk needs six distinct cast members. Keep the remaining prints accessible.
    const panel=document.getElementById('loading');
    panel.querySelector('small').textContent=count?'Selected works on OpenSea':'The exhibition is between hangings.';
    panel.querySelector('.bar').remove();
    // Paid guest displays remain accessible even if the main collection empties.
    const {openGuest}=await import('./guest.js');
    const overlay=document.getElementById('overlay'),button=document.createElement('button');
    button.id='vvip';button.textContent='VVIP Salon';
    let room=null,frame,last;
    function exit(){
      cancelAnimationFrame(frame);room.dispose();room=null;
      overlay.hidden=true;overlay.replaceChildren();panel.hidden=false;button.focus();
    }
    function draw(t){
      room.step(t/1000,(t-last)/1000);last=t;frame=requestAnimationFrame(draw);
    }
    button.onclick=()=>{
      panel.hidden=true;
      room=openGuest({openPanel:(type,html)=>{
        overlay.className=type;overlay.innerHTML=html;overlay.hidden=false;
      },exit});
      last=performance.now();draw(last);
    };
    panel.append(button);
    window.addEventListener('keydown',e=>{if(e.key==='Escape')room?.back()});
    if(location.hash==='#vvip')button.click();
    for(const item of data.items){
      const a=document.createElement('a');
      a.textContent=item.title;a.href=openSeaItem(data.series,item.number);a.rel='noopener noreferrer';
      a.target='_blank';a.style.color='inherit';panel.append(a);
    }
    return;
  }
  await import('./main.js');
}
launch();
