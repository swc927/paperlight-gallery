// Private photo lookup. A download URL is never an exhibition upload or a
// reservation. Only the owner's file picker or drop can submit a new print.
import {verifyOwner} from './guest-wallet.js';
import {pngDigest} from './guest-original.js';

export function watchOwner(provider,changed){
  const events=['accountsChanged','chainChanged','disconnect'];
  if(provider.on&&provider.removeListener){
    for(const event of events)provider.on(event,changed);
    return ()=>{for(const event of events)provider.removeListener(event,changed)};
  }
}

// The separate photo service checks latest and finalized ownership. Recheck
// the connected account before and after, including during a slow download.
export async function ownerPhoto(wallet,{number,size,sha256},signal){
  await verifyOwner(wallet,number);
  if(signal.aborted)throw Error('The photo check timed out. Please try again.');
  const body=new FormData();
  body.append('number',number);
  body.append('account',wallet.payer);
  const unavailable='Could not get the original. Try again or choose your saved PNG.';
  const mismatch='The original no longer matches. Check the bear again.';
  let res;
  try{
    res=await fetch('/prints.php',{method:'POST',credentials:'omit',cache:'no-store',
      referrerPolicy:'origin',redirect:'error',headers:{'X-Gallery':'photos'},body,signal});
  }catch{throw Error(unavailable)}
  if(res.status===409)throw Error('This transfer is still settling on Ethereum. Try again later.');
  if(!res.ok||res.headers.get('content-type')?.split(';')[0].trim()!=='image/png'||
    Number(res.headers.get('x-print-size'))!==size||
    Number(res.headers.get('content-length'))>8*1024*1024)throw Error(unavailable);
  let bytes;
  try{bytes=new Uint8Array(await res.arrayBuffer())}catch{throw Error(unavailable)}
  if(!Number.isSafeInteger(size)||size<1||size>5656||bytes.length<33||bytes.length>8*1024*1024||
    new DataView(bytes.buffer).getUint32(16)!==size||new DataView(bytes.buffer).getUint32(20)!==size||
    await pngDigest(bytes)!==sha256)throw Error(mismatch);
  if(signal.aborted)throw Error('The photo check timed out. Please try again.');
  await verifyOwner(wallet,number);
  if(signal.aborted)throw Error('The photo check timed out. Please try again.');
  return URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
}
