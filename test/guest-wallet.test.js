import test from 'node:test';
import assert from 'node:assert/strict';
import {connectWallet, ownedBears, sendPayment, validateOrder, verifyOwner, verifyRecipient} from '../src/guest-wallet.js';

const payer = '0x'+'ab'.repeat(20);
const other = '0x'+'cd'.repeat(20);
const recipient = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'; // EIP-55 test vector
const hash = '0x'+'EF'.repeat(32);
let serial = 0;
function listing(number='258') {
  const id = (++serial).toString(16).padStart(32,'a');
  const data = '0x'+Buffer.from('PhantaBear #'+number+' VVIP '+id).toString('hex');
  return {id,number,payer,recipient,slot:2,value:'0x'+(10n**16n).toString(16),chainId:'0x1',data};
}

function mockProvider(overrides={}) {
  const calls = [];
  const replies = {
    eth_requestAccounts: ['0x'+'AB'.repeat(20)],
    eth_accounts: [payer],
    eth_chainId: '0x1',
    eth_sendTransaction: hash,
    ...overrides
  };
  return {
    calls,
    async request(args) {
      calls.push(args);
      const answer = replies[args.method];
      if (answer === undefined) throw new Error('Unexpected method '+args.method);
      return typeof answer === 'function' ? answer(args.params) : answer;
    }
  };
}

function host(t,providers=[],legacy) {
  const previous = globalThis.window;
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  const browser = new EventTarget();
  browser.ethereum = legacy;
  browser.addEventListener('eip6963:requestProvider',() => {
    for (const [rdns,provider] of providers) {
      browser.dispatchEvent(Object.assign(new Event('eip6963:announceProvider'),{
        detail: {info:{rdns},provider}
      }));
    }
  });
  globalThis.window = browser;
}

test('discovery prefers io.metamask and requests a switch only on connect',async t => {
  let chain = '0x89';
  const provider = mockProvider({
    eth_chainId: () => chain,
    wallet_switchEthereumChain: () => {chain = '0x1'; return null;}
  });
  const decoy = Object.assign(mockProvider(),{isMetaMask:true});
  host(t,[['io.metamask.unrelated',decoy],['io.metamask',provider]],decoy);
  assert.deepEqual(await connectWallet(),{provider,payer});
  assert.deepEqual(decoy.calls,[]);
  assert.deepEqual(provider.calls,[
    {method:'eth_requestAccounts'}, {method:'eth_chainId'},
    {method:'wallet_switchEthereumChain',params:[{chainId:'0x1'}]},
    {method:'eth_accounts'}, {method:'eth_chainId'}
  ]);
});

test('legacy injection selects MetaMask among multiple wallets',async t => {
  const provider = Object.assign(mockProvider(),{isMetaMask:true});
  const otherWallet = mockProvider();
  host(t,[],{providers:[otherWallet,provider]});
  assert.deepEqual(await connectWallet(),{provider,payer});
  assert.deepEqual(otherWallet.calls,[]);
  assert.deepEqual(provider.calls.map(c => c.method),
    ['eth_requestAccounts','eth_chainId','eth_accounts','eth_chainId']);
});

test('no account request goes to an unrelated wallet',async t => {
  const otherWallet = Object.assign(mockProvider(),{isMetaMask:true});
  host(t,[['io.other',otherWallet]],otherWallet);
  await assert.rejects(connectWallet(),/Install the MetaMask/);
  assert.deepEqual(otherWallet.calls,[]);
});

test('rechecks the wallet after connection and never exposes wallet-supplied messages',async t => {
  const fail = code => () => {throw {code,message:'untrusted text'};};
  const overrides = [
    [{eth_chainId:'0x89',wallet_switchEthereumChain:null},/Ethereum Mainnet/],
    [{eth_chainId:'0x89',wallet_switchEthereumChain:fail(4902)},/Ethereum Mainnet/],
    [{eth_requestAccounts:fail(4001)},/cancelled/],
    [{eth_requestAccounts:fail(-32002)},/pending/],
    [{eth_requestAccounts:[]},/Select an account/],
    [{eth_accounts:[other,payer]},/account changed/]
  ];
  const announcement = ['io.metamask',null];
  host(t,[announcement]);
  for (const [replies,pattern] of overrides) {
    const provider = mockProvider(replies);
    announcement[1] = provider;
    await assert.rejects(connectWallet(),e => pattern.test(e.message) && !e.message.includes('untrusted'));
    assert.ok(!provider.calls.some(c => c.method === 'eth_sendTransaction'));
  }
});

