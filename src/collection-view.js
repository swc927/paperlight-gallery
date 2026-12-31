import {fitsSalons,localPrints,volume,findPhoto} from './edition.js';
import {bays} from './arcade-plan.js';
import {arrivalPlate} from './arrival-plate.js';
import {glassFinish} from './print-glass.js';
import {works} from './exhibition.js';
import {batch,printPage,matches} from './print-plan.js';
import {makeWall} from './print-wall.js';
import {hangArcade} from './arcade-prints.js';
import {phrase} from './print-voice.js';
import {openSeaItem} from './opensea.js';

const payload=__PAGES__?JSON.parse(document.getElementById('prints').textContent):localPrints;
export const personal=!!payload;
export const printNumbers=payload?.series==='PhantaBear'&&(__PAGES__||fitsSalons(payload.items.length))?payload.items.map(item=>item.number):[];
export const printImage=i=>payload.items[i].image;
export const wardrobe=printNumbers.length?payload.items.map(({traits})=>{
  const {Skin,Head,Clothes,Bag,Glasses,Accessories,Necklace}=traits;
  return {Skin,Head,Clothes,Bag,Glasses,Accessories,Necklace};
}):[];
const collection=payload??{
  label:'Paperlight',series:'Artist selection',
  items:works.map((w,i)=>({image:w.url,number:String(i+1),title:w.title,traits:{Style:w.caption}}))
};
const {label,series,items}=collection;
// Keep the theatre, visits and character selection indexed only by the supplied
// artwork. Number plates are a separate series in the hall and its catalogue.
const displayed=items.concat(volume.ids.map(number=>({
  number,title:'PhantaBear #'+number,image:arrivalPlate(number),photo:findPhoto(number).href,traits:{Type:'Arrival'}
})));
function marketplace(item){
  const href=openSeaItem(series,item.number);
  if(!href)return '';
  return `<a class="openSeaLink" href="${href}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
    aria-label="View on OpenSea, PhantaBear #${item.number} (opens in a new tab)" title="Check availability on OpenSea in a new tab">
    View on OpenSea<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 18 6M7 6h11v11"/></svg></a>`;
}
const printCue=item=>series==='PhantaBear'?`<div id="printCue">
  <button data-cmd="printPlay" title="Replay print voice" aria-label="Replay print voice">
    <span aria-hidden="true" class="wave"><i></i><i></i><i></i><i></i><i></i></span><span lang="zh-Hans">${phrase}</span></button>
  <button data-cmd="printMute"><svg aria-hidden="true"><use href="#speak"/></svg></button>
  ${marketplace(item)}<small role="status"></small></div>`:'';
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const name=escape(series),owner=escape(__PAGES__?'PhantaBear':label);
export const printCount=items.length;
const pages=Math.ceil(printCount/batch);
const bar=document.getElementById('salonBar');
const chevron='<svg aria-hidden="true"><use href="#arrow"/></svg>';
const emblem='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zM7 5v8m5-8v8m5-8v8M8 13v6m8-6v6"/></svg>';
let page=0,requested=0,slots=[],latest=0,active=0,query='',scroll=0,order=[];
const full=displayed.map((_,i)=>i);
export const feature=`<button data-cmd="salon" class="invitation">${emblem}<strong>Jay Chou · ${name}</strong><span>${items.length} prints</span>${chevron}</button>`;
export const fillArcade=scene=>hangArcade(scene,{items:displayed});
export const printTitle=i=>escape(displayed[i].title);
export function salonControls(inside,hall=false){
  if(!inside){
    bar.innerHTML=`<button data-trip="enter" class="ticket">${emblem} Jay Chou · ${name}<kbd>J</kbd></button>`;
    return;
  }
  bar.innerHTML=`<div><button data-trip="list" title="Browse collection (J)">${name} · ${displayed.length}</button>
    ${hall?'<button data-trip="theatre">Theatre</button>':fitsSalons(printNumbers.length)?'<button data-trip="arcade" title="Explore '+bays+' salons (L)">'+displayed.length+' Lightboxes</button>':''}
    <button data-trip="wall">Full wall</button>${hall?'':'<button data-trip="stage">Piano</button>'}<button data-trip="entry">${hall?'Entrance':'Aisle'}</button></div>
    <div class="hanging"><button aria-label="Previous ${hall?'room':'frames'}" data-trip="back">${chevron}</button>
    ${hall?'<button class="frameText" data-trip="map" aria-haspopup="dialog" title="Choose a salon">Map <span id="pageLabel" aria-live="polite">1 / '+bays+'</span></button>':'<span class="frameText">Frames <span id="pageLabel" aria-live="polite">'+(page+1)+' / '+pages+'</span></span>'}
    <button aria-label="Next ${hall?'room':'frames'}" data-trip="forward">${chevron}</button><button data-trip="show" title="Watch light show (T)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18l14-9z" style="fill:currentColor;stroke:none"/></svg>Light show</button>
    <button data-trip="music" title="Gallery music (U)" aria-label="Music" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17V6l12-3v12M9 10l12-3"/><ellipse cx="6" cy="17" rx="3" ry="2.4"/><ellipse cx="18" cy="15" rx="3" ry="2.4"/></svg><span>Music</span></button>
    <button data-trip="shine" title="Toggle glass reflections" aria-label="Art shine" aria-pressed="${!!glassFinish.value}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 1V8M15.5 4.5h7"/></svg><span>Shine</span></button></div>`;
}
export async function fillSalon(scene,room){
  const [wall]=await Promise.all([makeWall(scene,collection),hang(room,0)]);
  room.wall=wall;room.step(0);
}
export async function hang(room,to){
  const request=++latest;
  const next=(to+pages)%pages,indices=printPage(items.length,next);
  requested=next;
  const pictures=await Promise.all(indices.map(async i=>{
    const item=items[i],image=new Image();
    image.src=item.image;await image.decode();
    return {title:item.title,subtitle:label+'   ·   '+String(i+1).padStart(2,'0')+' / '+items.length,image};
  }));
  if(request!==latest)return false;
  slots=indices;page=next;
  room.setPage(pictures);
  const output=document.getElementById('pageLabel');
  if(output)output.textContent=(page+1)+' / '+pages;
  return true;
}
export const changeFrames=(room,delta)=>hang(room,requested+delta);
export const slotName=i=>escape(items[slots[i]].title);
export const slotIndex=i=>slots[i];
export function zoomPrint(){
  const item=displayed[active],link=marketplace(item);
  const photo=`<img class="fullPrint" alt="${escape(item.title)}" src="${item.image}">`;
  return link?`<div class="enlargedPrint">${photo}${link}</div>`:photo;
}
export async function locate(room){
  const target=active;
  if(!slots.includes(target)&&!await hang(room,Math.floor(target/batch)))return null;
  return room.frames[slots.indexOf(target)];
}

