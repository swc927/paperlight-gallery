// These bindings are fixed for a visit. Rooms never remap bears in mid-walk.
export const fitsSalons=n=>Number.isInteger(n)&&n>=72&&n<=180;
// Local builds import the floor plan immediately. Read their collection once
// before the first wall is placed. The public entry selects its subset first.
export const localPrints=typeof __PAGES__!=='undefined'&&!__PAGES__
  ?JSON.parse(document.getElementById('prints').textContent):null;
const localTotal=localPrints?.series==='PhantaBear'?localPrints.items.length:0;
export let exhibitCount=fitsSalons(localTotal)?localTotal:90,editionKey='local',originalSlots=[];
export let photoArrivals=[],volume=arrivalVolume(exhibitCount,[]);
// Keep the supplied cast intact. A volume adds only numbered, locally drawn
// cards, leaving the original images in the independent photo viewer.
export function arrivalVolume(actors,ids,page=1){
  const capacity=Math.max(36,180-actors);
  const pages=Math.max(1,Math.ceil(ids.length/capacity));
  const current=Number.isInteger(page)&&page>=1&&page<=pages?page:1;
  const start=(current-1)*capacity;
  return {current,pages,start,ids:ids.slice(start,start+capacity)};
}
export const photoGallery='https://phantabear.com/prints.php';

export function checkedSelection(data,revision,ids,now){
  if(!data||data.revision!==revision||!Number.isSafeInteger(data.block)||data.block<1||
     !Number.isSafeInteger(data.checked)||data.checked<1||data.checked>now+300||
     !Array.isArray(data.visible)||data.visible.length>ids.length)return null;
  const subset=new Set(data.visible);
  if(subset.size!==data.visible.length)return null;
  const ordered=ids.filter(id=>subset.has(id));
  if(ordered.length!==subset.size||ordered.some((id,i)=>id!==data.visible[i]))return null;
  const snapshot={revision,checked:data.checked,block:data.block,visible:ordered};
  // Photo-only numbers stay out of the playable slots.
  if('arrivals' in data){
    const list=data.arrivals,base=new Set(ids);
    if(!Array.isArray(list)||list.length+ordered.length>10000||new Set(list).size!==list.length||
       list.some(id=>typeof id!=='string'||!/^(0|[1-9]\d{0,3}|10000)$/.test(id)||base.has(id)))return null;
    snapshot.arrivals=list.slice();
  }
  return snapshot;
}

export function findPhoto(query){
  const match=/^#?(\d{1,5})$/.exec(query.trim());
  if(!match)return null;
  const id=String(Number(match[1])),index=photoArrivals.indexOf(id);
  return index<0?null:{id,href:photoGallery+'?page='+(1+Math.floor(index/12))+'#bear-'+id};
}

export function selectEdition(items,revision,selection){
  const held=selection?new Set(selection.visible):null;
  const slots=[],active=[];
  let mask='';
  for(const [i,item] of items.entries()){
    const visible=!held||held.has(item.number);
    mask+=visible?'1':'0';
    if(visible){slots.push(i);active.push(item)}
  }
  // Distinct selections cannot assign two different tokens to the same network slot.
  const suffix=mask.match(/.{1,4}/g).map(s=>parseInt(s,2).toString(16)).join('');
  return {active,slots,key:revision+'-'+suffix};
}

export function activate({active,slots,key},arrivals=[]){
  photoArrivals=arrivals;
  originalSlots=slots;editionKey=key;
  const playable=fitsSalons(active.length);
  exhibitCount=playable?active.length:90;
  const requested=typeof location!=='undefined'?Number(new URLSearchParams(location.search).get('volume')):1;
  volume=arrivalVolume(exhibitCount,playable?arrivals:[],requested);
  // Different walls or different volumes cannot share walking coordinates.
  if(volume.ids.length)editionKey+='-v'+volume.current+'p'+volume.ids.length;
}
