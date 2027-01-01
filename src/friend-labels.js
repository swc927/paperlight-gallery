// The main floor and VVIP use different cameras. Both project the actual
// rendered rig, then use this same lightweight, non-interactive HUD layer.
export function friendTag(layer,id){
  const tag=document.createElement('div');
  tag.className='friend-tag';
  tag.dataset.noTranslate='';
  if(!id)tag.classList.add('is-self');
  else if(layer.id==='gLabels')tag.dataset.salonFriend=id;
  else tag.dataset.friend=id;
  tag.hidden=true;
  tag.innerHTML='<bdi class="tagName"></bdi><em></em><div class="friendSpeech" aria-hidden="true" hidden><bdi></bdi></div>';
  layer.prepend(tag);
  return tag;
}

export function projectTag(tag,player,spec,anchor,speech,labels){
  const name=player.nick||spec.name;
  if(tag.playerName!==name||tag.number!==spec.number||tag.host!==(player.id==='host')){
    tag.playerName=name;tag.number=spec.number;tag.host=player.id==='host';
    tag.classList.toggle('is-host',tag.host);
    tag.firstChild.textContent=name;
    tag.children[1].textContent='#'+spec.number;
    tag.width=0;
  }
  if(tag.speech!==speech){
    tag.speech=speech;
    const bubble=tag.lastChild;
    // Never treat a message as markup or let the UI translator change it.
    bubble.firstChild.textContent=speech?.message||'';
    bubble.hidden=!speech;
    tag.width=0;
  }
  tag.x=(anchor.x+1)*innerWidth*.5;
  tag.y=(1-anchor.y)*innerHeight*.5-5;
  labels.push(tag);
}

// Re-measure only on content or viewport changes. The chat log keeps the
// entire text, while the transient bubble has a three-line reading limit.
export function arrangeTags(labels){
  const w=innerWidth,h=innerHeight;
  if(!labels.length||labels[0].parentElement.hidden)return;
  for(const tag of labels){
    if(tag.width&&tag.w===w&&tag.h===h)continue;
    tag.w=w;tag.h=h;tag.hidden=false;
    tag.width=Math.max(tag.offsetWidth,tag.lastChild.offsetWidth);
    tag.height=tag.offsetHeight+(tag.speech?tag.lastChild.offsetHeight+7:0);
  }
  labels.sort((a,b)=>b.y-a.y);
  const top=h<500?10:64;
  for(let i=0;i<labels.length;i++){
    const tag=labels[i],edge=tag.width*.5+6;
    tag.x=Math.min(w-edge,Math.max(edge,tag.x));
    let y=tag.y;
    if(tag.speech)y=Math.max(top+tag.height,y);
    for(let j=0;j<i;j++){
      const other=labels[j];
      if(other.hidden||Math.abs(tag.x-other.x)>(tag.width+other.width)*.5+5)continue;
      if(y>other.y-other.height-7&&y-tag.height<other.y+7){
        const above=other.y-other.height-7;
        // Let a speaking friend take priority over a quiet nameplate.
        if(above<tag.height+top&&tag.speech&&!other.speech)other.hidden=true;
        else y=above;
      }
    }
    tag.y=y;
    if(tag.hidden!==(y<tag.height))tag.hidden=y<tag.height;
    if(!tag.hidden)tag.style.transform='translate3d('+Math.round(tag.x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%)';
  }
}
