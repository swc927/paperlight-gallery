// Packaging only. Keep the full-length recording outside HTML and the Pages tree.
import {openSync, closeSync, readSync, fstatSync, lstatSync, mkdirSync,
  copyFileSync, renameSync, rmSync, mkdtempSync} from 'node:fs';
import {join} from 'node:path';

function displayTitle(args){
  const i=args.indexOf('--soundtrack-title');
  if(i<0)return 'Song';
  const title=args[i+1]?.trim();
  if(!title||title.startsWith('--')||i!==args.lastIndexOf('--soundtrack-title')||
     title.length>64||/[<>/\\\x00-\x1f]/.test(title))
    throw Error('Use one short display title without paths or markup.');
  return title;
}

// An ID3 cover can be much larger than a frame. Seek over the whole tag,
// then check two neighbouring Layer III frame headers without loading the song.
function probe(fd){
  const {size}=fstatSync(fd);
  if(size<10||size>2**31)return false;
  const data=Buffer.alloc(10);
  if(readSync(fd,data,0,10,0)!==10)return false;
  let start=0;
  if(data.toString('ascii',0,3)==='ID3'){
    const tag=data.subarray(6);
    if(tag.some(n=>n>127))return false;
    start=10+tag.reduce((total,n)=>128*total+n,0);
    if(data[3]===4&&(data[5]&16))start+=10;
  }
  function frame(at){
    if(readSync(fd,data,0,4,at)!==4)return 0;
    const version=(data[1]>>3)&3;
    if(data[0]!==255||(data[1]&0xe6)!==0xe2||version===1)return 0;
    const rates=version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:
      [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
    const bitrate=rates[data[2]>>4];
    const hz=[44100,48000,32000][(data[2]>>2)&3]/[4,0,2,1][version];
    if(!bitrate||!hz)return 0;
    return Math.floor((version===3?144000:72000)*bitrate/hz)+((data[2]>>1)&1);
  }
  const a=frame(start),b=a&&frame(start+a);
  return !!b&&start+a+b<=size;
}

export function localSoundtrack(args){
  const i=args.indexOf('--soundtrack');
  if(i<0&&!args.includes('--soundtrack-title'))return null;
  if(args.includes('--pages'))throw Error('A personal soundtrack is only available for offline builds.');
  if(i<0)throw Error('A display title needs --soundtrack and one MP3 file.');
  const recording={src:'media/soundtrack.mp3',title:displayTitle(args)};
  const file=args[i+1];
  if(!file||file.startsWith('--')||!/[.]mp3$/i.test(file)||i!==args.lastIndexOf('--soundtrack'))
    throw Error('Use --soundtrack with one MP3 file.');
  let fd;
  try{
    if(!lstatSync(file).isFile())throw Error();
    fd=openSync(file,'r');
    if(!probe(fd))throw Error();
  }catch{
    throw Error('Choose a readable MP3 with valid audio frames, up to 2 GiB.');
  }finally{
    if(fd!==undefined)closeSync(fd);
  }
  return {
    markup:'<script type="application/json" id="local-soundtrack">'+JSON.stringify(recording)+'</script>\n',
    install(out){
      const dir=join(out,'media');
      if(!lstatSync(out).isDirectory())throw Error('Use a local output directory.');
      mkdirSync(dir,{recursive:true});
      if(!lstatSync(dir).isDirectory())throw Error('Use a local media directory.');
      // Replace only a complete copy. Never write through a previous link.
      const tmp=mkdtempSync(join(dir,'.copy-'));
      try{
        const staged=join(tmp,'track');
        copyFileSync(file,staged);
        renameSync(staged,join(out,recording.src));
      }finally{rmSync(tmp,{recursive:true,force:true})}
    }
  };
}
