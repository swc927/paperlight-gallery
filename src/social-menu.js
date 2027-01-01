import {handheld,needsPartner,tools} from './social-actions.js';

// The controls and tooltips describe the action. Wardrobe metadata and
// the names of individual characters stay identical across all editions.
export function words(en,cn,tw=cn){
  const lang=document.documentElement.lang;
  return lang==='zh-Hant'?tw:lang==='zh-Hans'?cn:en;
}
const labels={
  paint:['Paint a friend','给朋友上色','幫朋友上色'],cards:['Card magic','纸牌魔术','撲克牌魔術'],
  burger:['Share a burger','喂汉堡','餵漢堡'],skate:['Go skating','玩滑板'],
  radio:['Share a song','分享音乐','分享音樂'],tea:['Pour tea','为朋友倒茶','為朋友倒茶'],
  bag:['Search my bag','翻翻包包'],necklace:['Show my necklace','秀出项链','秀出項鍊'],
  mic:['Take the mic','麦克风表演','麥克風表演'],ball:['Pass the ball','传球','傳球'],
  money:['Confetti shower','撒彩钞','撒彩鈔'],gold:['Send good luck','送好运','送好運'],
  toast:['Cheers','一起干杯','一起乾杯'],ice:['Share ice cream','分享冰淇淋'],
  spin:['Show a trick','花式表演'],headphones:['Show headphones','秀出耳机','秀出耳機']
};
const help={
  paint:['Pick a colour. The splashes wash away in seconds.','选个颜色，颜料几秒后就会消失。','選個顏色，顏料幾秒後就會消失。'],
  tea:['Choose a seated bear or invite a friend to take a seat.','选一只坐着的熊，或邀请朋友入座。','選一隻坐著的熊，或邀請朋友入座。'],
  skate:['Steer with the stick, a tap or the arrow keys.','用摇杆、点地面或方向键滑行。','用搖桿、點地面或方向鍵滑行。'],
  radio:['Friends can tap Listen to join in. Only gallery piano tracks are shared.','朋友点「一起听」即可收听。只分享画廊内的钢琴曲。','朋友點「一起聽」即可收聽。只分享畫廊內的鋼琴曲。']
};
const treasures=[['Gold star','金星'],['Pink heart','粉红爱心','粉紅愛心'],['Sapphire','蓝宝石','藍寶石'],['Lucky coin','幸运币','幸運幣']];
export const treasureName=i=>words(...treasures[i]);
const inks=[['Coral','珊瑚红','珊瑚紅'],['Turquoise','湖水绿','湖水綠'],['Violet','紫罗兰','紫羅蘭'],['Sunshine','阳光黄','陽光黃']];
export const propLabel=(kind,bear)=>words(...labels[kind==='necklace'&&bear?.traits?.Necklace==='HEADPHONE'?'headphones':kind]);
export const stopSkate=()=>words('Step off','收起滑板');
export const listen=()=>words('Listen together','一起听','一起聽');
const photos=(i,face)=>'<img alt="" src="'+face(i)+'">';
const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
const tote=icon('M4 7h16l1 14H3zM8 10V6a4 4 0 0 1 8 0v4M9 14l3 3 3-3');
const gem=icon('M3 5l4 2 5-2 5 2 4-2-9 16zM3 5l4 7h10l4-7M7 12l5-7 5 7-5 9z');
const gestures=[
  ['M12 21 3.5 12.5C-2 6.5 6 0 12 6.5 18 0 26 6.5 20.5 12.5Z','Bravo','真棒'],
  ['M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6','Look closer','凑近看','湊近看'],
  ['M12 2 15 8.5 22 9 16.5 14 18.2 21 12 17.4 5.8 21 7.5 14 2 9 9 8.5Z','Trace a star','画星星','畫星星'],
  ['M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0','Show a detail','指给你看','指給你看']
];
function artGestures(){
  return '<div class="artGestures" role="group" aria-labelledby="artHeading"><span id="artHeading">'+
    words('Art gestures','赏画动作','賞畫動作')+'</span>'+gestures.map(([path,...label],i)=>
      '<button type="button" data-art-gesture="'+i+'">'+icon(path)+words(...label)+'</button>').join('')+'</div>';
}
export function propMenu({close,bear,bears,targets,face,playing,tracks,canSit,seated,claimed,wet,art,wardrobe:allowWardrobe=true}){
  const w=words,k=handheld(bear),skating=playing==='skate';
  const choices=k==='paint'?inks.map(x=>w(...x)):k==='radio'?tracks:null;
  const seat=w('Seated','已入座');
  const label=skating?stopSkate():propLabel(k,bear);
  const options=targets.map(({i,friend,sitting})=>{
    const b=bears[i];
    return '<option value="'+i+'">'+b.name+' #'+b.number+' · '+(friend?w('Friend','好友'):w('Visitor','访客','訪客'))+(sitting?' · '+seat:'')+'</option>';
  }).join('');
  const pick=options?'<label class="propTarget">'+w('Play with','互动对象','互動對象')+'<select id="propTarget">'+options+'</select></label>':'';
  const opts=choices?'<div id="propChoices" role="group">'+choices.map((name,i)=>
    '<button data-variant="'+i+'" aria-pressed="'+(i===0)+'">'+(k==='paint'?'<i class="pigment p'+i+'"></i>':'♪ ')+name+'</button>').join('')+'</div>':'';
  const wardrobe=Object.keys(tools).map(key=>{
    const b=bears.find(b=>b.traits?.Accessories===key&&!claimed(b.i))||bears.find(b=>b.traits?.Accessories===key);
    if(!b)return '';
    return '<button data-equip="'+b.i+'" data-kit="'+key+'" '+(claimed(b.i)?'disabled':'')+'>'+photos(b.i,face)+
      '<span>'+propLabel(handheld(b),b)+'<small>#'+b.number+(claimed(b.i)?' · '+w('In use','使用中'):'')+'</small></span></button>';
  }).join('');
  const noTarget=!options&&needsPartner(k);
  const advice=noTarget?w('Walk closer to another bear on this floor.','请靠近同一层的其他小熊。','請靠近同一層的其他小熊。'):
    help[k]?w(...help[k]):w('Choose a friend or a gallery visitor for your trick.','选一位好友或访客一起玩。','選一位好友或訪客一起玩。');
  return '<section data-no-translate class="panel skyPanel propPanel">'+close+
    '<div class="propHero">'+photos(bear.i,face)+'<div><small>'+bear.name+' · #'+bear.number+'</small><h2>'+w('My props','我的道具')+'</h2></div></div>'+
    (wet?'<p>'+w('Climb out to use dry props.','先上岸再使用道具。')+'</p><button class="lit" data-sky="dry">'+w('Climb out','上岸')+'</button>':
    (art?artGestures():'')+'<p>'+advice+'</p>'+(k==='skate'?'':pick)+opts+
    '<button class="useProp" data-use="'+k+'" '+(noTarget?'disabled':'')+'>'+label+' <b>→</b></button>'+
    '<div class="skyGrid"><button data-use="bag">'+tote+propLabel('bag')+'</button><button data-use="necklace">'+gem+propLabel('necklace',bear)+'</button></div>'+
    (canSit?'<button class="takeSeat" data-sky="rest">'+(seated?w('Stand up','起身'):w('Take a seat','坐下来','坐下來'))+'</button>':''))+
    (allowWardrobe?'<details><summary>'+w('Switch bears by prop','按道具换熊','按道具換熊')+'</summary><div class="propWardrobe">'+wardrobe+'</div></details>':'')+'</section>';
}