test('order checks bind the displayed number, id, memo, payer, checksum, fee and network before any RPC',async () => {
  const wallet = {payer,provider:mockProvider()};
  const order = listing();
  validateOrder(wallet,order,'258');
  assert.throws(() => validateOrder(wallet,order,'259'));
  assert.throws(() => validateOrder(wallet,order,258));
  assert.throws(() => validateOrder(wallet,null,'258'));
  assert.throws(() => validateOrder({payer:recipient.toLowerCase()},{...order,payer:recipient.toLowerCase()},'258'));
  for (const patch of [
    {id:order.id.toUpperCase()}, {id:'ff'}, {id:listing().id}, {id:[order.id]},
    {number:258}, {number:'259'}, listing('0258'), listing('10001'),
    {payer:other}, {payer:'0x'+'AB'.repeat(20)}, {payer:undefined},
    {recipient:recipient.toLowerCase()}, {recipient:recipient.slice(1)}, {recipient:'0x'+'0'.repeat(40)},
    {slot:'2'}, {slot:0}, {slot:undefined}, {slot:6}, {slot:-1}, {value:10**16}, {value:'0x02386f26fc10000'}, {chainId:1}, {chainId:'0x89'},
    {data:order.data+'00'}, {data:order.data.toUpperCase()}, {data:listing().data}
  ]) {
    await assert.rejects(sendPayment(wallet,{...order,...patch}),/payment details/);
  }
  assert.deepEqual(wallet.provider.calls,[]);
});

test('changing network or first account after review prevents payment without switching',async () => {
  for (const replies of [{eth_accounts:[other,payer]},{eth_chainId:'0x89'}]) {
    const provider = mockProvider(replies);
    await assert.rejects(sendPayment({provider,payer},listing()),/account changed|Ethereum Mainnet/);
    assert.ok(provider.calls.every(c => ['eth_accounts','eth_chainId'].includes(c.method)));
  }
});

test('payment sends only the approved fields once and normalizes the hash',async () => {
  const provider = mockProvider();
  const wallet = {provider,payer};
  const order = {...listing(),gas:'0x1',to:other};
  const first = sendPayment(wallet,order);
  await assert.rejects(sendPayment(wallet,order),/Activity/);
  assert.equal(await first,hash.toLowerCase());
  await assert.rejects(sendPayment(wallet,order),/Activity/);
  assert.deepEqual(provider.calls,[
    {method:'eth_accounts'}, {method:'eth_chainId'},
    {method:'eth_sendTransaction',params:[{from:payer,to:recipient,value:order.value,chainId:'0x1',data:order.data}]}
  ]);
});

test('cancelled payment never retries automatically',async () => {
  const provider = mockProvider({eth_sendTransaction:() => {throw {code:4001};}});
  await assert.rejects(sendPayment({provider,payer},listing()),/cancelled/);
  assert.equal(provider.calls.filter(c => c.method === 'eth_sendTransaction').length,1);
});

test('uncertain or malformed transaction responses cannot trigger repeat prompts',async () => {
  for (const reply of [null, [hash], '0x1234', '0x'+'0'.repeat(64), () => {throw new Error('connection closed');}]) {
    const provider = mockProvider({eth_sendTransaction:reply});
    const order = listing();
    for (let i=0;i<2;i++) {
      await assert.rejects(sendPayment({provider,payer},order),e => e.paymentUncertain && /Activity/.test(e.message));
    }
    assert.equal(provider.calls.filter(c => c.method === 'eth_sendTransaction').length,1);
  }
});

