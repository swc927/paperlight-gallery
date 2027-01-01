import { keccak_256 } from '@noble/hashes/sha3';
import { bytesToHex } from '@noble/hashes/utils';
import {isSlot,slotValue} from './booking.js';
import { openSeaItem } from './opensea.js';

const MAINNET = '0x1';
export const phantaContract='0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
export const walletPageSize=12;
const prompted = new Set();

function isAddress(value) {
  return typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value) && !/^0x0+$/.test(value);
}

// Require the server's exact EIP-55 checksum, including on single-case addresses.
function checksummed(address) {
  if (!isAddress(address)) return false;
  const body = address.slice(2).toLowerCase();
  const hash = bytesToHex(keccak_256(body));
  return body.split('').every((char,i) =>
    address[i+2] === (parseInt(hash[i],16) >= 8 ? char.toUpperCase() : char));
}

// This pin is independent of the live quote. Rotating the designated
// recipient requires an explicit release of both client and payment service.
const payoutPin='5bd43d82c9c77b149b06c49d1f2bc405f9b380b8ebee1f689aa35823e0f206ad';
export async function verifyRecipient(address) {
  if (checksummed(address) && globalThis.crypto?.subtle) {
    const bytes=new TextEncoder().encode('phantabear.com/vvip/mainnet/recipient-v1:'+address.toLowerCase());
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    if (bytesToHex(new Uint8Array(digest))===payoutPin) return;
  }
  throw Error('The gallery payment address could not be verified. No payment requested.');
}

function account(accounts) {
  if (!Array.isArray(accounts) || !isAddress(accounts[0])) {
    throw new Error('Select an account in MetaMask and reconnect.');
  }
  return accounts[0].toLowerCase();
}

async function discover() {
  const host = globalThis.window;
  const otherWallets = new Set();
  if (host?.addEventListener) {
    // Ask only after the visitor clicks Connect. Give injected wallets time
    // to answer before checking the older shared window.ethereum interface.
    const provider = await new Promise(resolve => {
      const finish = result => {
        clearTimeout(timer);
        host.removeEventListener('eip6963:announceProvider',announce);
        resolve(result);
      };
      const announce = ({detail}) => {
        if (detail?.info?.rdns === 'io.metamask' && typeof detail.provider?.request === 'function') {
          finish(detail.provider);
        } else if (detail?.info?.rdns) {
          // Some wallets also expose the legacy isMetaMask compatibility flag.
          otherWallets.add(detail.provider);
        }
      };
      const timer = setTimeout(() => finish(null),200);
      host.addEventListener('eip6963:announceProvider',announce);
      host.dispatchEvent(new Event('eip6963:requestProvider'));
    });
    if (provider) return provider;
  }
  const injected = host?.ethereum;
  const providers = Array.isArray(injected?.providers) ? injected.providers : [injected];
  const legacy = providers.find(p => !otherWallets.has(p) && p?.isMetaMask === true && !p.isBraveWallet &&
    !p.isCoinbaseWallet && typeof p.request === 'function');
  if (legacy) return legacy;
  throw new Error('Install the MetaMask extension or open this page in the MetaMask mobile browser.');
}

function uncertain() {
  return Object.assign(new Error('Check MetaMask Activity for the transaction hash. Do not pay again.'), {
    paymentUncertain: true
  });
}

async function request(provider,method,params) {
  try {
    return await provider.request(params ? {method,params} : {method});
  } catch (error) {
    // Never display an injected wallet's arbitrary error text or links.
    if (error?.code === 4001) throw new Error('Request cancelled in MetaMask.');
    if (method === 'eth_sendTransaction') throw uncertain();
    if (error?.code === -32002) throw new Error('Open MetaMask to finish the pending request.');
    if (method === 'wallet_switchEthereumChain') {
      throw new Error('Select Ethereum Mainnet in MetaMask and reconnect.');
    }
    throw new Error('Could not reach MetaMask. Unlock your wallet and reconnect.');
  }
}

async function recheck(provider,payer) {
  if (account(await request(provider,'eth_accounts')) !== payer) {
    throw new Error('Your MetaMask account changed. Reconnect with the account that owns this PhantaBear.');
  }
  if (await request(provider,'eth_chainId') !== MAINNET) {
    throw new Error('Select Ethereum Mainnet in MetaMask and reconnect.');
  }
}

export async function connectWallet() {
  const provider = await discover();
  const payer = account(await request(provider,'eth_requestAccounts'));
  if (await request(provider,'eth_chainId') !== MAINNET) {
    await request(provider,'wallet_switchEthereumChain',[{chainId: MAINNET}]);
  }
  await recheck(provider,payer);
  return {provider,payer};
}

