import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {ownerPhoto,watchOwner} from '../src/guest-photo.js';
import {pngDigest} from '../src/guest-original.js';

const payer='0x'+'ad'.repeat(20);
const png=new Uint8Array(40);
png.set([137,80,78,71,13,10,26,10]);
const head=new DataView(png.buffer);
head.setUint32(16,500);
head.setUint32(20,500);
const info={number:'975',size:500,sha256:await pngDigest(png)};
const headers={'Content-Type':'image/png','X-Print-Size':'500'};
function fixture(t,response){
  const stop=new AbortController();
  const state={owner:payer,account:payer,chain:'0x1'};
  const wallet={payer,provider:{async request({method}){
    if(method==='eth_accounts')return [state.account];
    if(method==='eth_chainId')return state.chain;
    if(method==='eth_call')return '0x'+state.owner.slice(2).padStart(64,'0');
    throw Error('Unexpected wallet operation');
  }}};
  const read=t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,'/prints.php');
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'omit');
    assert.equal(options.method,'POST');
    assert.deepEqual([...options.body],[['number',info.number],['account',payer]]);
    return response(state,stop);
  });
  return {state,read,load:()=>ownerPhoto(wallet,info,stop.signal)};
}

test('A different owner cannot start an original download',async t=>{
  const {state,read,load}=fixture(t,()=>new Response(png,{headers}));
  state.owner='0x'+'bc'.repeat(20);
  await assert.rejects(load(),/does not own/);
  assert.equal(read.mock.callCount(),0);
});
test('Another file with identical pixel dimensions fails the fingerprint check',async t=>{
  const wrong=png.slice();
  wrong[30]=1;
  const {load}=fixture(t,()=>new Response(wrong,{headers}));
  await assert.rejects(load(),/no longer matches/);
});
test('Photo lookup distinguishes settling, HTTP failure, wrong MIME, size and image bounds',async t=>{
  const cases=[
    new Response(null,{status:409}),new Response(null,{status:503}),
    new Response(png,{headers:{...headers,'Content-Type':'text/html'}}),
    new Response(png,{headers:{...headers,'X-Print-Size':'1000'}}),
    new Response(png,{headers:{...headers,'Content-Length':'8388609'}})
  ];
  const {load}=fixture(t,()=>cases.shift());
  await assert.rejects(load(),/settling/);
  while(cases.length)await assert.rejects(load(),/Could not get/);
});
for(const [key,value,reason] of [
  ['account','0x'+'bc'.repeat(20),/account changed/],
  ['owner','0x'+'bc'.repeat(20),/does not own/],
  ['chain','0x5',/Ethereum Mainnet/]
]){
  test('Changing '+key+' during retrieval discards the result',async t=>{
    const {load}=fixture(t,state=>{
      state[key]=value;
      return new Response(png,{headers});
    });
    await assert.rejects(load(),reason);
  });
}
test('Closing during a slow request discards even a late successful response',async t=>{
  const {load}=fixture(t,(_,stop)=>{
    stop.abort();
    return new Response(png,{headers});
  });
  await assert.rejects(load(),/timed out/);
});
test('The photo panel releases all wallet listeners on navigation',()=>{
  const provider=new EventEmitter();
  let changes=0;
  const remove=watchOwner(provider,()=>changes++);
  for(const key of ['chainChanged','accountsChanged','disconnect'])provider.emit(key);
  assert.equal(changes,3);
  remove();
  assert.deepEqual(provider.eventNames(),[]);
});
