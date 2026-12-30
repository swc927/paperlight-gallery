import { keccak_256 } from '@noble/hashes/sha3';
import { bytesToHex } from '@noble/hashes/utils';
import { openSeaItem } from './opensea.js';

const MAINNET = '0x1';
const PRICE = '0x2386f26fc10000'; // 0.01 ETH in wei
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
  return Object.assign(new Error('Check MetaMask Activity for the transaction hash before trying to pay again.'), {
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

export function validateOrder(wallet,order,number) {
  if (!openSeaItem('PhantaBear',number) || order?.number !== number ||
      typeof order.id !== 'string' || !/^[0-9a-f]{32}$/.test(order.id) ||
      !isAddress(order.payer) || order.payer !== order.payer.toLowerCase() || order.payer !== wallet?.payer ||
      !checksummed(order.recipient) || order.recipient.toLowerCase() === order.payer ||
      order.value !== PRICE || order.chainId !== MAINNET ||
      order.data !== '0x'+bytesToHex(new TextEncoder().encode('PhantaBear #'+number+' VVIP '+order.id))) {
    throw new Error('The payment details do not match this listing. Start again before paying.');
  }
}

export async function sendPayment(wallet,order) {
  // Capture only validated primitives before any asynchronous wallet prompts.
  const snapshot = {...order};
  validateOrder(wallet,snapshot,snapshot.number);
  const {id,payer,recipient,value,data,chainId} = snapshot;
  const provider = wallet.provider;
  if (typeof provider?.request !== 'function') throw new Error('Reconnect MetaMask before paying.');
  if (prompted.has(id)) throw uncertain();
  prompted.add(id);
  try {
    await recheck(provider,payer);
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