export function browse(open,close,overlay,reset=false){
  if(reset){scroll=0;query=''}
  open('catalogue',`<section class="panel folio">${close}
    <div class="folioHead"><div><div class="caps">${owner} &nbsp; · &nbsp; ${__PAGES__?'FAN EXHIBITION':'PRIVATE EXHIBITION'}</div>
    <h2>${name}</h2></div><label class="findPrint"><input type="search" autocomplete="off" aria-label="Search by number or trait" placeholder="Number or trait" value="${escape(query)}">
    <span aria-live="polite"></span></label></div><div class="shelves"></div></section>`);
  const input=overlay.querySelector('input'),list=overlay.querySelector('.shelves');
  function filter(){
    query=input.value;
    order=full.filter(i=>matches(displayed[i],query));
    overlay.querySelector('.findPrint span').textContent=order.length+' / '+displayed.length;
    list.innerHTML=order.map(i=>{
      const item=displayed[i],title=escape(item.title);
      return `<button class="mini" data-cmd="collect-${i}" aria-label="${title}"><img loading="lazy" src="${item.image}" alt=""><span>${personal?'#'+item.number:title}</span></button>`;
    }).join('')||'<p>No matches. Try a different number or trait.</p>';
  }
  filter();list.scrollTop=scroll;
  list.onscroll=()=>{scroll=list.scrollTop};
  input.oninput=()=>{scroll=0;filter();list.scrollTop=0};
  input.onkeydown=e=>{
    if(e.key==='Enter')list.querySelector('button')?.click();
    if(e.key!=='Tab'&&e.key!=='Escape')e.stopPropagation();
  };
}
export function showPrint(i,open,close,fromWall=false){
  if(fromWall){query='';order=full;scroll=0}
  active=i;
  const item=displayed[i],title=escape(item.title);
  if(item.photo){
    open('printView',`<section class="panel collector arrivalDetail">${close}
      <button class="plaqueImage" data-cmd="magnify" title="Enlarge number plate"><img alt="Number plate for ${title}" src="${item.image}"></button>
      <div class="labelText"><div class="caps">New arrival · Lightbox ${i+1}</div>
      <h2>${title}</h2><p>Open the photo gallery to see the original artwork.</p>
      <div class="printActions"><a class="openSeaLink arrivalPhoto" href="${item.photo}" target="_blank" rel="noopener noreferrer">View photo ↗</a>${marketplace(item)}
      <button data-cmd="findBox">Find lightbox</button></div>
      <div class="pager"><button data-cmd="older" aria-label="Previous print">${chevron}</button>
      <button data-cmd="shelves">Collection</button>
      <button data-cmd="newer" aria-label="Next print">${chevron}</button></div></div></section>`);
    return;
  }
  const details=Object.entries(item.traits).map(([k,v])=>`<div><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('');
  open('printView',`<section class="panel collector">${close}
    <button class="plaqueImage" data-cmd="magnify" title="Enlarge"><img alt="${title}" src="${item.image}"></button>
    <div class="labelText"><div class="caps">${owner} &nbsp; · &nbsp; ${order.indexOf(i)+1} of ${order.length}</div>
    <h2>${title}</h2>${printCue(item)}<dl>${details}</dl>
    <div class="printActions">${printNumbers.length?'<button class="primary" data-cmd="previewBear">3D preview</button><button data-cmd="buddy">Play companion</button>':''}<button data-cmd="locate">See in room</button>
    ${fitsSalons(printNumbers.length)&&!bar.querySelector('[data-trip=theatre]')?'<button data-cmd="findBox">Find lightbox</button>':'<button data-cmd="magnify">Enlarge</button>'}</div>
    <div class="pager"><button data-cmd="older" aria-label="Previous print">${chevron}</button>
    <button data-cmd="shelves">Collection</button>
    <button data-cmd="newer" aria-label="Next print">${chevron}</button></div></div></section>`);
}
export const currentPrint=()=>active;
export const offsetPrint=delta=>order[(order.indexOf(active)+delta+order.length)%order.length];
