import {worksMeta} from './catalog.js';
import {halls} from './plan.js';

const urls=JSON.parse(document.getElementById('wing-art').textContent);
export const works=worksMeta.map((piece,i)=>({...piece,url:urls[i],bay:Math.floor(i/8)}));
const genres=['Streetwear portraits','High fantasy','Mecha & cyberpunk','Shoujo romance','Monochrome manga','Chibi worlds'];
const cover=[4,10,17,24,35,41];
const found=new Set();
try{
  for(const i of JSON.parse(localStorage.getItem('paperlight-wings')||'[]'))if(works[i])found.add(i);
}catch{}
function score(bay){
  return works.reduce((count,w,i)=>count+Number(w.bay===bay&&found.has(i)),0);
}
export function countArt(){return found.size}
export function discover(i){
  const fresh=!found.has(i);
  found.add(i);
  try{localStorage.setItem('paperlight-wings',JSON.stringify([...found]))}catch{}
  return fresh&&(found.size===48?'All 48 works found!':score(works[i].bay)===8?halls[works[i].bay]+' collection complete!':'');
}
export function exhibitionMap(bay,close,action,svg,special){
  const cards=halls.map((name,k)=>{
    const n=score(k);
    return `<button class="wing-card" data-cmd="warp${k}" aria-label="Visit ${name}">
      <img src="${works[cover[k]].url}" alt=""><b>${n===8?'✓ ':''}${n} / 8</b>
      <small>${k===bay?'YOU ARE HERE':'0'+(k+1)}</small><strong>${name}</strong>
      <span>${genres[k]}</span></button>`;
  }).join('');
  return `<section class="panel directory">${close}
    <div class="caps">Grand promenade &nbsp; · &nbsp; 96 m</div><h2>Galleries</h2>
    <p>Walk through all six halls or choose a starting point. Open a painting to collect it.</p>
    ${special}<div class="wingGrid">${cards}</div><div class="mapfoot">${action('lobby','Marina Bay lobby','secondary')}
    <span>${found.size} of 48 works seen</span>${action('tour','Walk the halls '+svg('arrow'))}</div>
  </section>`;
}
export function renderArt(i,zoom,action,close,svg){
  const w=works[i], picture=`<img src="${w.url}" alt="${w.title}">`;
  if(zoom)return close+picture;
  return `<section class="panel artpanel feature">${close}
    <button class="print" title="Enlarge artwork" data-cmd="zoom">${picture}</button>
    <div class="arttext"><div class="caps">${halls[w.bay]} &nbsp; / &nbsp; ${i%8+1} of 8</div>
    <h2>${w.title}</h2><p>${w.caption}</p><div class="artGenre">${genres[w.bay]}</div>
    <div class="actionbar">${action('zoom','Enlarge '+svg('expand'))}${action('close','Step back','secondary')}</div>
    <div class="actionbar">${action('artPrev','Previous','secondary')}${action('artNext','Next '+svg('arrow'),'secondary')}</div>
    </div></section>`;
}
