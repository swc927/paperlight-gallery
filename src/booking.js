import {words as w} from './social-menu.js';

// Prices are in whole hundredths of ETH. The public display and the wallet
// comparison use the same table. Never convert a quoted decimal using floats.
const prices=[10,5,1,1,1,5];
const labels=[
  ['Centre','正中','正中'],['Front left','左前','左前'],['Left','左侧','左側'],
  ['Rear','后方','後方'],['Right','右侧','右側'],['Front right','右前','右前']
];
export const isSlot=i=>Number.isInteger(i)&&i>=0&&i<prices.length;
export const slotValue=i=>isSlot(i)?'0x'+(BigInt(prices[i])*10n**16n).toString(16):null;
export const slotName=i=>isSlot(i)?w(...labels[i]):'';
export const slotPrice=i=>isSlot(i)?(prices[i]===10?'0.1':'0.0'+prices[i])+' ETH':'';
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<1000000;
const timestamp=x=>Number.isSafeInteger(x)&&x>0&&x<253402300800;
export const dateLabel=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';

export function validQuote(q,slot,now){
  return isSlot(slot)&&q?.slot===slot&&q.value===slotValue(slot)&&
    timestamp(now)&&timestamp(q.nextStart)&&q.nextStart>=now&&
    count(q.ahead)&&count(q.queued)&&q.ahead>=q.queued&&
    (q.ahead===0)===(q.nextStart===now)&&q.days===Math.ceil((q.nextStart-now)/86400);
}
export function validFeed(feed){
  return timestamp(feed?.now)&&typeof feed?.enabled==='boolean'&&Array.isArray(feed.slots)&&feed.slots.length===prices.length&&
    prices.every((_,i)=>validQuote(feed.slots[i],i,feed.now));
}
export const unavailable=()=>w('The frame queue is unavailable. Try again later or check an existing payment.',
  '暂时无法读取展位队列。请稍后重试，或查询已付款的展位。','暫時無法讀取展位佇列。請稍後重試，或查詢已付款的展位。');

function wait(days){
  return !days?w('Open','空闲','空閒'):w('~'+days+(days===1?' day':' days'),'约 '+days+' 天','約 '+days+' 天');
}
const ahead=n=>w(n+' ahead','前方 '+n+' 位','前方 '+n+' 位');
export function queueLine(q){
  if(!q.ahead)return w('No wait. Your month starts after payment verification.',
    '无需排队。付款核验后开始展出一个月。','無需排隊。付款核驗後開始展出一個月。');
  return ahead(q.ahead)+' · '+wait(q.days)+'<br>'+
    w('Estimated start','预计开始','預計開始')+' '+dateLabel(q.nextStart);
}
export function slotSummary(feed,slot){
  return '<p class="bookingLine" data-no-translate>'+
    (validFeed(feed)&&isSlot(slot)?(feed.enabled?queueLine(feed.slots[slot]):selectionText(feed,slot)):unavailable())+'</p>';
}
export function bookingPicker(feed,selected){
  const button=i=>{
    const q=feed.slots[i];
    const label=slotName(i)+' · '+slotPrice(i)+' · '+ahead(q.ahead)+' · '+wait(q.days);
    return '<button type="button" data-frame="'+i+'" aria-pressed="'+(selected===i)+'" aria-label="'+label+'">'+
      '<span>'+slotName(i)+'</span><b>'+slotPrice(i)+'</b><span>'+wait(q.days)+'</span></button>';
  };
  return '<div id="booking" data-no-translate><p>'+w('One calendar month · Ethereum Mainnet + gas',
    '展期一个日历月 · 以太坊主网，另加网络手续费','展期一個日曆月 · 以太坊主網，另加網路手續費')+'</p>'+
    '<div class="bookingMap" role="group" aria-label="'+w('Frame locations','展位图','展位圖')+'">'+
    [1,0,5,2,3,4].map(button).join('')+'</div>'+
    '<div class="bookingDetail" aria-live="polite"></div>'+
    '<p class="bookingTerms">'+w('Guest art replaces gallery picks for one month. Your place is set when payment is verified.',
      '付款核验后按顺序替换馆藏。展出日期以核验结果为准。','付款核驗後依序替換館藏。展出日期以核驗結果為準。')+'</p>'+
    '<button id="gContinue" class="gGold" type="button" disabled></button></div>';
}
export function selectionText(feed,slot){
  if(!feed.enabled)return w('Reservations are paused. You can still check a previous transfer.',
    '预约暂停，仍可查询先前的付款。','預約暫停，仍可查詢先前的付款。');
  if(!isSlot(slot))return w('Choose a frame to see the queue and start date.','选择展位查看队列和展期。','選擇展位查看佇列和展期。');
  return '<b>'+slotName(slot)+' · '+slotPrice(slot)+'</b><br>'+queueLine(feed.slots[slot]);
}
export function quotePanel(q){
  return '<div class="bookingQuote" data-no-translate><b>'+slotName(q.slot)+'</b> · <strong>'+slotPrice(q.slot)+'</strong>'+
    w(' + gas · Ethereum Mainnet',' + 网络手续费 · 以太坊主网',' + 網路手續費 · 以太坊主網')+
    '<p>'+w('One calendar month · No renewal','展期一个日历月 · 不续期','展期一個日曆月 · 不續期')+'</p>'+
    '<p>'+queueLine(q)+'</p></div>';
}
export function receiptLine(result){
  if(!isSlot(result.slot))return '';
  const {ahead:n,days,status}=result;
  return '<p class="bookingLine" data-no-translate>'+slotName(result.slot)+
    (status==='scheduled'&&count(n)&&count(days)?'<br>'+ahead(n)+' · '+wait(days)+'<br>'+
      w('Use Check payment to see your updated wait.','用「查询付款」查看最新等待时间。','用「查詢付款」查看最新等待時間。'):'')+'</p>';
}
