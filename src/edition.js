// These bindings are fixed for a visit. Rooms never remap bears in mid-walk.
export const fitsSalons=n=>Number.isInteger(n)&&n>=72&&n<=108;
// Local builds import the floor plan immediately. Read their collection once
// before the first wall is placed. The public entry selects its subset first.
export const localPrints=typeof __PAGES__!=='undefined'&&!__PAGES__
  ?JSON.parse(document.getElementById('prints').textContent):null;
const localTotal=localPrints?.series==='PhantaBear'?localPrints.items.length:0;
export let exhibitCount=fitsSalons(localTotal)?localTotal:90,editionKey='local',originalSlots=[];

export function checkedSelection(data,revision,ids,now){
  if(!data||data.revision!==revision||!Number.isSafeInteger(data.block)||data.block<1||
     !Number.isSafeInteger(data.checked)||data.checked<1||data.checked>now+300||
     !Array.isArray(data.visible)||data.visible.length>ids.length)return null;
  const subset=new Set(data.visible);
  if(subset.size!==data.visible.length)return null;
  const ordered=ids.filter(id=>subset.has(id));
  if(ordered.length!==subset.size||ordered.some((id,i)=>id!==data.visible[i]))return null;
  return {revision,checked:data.checked,block:data.block,visible:ordered};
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

export function activate({active,slots,key}){
  originalSlots=slots;editionKey=key;
  exhibitCount=fitsSalons(active.length)?active.length:90;
}