const contract='0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
const abi=value=>'0x'+value.toString(16).padStart(64,'0');
test('wallet discovery limits reads to 12 NFTs from one mainnet block per page',async()=>{
  const owner=payer.slice(2).padStart(64,'0'),height='0xf0';
  const provider=mockProvider({eth_blockNumber:height,eth_call:([tx,tag])=>{
    assert.equal(tag,height);
    assert.equal(tx.to,contract);
    if(tx.data==='0x70a08231'+owner)return abi(14);
    assert.equal(tx.data.slice(0,-64),'0x2f745c59'+owner);
    return abi(Number('0x'+tx.data.slice(-64))+100);
  }});
  const wallet={provider,payer};
  assert.deepEqual(await ownedBears(wallet),{total:14,ids:Array.from({length:12},(_,i)=>String(i+100))});
  assert.equal(provider.calls.filter(c=>c.method==='eth_call').length,13);
  assert.deepEqual(await ownedBears(wallet,12),{total:14,ids:['112','113']});
  assert.equal(provider.calls.filter(c=>c.method==='eth_call').length,16);
  await assert.rejects(ownedBears(wallet,-1),/valid page/);
  assert.ok(provider.calls.every(c=>['eth_blockNumber','eth_accounts','eth_chainId','eth_call'].includes(c.method)));
});
test('malformed, implausible and duplicate holdings cannot be selected',async()=>{
  for(const [reply,expected] of [
    [{eth_blockNumber:'latest'},/block/],
    [{eth_call:abi(10001)},/invalid/],
    [{eth_call:'0x01'},/invalid/],
    [{eth_call:[abi(12)]},/invalid/],
    [{eth_call:abi(2)},/duplicate/]
  ]){
    const provider=mockProvider({eth_blockNumber:'0xf0',...reply});
    await assert.rejects(ownedBears({provider,payer}),expected);
  }
  assert.deepEqual(await ownedBears({provider:mockProvider({eth_blockNumber:'0x1',eth_call:abi(0)}),payer}),
    {total:0,ids:[]});
});
test('only a direct current owner can prepare a listing through the connected wallet',async()=>{
  const provider=mockProvider({eth_call:'0x'+'0'.repeat(24)+payer.slice(2)});
  await verifyOwner({provider,payer},'258');
  assert.deepEqual(provider.calls.find(c=>c.method==='eth_call').params,[
    {to:contract,data:'0x6352211e'+abi(258).slice(2)},'latest']);
  await assert.rejects(verifyOwner({provider,payer},'0258'),/valid PhantaBear/);
  for(const bad of [payer,abi(0),abi(3),'0x'+'f'.repeat(24)+payer.slice(2)])
    await assert.rejects(verifyOwner({provider:mockProvider({eth_call:bad}),payer},'258'),/does not own/);
  let reads=0;
  await assert.rejects(verifyOwner({provider:mockProvider({
    eth_accounts:()=>[++reads===1?payer:other],eth_call:'0x'+'0'.repeat(24)+payer.slice(2)
  }),payer},'258'),/account changed/);
});

test('a correctly checksummed address still needs the gallery recipient pin',async()=>{
  for(const address of [recipient,other,null,'0x'+'2'.repeat(40)])
    await assert.rejects(verifyRecipient(address),/address could not be verified/);
});

test('the final local check runs after network and account validation and before the only prompt',async()=>{
  const provider=mockProvider(), order=listing(), wallet={provider,payer};
  let checked=0;
  await assert.rejects(sendPayment(wallet,order,2,()=>{
    checked++;
    assert.deepEqual(provider.calls.map(c=>c.method),['eth_accounts','eth_chainId']);
    throw Error('expired window');
  }),/expired window/);
  assert.equal(provider.calls.length,2);
  assert.equal(await sendPayment(wallet,order,2,()=>{checked++}),hash.toLowerCase());
  assert.equal(checked,2);
  assert.equal(provider.calls.filter(c=>c.method==='eth_sendTransaction').length,1);
});
