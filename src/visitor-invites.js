import {words as w} from './social-menu.js';

const key='paperlight.visitors';
const options={
  lively:['Lively','热闹','熱鬧'],
  watch:['Watch only','只看互动','只看互動'],
  quiet:['Quiet','安静','安靜']
};
const details={
  lively:['Bears play together and invite you to join in.','小熊们会一起玩，也会邀请你加入。','小熊們會一起玩，也會邀請你加入。'],
  watch:['Bears play together without inviting you.','小熊们会一起玩，不会打扰你。','小熊們會一起玩，不會打擾你。'],
  quiet:['Bears browse the art and put their games on hold.','小熊们静静看画，暂停道具互动。','小熊們靜靜看畫，暫停道具互動。']
};
const offers={
  paint:['Try some face paint?','想试试脸部彩绘吗？','想試試臉部彩繪嗎？'],
  cards:['Pick a magic card?','抽张魔术牌吗？','抽張魔術牌嗎？'],
  burger:['Want a bite?','来口汉堡吗？','來口漢堡嗎？'],
  skate:['Watch a skate trick?','想看滑板特技吗？','想看滑板特技嗎？'],
  radio:['Play a piano track?','一起听钢琴曲吗？','一起聽鋼琴曲嗎？'],
  tea:['A cup of tea?','喝杯茶吗？','喝杯茶嗎？'],
  bag:['Guess what I found!','猜猜我找到了什么！','猜猜我找到了什麼！'],
  necklace:['See my necklace?','看看我的项链？','看看我的項鍊？'],
  headphones:['See my headphones?','看看我的耳机？','看看我的耳機？'],
  mic:['Watch my show?','来看我的表演吗？','來看我的表演嗎？'],
  ball:['Catch the ball?','一起传球吗？','一起傳球嗎？'],
  money:['Ready for confetti?','来场彩钞雨吗？','來場彩鈔雨嗎？'],
  gold:['A little good luck?','送你一点好运？','送你一點好運？'],
  toast:['Raise a toast?','一起干杯吗？','一起乾杯嗎？'],
  ice:['Some ice cream?','吃点冰淇淋吗？','吃點冰淇淋嗎？'],
  spin:['Watch a trick?','看看我的绝活？','看看我的絕活？']
};
export function visitorMode(){
  try{
    const saved=globalThis.window?.localStorage.getItem(key);
    if(Object.hasOwn(options,saved))return saved;
  }catch{}
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'quiet':'lively';
}

// The simulation owns the clock and the offer. Its presentation cannot start
// audio, steer the camera or grab focus while the visitor is walking.
export function visitorInvites({hud,bears,face,accept,decline,changed}){
  let mode=visitorMode(),current=null,progress=-1;
  const box=document.createElement('section');
  box.id='visitorInvite';box.hidden=true;box.dataset.noTranslate='';
  box.setAttribute('aria-labelledby','visitorOffer');
  box.innerHTML='<div class="invitePortrait"><img alt=""><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0Z"/></svg></div>'+
    '<div id="visitorOffer" role="status" aria-atomic="true"><strong></strong><span></span></div>'+
    '<button type="button" id="acceptVisitor" aria-describedby="visitorOffer"></button>'+
    '<button type="button" id="declineVisitor" aria-describedby="visitorOffer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'+
    '<div class="inviteClock" aria-hidden="true"><i></i></div>';
  hud.append(box);
  const image=box.querySelector('img'),name=box.querySelector('strong'),text=box.querySelector('span');
  const yes=box.querySelector('#acceptVisitor'),no=box.querySelector('#declineVisitor'),bar=box.querySelector('i');
  function label(){
    if(!current)return;
    const {i,kind}=current,bear=bears[i];
    const action=kind==='necklace'&&bear.traits?.Necklace==='HEADPHONE'?'headphones':kind;
    name.textContent=bear.name+' · #'+bear.number;
    text.textContent=w(...offers[action]);
    yes.textContent=kind==='radio'?w('Listen','一起听','一起聽'):w('Yes!','好呀！');
    no.title=w('No thanks','暂时不了','暫時不了');
    no.setAttribute('aria-label',no.title);
  }
  function tick(fraction){
    if(!current)return;
    const next=Math.round(Math.max(0,Math.min(1,fraction))*100);
    if(progress===next)return;
    progress=next;bar.style.transform='scaleX('+(next/100)+')';
  }
  function hide(){
    if(!current)return;
    current=null;box.hidden=true;image.removeAttribute('src');
  }
  function show({i,kind}){
    hide();
    if(mode!=='lively'||!bears[i]||!Object.hasOwn(offers,kind))return;
    current={i,kind};box.dataset.kind=kind;
    image.src=face(i);label();tick(1);box.hidden=false;
  }
  yes.onclick=()=>{if(current){hide();accept()}};
  no.onclick=()=>{if(current){hide();decline()}};

  function settings(){
    return '<div id="visitorSettings" data-no-translate><h3 id="visitorHeading"></h3>'+
      '<div role="group" aria-labelledby="visitorHeading" aria-describedby="visitorHelp">'+
      Object.keys(options).map(k=>'<button type="button" data-visitors="'+k+'"></button>').join('')+
      '</div><p id="visitorHelp" role="status"></p></div>';
  }
  function bindSettings(){
    const group=document.getElementById('visitorSettings');
    if(!group)return;
    group.querySelector('h3').textContent=w('Gallery visitors','画廊访客','畫廊訪客');
    group.querySelector('p').textContent=w(...details[mode]);
    for(const button of group.querySelectorAll('[data-visitors]')){
      const next=button.dataset.visitors;
      button.textContent=w(...options[next]);
      button.setAttribute('aria-pressed',String(mode===next));
      button.onclick=()=>{
        if(mode===next)return;
        mode=next;
        try{localStorage.setItem(key,mode)}catch{}
        hide();bindSettings();changed(mode);
      };
    }
  }
  window.addEventListener('languagechange',()=>{label();bindSettings()});
  return {show,tick,hide,settings,bindSettings,get mode(){return mode}};
}
