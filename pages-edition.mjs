import {createHash} from 'node:crypto';
import {packPrints} from './collector-input.mjs';

// This fingerprint covers only the approved public exhibit, after label removal.
// Any new selection, artwork or trait change needs a fresh publication review.
export const expected='27e6c5360ca48ed508fffcee8491305143b43a1175c0165109655f5ec3f88cc6';
export function pagesCollection(prints){
  if(prints?.series!=='PhantaBear'||prints.items.length!==90)
    throw Error('The Pages edition requires the 90-print exhibition');
  const data={label:'Paperlight',series:prints.series,items:prints.items};
  if(createHash('sha256').update(packPrints(data)).digest('hex')!==expected)
    throw Error('The prints differ from the reviewed Pages edition');
  return data;
}

export function pagesTemplate(html){
  const mark=html.match(/<symbol id="cranelogo"[^>]*>(.*?)<\/symbol>/)?.[1];
  if(!mark)throw Error('Missing Paperlight mark');
  const icon=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 56">'+mark+'</svg>');
  return html.replace('<title>Paperlight · Marina Bay Gallery</title>',
    '<title>Jay Chou Fan Gallery · 90 PhantaBears | Paperlight</title>\n'+
    '<meta name="description" content="Walk through a 3D fan tribute to Jay Chou. Explore 90 PhantaBear prints, switch bear companions and enjoy a piano light show.">\n'+
    '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,'+icon+'">')
    .replace('OPENING THE GALLERY','OPENING THE PHANTABEAR GALLERY');
}
