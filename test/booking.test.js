import assert from 'node:assert/strict';
import test from 'node:test';
import {validQuote,validFeed,slotPrice,slotValue,slotName,slotSummary,bookingPicker,receiptLine} from '../src/booking.js';
import {validateOrder} from '../src/guest-wallet.js';

const now=Date.UTC(2028,0,31,8,5)/1000;
const values=[10,5,1,1,1,5].map(c=>'0x'+(BigInt(c)*10n**16n).toString(16));
const slots=values.map((value,slot)=>({slot,value,ahead:0,queued:0,nextStart:now,days:0}));
const waiting={...slots[0],ahead:2,queued:1,days:44,nextStart:now+43*86400+21};
const feed={enabled:true,now,slots:[waiting,...slots.slice(1)]};

test('Bind the selected location independently of a matching price tier',()=>{
  const id='a'.repeat(32);
  const data='0x'+Buffer.from('PhantaBear #258 VVIP '+id).toString('hex');
  const payer='0x'+'ab'.repeat(20),recipient='0x'+'2'.repeat(40);
  const expected=['0.1 ETH','0.05 ETH','0.01 ETH','0.01 ETH','0.01 ETH','0.05 ETH'];
  for(const [slot,value] of values.entries()){
    assert.equal(slotPrice(slot),expected[slot]);
    assert.equal(slotValue(slot),value);
    const order={id,data,payer,recipient,number:'258',chainId:'0x1',slot,value};
    validateOrder({payer},order,'258',slot);
    for(const i of values.keys()){
      if(i!==slot)assert.throws(()=>validateOrder({payer},order,'258',i));
      if(values[i]!==value)assert.throws(()=>validateOrder({payer},{...order,value:values[i]},'258',slot));
    }
  }
});
test('Reject mixed releases and incomplete or inconsistent queue estimates',()=>{
  assert.ok(validFeed(feed));
  for(const patch of [{enabled:1},{slots:undefined},{slots:[]},{slots:slots.slice(0,5)},
    {slots:[...slots,slots[1]]},{slots:[slots[3],...slots.slice(1)]},{now:0}]){
    assert.equal(validFeed({...feed,...patch}),false);
  }
  for(const patch of [{days:43},{nextStart:now-1},{nextStart:now},{ahead:1.5},
    {ahead:0},{queued:3},{slot:'0'},{value:values[1]}]){
    assert.equal(validQuote({...waiting,...patch},0,now),false);
  }
});
test('Frame picker and scheduled wait use the current language and UTC dates',t=>{
  const previous=globalThis.document;
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous});
  for(const [lang,name,days,position] of [['en','Centre','~44 days','2 ahead'],
    ['zh-Hans','正中','约 44 天','前方 2 位'],['zh-Hant','正中','約 44 天','前方 2 位']]){
    globalThis.document={documentElement:{lang}};
    const summary=slotSummary(feed,0);
    assert.equal(slotName(0),name);
    assert.equal((bookingPicker(feed,0).match(/aria-pressed="true"/g)||[]).length,1);
    assert.ok(summary.includes(days)&&summary.includes(position));
    assert.match(summary,/2028-03-14 08:05 UTC/);
    const receipt=receiptLine({...waiting,status:'scheduled'});
    assert.ok(receipt.includes(days)&&receipt.includes(position));
    assert.ok(!slotSummary({},0).includes('UTC'));
  }
});
