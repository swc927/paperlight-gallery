import {createHash} from 'node:crypto';
import {packPrints} from './collector-input.mjs';

// This fingerprint covers only the approved public exhibit, after label removal.
// Any new selection, artwork or trait change needs a fresh publication review.
export const expected='5e836d2e6f0d2f9eea719ffda30830819bac4eb886ae21c951764d22e97fb63c';
export function pagesCollection(prints){
  if(prints?.series!=='PhantaBear'||prints.items.length!==93)
    throw Error('The Pages edition requires the 93-print exhibition');
  const data={label:'Paperlight',series:prints.series,items:prints.items};
  if(createHash('sha256').update(packPrints(data)).digest('hex')!==expected)
    throw Error('The prints differ from the reviewed Pages edition');
  return data;
}

export function pagesTemplate(html){
  const mark=html.match(/<symbol id="cranelogo"[^>]*>(.*?)<\/symbol>/)?.[1];
  if(!mark)throw Error('Missing Paperlight mark');
  const icon=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 56">'+mark+'</svg>');
  // The shell, links and timer arrive before any of the large data scripts.
  // Checkpoints mark completed groups, not an estimate of download speed.
  const checkpoint=(step,label)=>'<script>window.paperlightBoot.phase('+step+',"'+label+'")</script>\n';
  const loader='<small role="status">OPENING THE PHANTABEAR GALLERY</small>'+
    '<div class="bar" role="progressbar" aria-label="Gallery stages" aria-valuemin="0" aria-valuemax="11"></div>'+
    '<p id="bootNote">The 3D gallery is a large download. For a quicker visit, browse the photos.</p>'+
    '<noscript>Enable JavaScript to explore in 3D.</noscript>'+
    '<a id="bootPhotos" href="https://phantabear.com/prints.php" rel="noreferrer">Browse photos</a>'+
    '<div id="bootHelp" hidden><button id="bootRetry" type="button">Retry</button>'+
    '<a id="bootBackup" href="https://swc927.github.io/paperlight-gallery/" rel="noreferrer">Backup site</a></div>';
  return html.replace('<title>Paperlight · Marina Bay Gallery</title>',
    '<title>Jay Chou Fan Gallery · 93 PhantaBears | Paperlight</title>\n'+
    '<meta name="description" content="Walk through a 3D fan tribute to Jay Chou. Explore 93 PhantaBear prints, switch bear companions and enjoy a piano light show.">\n'+
    '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,'+icon+'">')
    .replace('<small>OPENING THE GALLERY</small><div class="bar"></div>',loader)
    .replace('ASSET_DATA</script>', 'ASSET_DATA</script>'+checkpoint(2,'Loading paintings'))
    .replace('WING_DATA</script>', 'WING_DATA</script>'+checkpoint(3,'Loading voices'))
    .replace('PRINT_VOICE</script>', 'PRINT_VOICE</script>'+checkpoint(4,'Loading piano music'))
    .replace('PIANO_DATA</script>', 'PIANO_DATA</script>'+checkpoint(5,'Loading PhantaBear prints'))
    .replace('PRIVATE_PRINTS</script>', 'PRIVATE_PRINTS</script>'+checkpoint(6,'Starting the player'))
    .replace('<script type="application/json" id="textures">','<script>/*BOOT*/</script>\n$&');
}
