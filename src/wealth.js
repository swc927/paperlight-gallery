import {words as w} from './social-menu.js';

// This is a rule for the current character. A gold backdrop or print on
// a tote does not count. Entry never inspects a wallet or an NFT balance.
const badges=[
  ['Accessories','GOLD INGOT','Gold ingot','金元宝','金元寶'],
  ['Accessories','CASH','Cash','现金','現金'],
  ['Accessories','MONEY GUN','Money gun','撒钱枪','撒錢槍'],
  ['Necklace','MONEY NECKLACE','Money necklace','金钱项链','金錢項鍊'],
  ['Necklace','GOLD NECKLACE','Gold necklace','金项链','金項鍊'],
  ['Head','GOLD CHAIN CAP','Gold chain cap','金链帽','金鍊帽']
];
export function wealthTrait(bear){
  return badges.find(([slot,value])=>bear?.traits?.[slot]===value)?.[1]||'';
}

// Keep the admission check local, including on a shared exhibition link.
// Reserve the room's actual player choice before opening the 3D salon.
export function wealthGate({openPanel,close,bears,face,taken=()=>false,choose}){
  const crown='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l5 5 4-8 4 8 5-5-2 10H5zM6 20h12"/></svg>';
  openPanel('club','<section id="wealthGate" class="panel skyPanel" data-no-translate aria-labelledby="wealthTitle">'+
    close+'<small>'+crown+w('VVIP · Collectors’ Salon','VVIP · 收藏家会所','VVIP · 收藏家會所')+'</small>'+
    '<h2 id="wealthTitle">'+w('Choose a bear to enter','选一只熊入场','選一隻熊入場')+'</h2>'+
    '<p>'+w('Bring a gold ingot, cash, a money gun, a money or gold necklace, or a gold chain cap. Tap a bear to switch and enter for free.',
      '携带金元宝、现金、撒钱枪、金钱项链、金项链或金链帽即可入场。点选下方的小熊，免费换装入场。',
      '攜帶金元寶、現金、撒錢槍、金錢項鍊、金項鍊或金鍊帽即可入場。點選下方的小熊，免費換裝入場。')+
    '</p><div id="wealthChoices"></div><p role="status" hidden></p></section>');
  const root=document.getElementById('wealthGate'),grid=root.querySelector('#wealthChoices');
  root.querySelector('.x').setAttribute('aria-label',w('Close','关闭','關閉'));
  const empty=root.querySelector('[role=status]');
  empty.textContent=w('No eligible bear is free right now. Please try again later.',
    '暂时没有可选的小熊，请稍后再试。','暫時沒有可選的小熊，請稍後再試。');
  // Show one of each qualifying trait first. Refresh only the availability
  // flags on roster updates so scrolling through the portraits stays smooth.
  const groups=badges.map(([,value,...label])=>bears.flatMap((bear,i)=>
    wealthTrait(bear)===value?[{i,bear,label:w(...label)}]:[]));
  const entries=[];
  for(let n=0;groups.some(group=>group[n]);n++){
    for(const group of groups){
      if(!group[n])continue;
      const {bear,i,label}=group[n];
      const button=document.createElement('button');
      button.type='button';button.dataset.wealth=i;
      button.innerHTML='<img alt="" loading="lazy" decoding="async"><b></b><span></span>';
      button.querySelector('img').src=face(i);
      button.querySelector('b').textContent=bear.name+' · #'+bear.number;
      button.querySelector('span').textContent=label;
      button.onclick=()=>{
        if(!root.isConnected)return;
        if(taken(i))return refresh();
        choose(i);
      };
      grid.append(button);
      entries.push({i,button});
    }
  }
  function refresh(){
    if(!root.isConnected)return;
    let count=0;
    for(const {i,button} of entries){
      const busy=!!taken(i);
      if(button.hidden!==busy)button.hidden=busy;
      if(!busy)count++;
    }
    if(empty.hidden!==!!count)empty.hidden=!!count;
  }
  refresh();
  return {refresh};
}
