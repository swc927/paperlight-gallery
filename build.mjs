import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs';
import {collectorInput,packPrints} from './collector-input.mjs';
import {build} from 'esbuild';
import {localSoundtrack} from './local-soundtrack.mjs';
import {expected,pagesCollection,pagesTemplate,protectPlayer} from './pages-edition.mjs';
const text = path=>read(path,'utf8');
const url = (path,type)=>'data:'+type+';base64,'+read(path).toString('base64');
const arg=process.argv.indexOf('--collection');
const pages=process.argv.includes('--pages');
const soundtrack=localSoundtrack(process.argv.slice(2));
const input=collectorInput(arg<0?'':text(process.argv[arg+1]));
const prints=pages?pagesCollection(input):input;
const fonts=['@fontsource-variable/nunito','@fontsource/dm-serif-display'];
const licenses = ['three',...fonts,...(pages?['@noble/hashes']:[])].map(p=>p+'\n'+text('node_modules/'+p+'/LICENSE')).join('\n');
const result=await build({entryPoints:[pages?'src/public-entry.js':'src/main.js'],bundle:true,
  define:{__PAGES__:String(pages),__PRINT_REVISION__:JSON.stringify(expected.slice(0,16))},minify:true,write:false,format:'iife',target:'es2021',loader:{'.webp':'dataurl'}});
const css=(text('src/style.css')+'\n'+text('src/drawing.css')+'\n'+text('src/salon.css')+'\n'+text('src/bears.css')+(pages?'\n'+text('src/friends.css')+'\n'+text('src/friend-actors.css')+'\n'+text('src/guest.css')+'\n'+text('src/booking.css')+'\n'+text('src/salon-party.css')+'\n'+text('src/boot.css'):'')+'\n'+text('src/mobile.css')+(pages?'\n'+text('src/club.css')+'\n'+text('src/social.css')+'\n'+text('src/language.css')+'\n'+text('src/visitor-invites.css'):''))
.replace('NUNITO',url('node_modules/'+fonts[0]+'/files/nunito-latin-wght-normal.woff2','font/woff2'))
.replace('DMFONT',url('node_modules/'+fonts[1]+'/files/dm-serif-display-latin-400-normal.woff2','font/woff2'));
const textures = ['rin','kai','yuna','haru','sora','rei','bay','pencil'].map(key=>url('art/'+key+'.webp','image/webp'));
const wing=Array.from({length:48},(_,i)=>url('art/wing/'+String(i).padStart(2,'0')+'.webp','image/webp'));
const tracks=Array.from({length:6},(_,i)=>read('voice/'+i+'.mp3').toString('base64'));
const piano=['Morning Light','A Table by the Window','Blue Hour'].map(title=>({
  title,audio:read('piano/'+title.replaceAll(' ','-')+'.mp3').toString('base64')
}));
const cues=JSON.parse(text('voice/timing.json'));
const template=text('src/index.html');
const page=(pages?pagesTemplate(template).replace('/*BOOT*/',()=>text('src/language-loader.js')+'\n;'+text('src/boot.js')+'\n;'+text('deploy/transfer-events.js')):template).replace('ASSET_DATA',()=>JSON.stringify(textures)).replace('/*STYLE*/',()=>css)
.replace('WING_DATA',()=>JSON.stringify(wing)).replace('CAST_DATA',()=>JSON.stringify({tracks,cues}))
.replace('PRINT_VOICE',()=>url('voice/print.wav','audio/wav'))
.replace('PIANO_DATA',()=>JSON.stringify(piano))
.replace('<!--LOCAL_SOUNDTRACK-->',()=>soundtrack?.markup??'')
.replace('PRIVATE_PRINTS',()=>packPrints(prints))
.replace('/*BUNDLE*/',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script'))
.replace('<!--LICENSES-->',()=>'<!-- '+licenses.replaceAll('--','—')+' -->');
const doc=pages?protectPlayer(page):page;
if(pages){
  mkdirSync('dist/pages',{recursive:true});
  write('dist/pages/.nojekyll','');
  write('dist/pages/index.html',doc);
}else{
  mkdirSync('dist',{recursive:true});
  soundtrack?.install('dist');
  write('dist/Paperlight.html',doc);
}
console.log(soundtrack?'Built offline gallery with media/soundtrack.mp3':'Built self-contained gallery',Math.round(Buffer.byteLength(doc)/1024)+' KiB');
