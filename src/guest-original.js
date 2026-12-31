// Compare only visitor-selected files. Never send the rest of the selection,
// its filenames or its folder paths. The server verifies these bytes again.
const png=[137,80,78,71,13,10,26,10];
export async function pngDigest(bytes){
  if(!png.every((n,index)=>bytes[index]===n))return '';
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('');
}
export async function matchingOriginal(files,digest,current,onProgress){
  if(!crypto.subtle)throw Error('Open the secure gallery in a browser that supports local file checks.');
  for(let i=0;i<files.length&&current();i++){
    onProgress(i+1,files.length);
    const file=files[i];
    if(file.size>8*1024*1024||file.size<png.length)continue;
    let bytes;
    try{bytes=new Uint8Array(await file.arrayBuffer())}catch{continue}
    if(!current())return null;
    if(await pngDigest(bytes)===digest&&current())
      return new File([bytes],'original.png',{type:'image/png'});
  }
  return null;
}