// Read only this collection. The server independently verifies the owner
// before preparing an order, at preflight and again at the transaction block.
const word=n=>Number(n).toString(16).padStart(64,'0');
const read=(wallet,data,tag)=>request(wallet.provider,'eth_call',[{to:phantaContract,data},tag]);
function inventoryNumber(value){
  if(typeof value!=='string'||!/^0x0{60}[a-fA-F0-9]{4}$/.test(value)||Number(value)>10000)
    throw Error('The wallet returned an invalid PhantaBear list. Enter the number instead.');
  return Number(value);
}
export async function ownedBears(wallet,start=0){
  if(!Number.isSafeInteger(start)||start<0||start>=10000||start%walletPageSize)
    throw Error('Choose a valid page.');
  const {provider,payer}=wallet;
  await recheck(provider,payer);
  const height=await request(provider,'eth_blockNumber');
  if(typeof height!=='string'||!/^0x[1-9a-f][a-f0-9]{0,13}$/i.test(height))
    throw Error('The Ethereum block could not be checked. Enter the number instead.');
  const owner=payer.slice(2).padStart(64,'0');
  const total=inventoryNumber(await read(wallet,'0x70a08231'+owner,height));
  const ids=[];
  // Pin the page to one block. Never scan an entire wallet in the background.
  for(let offset=start;offset<Math.min(start+walletPageSize,total);offset+=3){
    const batch=[];
    for(let i=offset;i<Math.min(offset+3,total);i++)
      batch.push(read(wallet,'0x2f745c59'+owner+word(i),height));
    for(const raw of await Promise.all(batch)){
      const id=String(inventoryNumber(raw));
      if(ids.includes(id))throw Error('The wallet returned duplicate numbers. Refresh your list.');
      ids.push(id);
    }
  }
  await recheck(provider,payer);
  return {total,ids};
}

export async function verifyOwner(wallet,number){
  if(!openSeaItem('PhantaBear',number))throw Error('Enter a valid PhantaBear number.');
  await recheck(wallet.provider,wallet.payer);
  const owner=await read(wallet,'0x6352211e'+word(number),'latest');
  await recheck(wallet.provider,wallet.payer);
  if(typeof owner!=='string'||!/^0x0{24}[0-9a-fA-F]{40}$/.test(owner)||
      owner.slice(-40).toLowerCase()!==wallet.payer.slice(2))
    throw Error('This account does not own PhantaBear #'+number+'. Choose another bear or reconnect with its owner.');
}

export function validateOrder(wallet,order,number,slot=order?.slot) {
  if (!openSeaItem('PhantaBear',number) || order?.number !== number ||
      typeof order.id !== 'string' || !/^[0-9a-f]{32}$/.test(order.id) ||
      !isAddress(order.payer) || order.payer !== order.payer.toLowerCase() || order.payer !== wallet?.payer ||
      !checksummed(order.recipient) || order.recipient.toLowerCase() === order.payer ||
      !isSlot(slot) || order.slot!==slot || order.value!==slotValue(slot) || order.chainId !== MAINNET ||
      order.data !== '0x'+bytesToHex(new TextEncoder().encode('PhantaBear #'+number+' VVIP '+order.id))) {
    throw new Error('The payment details do not match this listing. Start again before paying.');
  }
}

export async function sendPayment(wallet,order,slot=order?.slot,beforePrompt) {
  // Capture only validated primitives before any asynchronous wallet prompts.
  const snapshot = {...order};
  validateOrder(wallet,snapshot,snapshot.number,slot);
  const {id,payer,recipient,value,data,chainId} = snapshot;
  const provider = wallet.provider;
  if (typeof provider?.request !== 'function') throw new Error('Reconnect MetaMask before paying.');
  if (prompted.has(id)) throw uncertain();
  prompted.add(id);
  try {
    await recheck(provider,payer);
    // Persist the pending intent only after account and chain checks. Nothing
    // may await between the final local guard and the wallet request.
    beforePrompt?.();
    const hash = await request(provider,'eth_sendTransaction',[{from:payer,to:recipient,value,data,chainId}]);
    if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash) || /^0x0+$/.test(hash)) {
      throw uncertain();
    }
    return hash.toLowerCase();
  } catch (error) {
    // Only an explicit cancellation or a failed preflight permits another
    // manual attempt. A lost response may already have broadcast the payment.
    if (!error.paymentUncertain) prompted.delete(id);
    throw error;
  }
}
