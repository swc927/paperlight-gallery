// Hosted tracks live next to the page. Keep the script and media CSP unchanged
// and verify the selected track before the audio decoder sees any remote data.
const filename=/^gallery-media\/([a-f0-9]{64})\.mp3$/;
export const separateTrack=path=>filename.test(path);
export async function readTrack(path,signal){
  const digest=filename.exec(path)?.[1];
  if(!digest)throw Error('Unknown gallery audio');
  const bytes=digest.match(/../g).map(pair=>parseInt(pair,16));
  const integrity='sha256-'+btoa(String.fromCharCode(...bytes));
  const response=await fetch(path,{signal,integrity,credentials:'omit',redirect:'error',mode:'same-origin'});
  if(!response.ok)throw Error('Gallery audio unavailable');
  return response.arrayBuffer();
}
