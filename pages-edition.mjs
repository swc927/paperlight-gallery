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

export function pagesTemplate(html,fast=false){
  const mark=html.match(/<symbol id="phantaMark"[^>]*>(.*?)<\/symbol>/)?.[1];
  if(!mark)throw Error('Missing PhantaBear mark');
  const icon=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 56">'+mark+'</svg>');
  // The shell, links and timer arrive before any of the large data scripts.
  // Checkpoints mark completed groups, not an estimate of download speed.
  const checkpoint=(step,label)=>'<script>window.paperlightBoot.phase('+step+',"'+label+'")</script>\n';
  const note=fast?'Tap or click the floor to walk. Select a picture to see it up close.':
    'The 3D gallery is a large download. For a quicker visit, browse the photos.';
  const loader='<small role="status">OPENING THE PHANTABEAR GALLERY</small>'+
    '<div class="bar" role="progressbar" aria-label="Gallery stages" aria-valuemin="0" aria-valuemax="11"></div>'+
    '<p id="bootNote">'+note+'</p>'+
    '<noscript>Enable JavaScript to explore in 3D.</noscript>'+
    '<a id="bootPhotos" href="https://phantabear.com/prints.php" rel="noreferrer">Browse photos</a>'+
    '<div id="bootHelp" hidden><button id="bootRetry" type="button">Retry</button>'+
    '<a id="bootBackup" href="https://swc927.github.io/paperlight-gallery/" rel="noreferrer">Backup site</a></div>';
  return html.replace('<title>PhantaBear · Marina Bay Gallery</title>',
    '<title>PhantaBear · Jay Chou Fan Gallery | Marina Bay</title>\n'+
    '<meta name="description" content="Walk through a 3D fan tribute to Jay Chou. Explore 93 PhantaBear prints, switch bear companions and enjoy a piano light show.">\n'+
    '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,'+icon+'">')
    .replace('<small>OPENING THE GALLERY</small><div class="bar"></div>',loader)
    .replace('ASSET_DATA</script>', 'ASSET_DATA</script>'+checkpoint(2,fast?'Preparing the gallery':'Loading paintings'))
    .replace('WING_DATA</script>', 'WING_DATA</script>'+checkpoint(3,fast?'Preparing the gallery':'Loading voices'))
    .replace('PRINT_VOICE</script>', 'PRINT_VOICE</script>'+checkpoint(4,fast?'Preparing the gallery':'Loading piano music'))
    .replace('PIANO_DATA</script>', 'PIANO_DATA</script>'+checkpoint(5,'Loading PhantaBear prints'))
    .replace('PRIVATE_PRINTS</script>', 'PRIVATE_PRINTS</script>'+checkpoint(6,'Starting the player'))
    .replace('<script type="application/json" id="textures">','<script>/*BOOT*/</script>\n$&');
}

// Browsers parse HTML line endings as LF before comparing inline CSP hashes.
export function scriptHash(source){
  return 'sha256-'+createHash('sha256').update(source.replace(/\r\n?/g,'\n')).digest('base64');
}

// Run after bundling, so each release authorizes just the player bytes it ships.
// A meta policy cannot set frame-ancestors. The hosted site also sends it as a
// response header. On static mirrors, refuse to boot any script in a frame.
export function protectPlayer(html){
  const hashes=[];
  const guarded=html.replace(/<script>([\s\S]*?)<\/script>/g,(_,code)=>{
    const body='if(window===window.top){\n'+code+'\n}'+
      (hashes.length?'':"else{document.documentElement.style.display='none'}");
    hashes.push("'"+scriptHash(body)+"'");
    return '<script>'+body+'</script>';
  });
  const styles=[...guarded.matchAll(/<style>([\s\S]*?)<\/style>/g)];
  const peer=guarded.match(/\.integrity="(sha384-[A-Za-z0-9+/]{64})"/);
  if(hashes.length!==7||styles.length<1||styles.length>2||!peer||!guarded.includes('<meta charset="utf-8">'))
    throw Error('Review the player scripts, stylesheet and PeerJS integrity before publishing');
  const policy=[
    "default-src 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
    "script-src "+hashes.join(' ')+" '"+peer[1]+"'", "script-src-attr 'none'",
    // The renderer and touch controls position elements with style attributes.
    "style-src 'unsafe-inline'", "style-src-elem "+styles.map(m=>"'"+scriptHash(m[1])+"'").join(' '),
    "font-src data:", "media-src data: blob:",
    "img-src 'self' data: blob: https://swc927.github.io/paperlight-gallery/jay-exhibit/ https://phantabear.com https://raw2.seadn.io/ethereum/",
    "connect-src 'self' https://phantabear.com https://0.peerjs.com wss://0.peerjs.com wss://ethereum-rpc.publicnode.com"
  ].join('; ');
  return guarded.replace('<meta charset="utf-8">',()=>
    '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">\n'+
    '<meta name="referrer" content="same-origin">');
}
