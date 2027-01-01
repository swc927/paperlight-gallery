// The collector's book and theatre use the same catalogue. No audio players,
// remote scripts, third-party embeds or photo downloads at gallery startup.
import {words as w} from './social-menu.js';
import {drawSleeve} from './jay-sleeves.js';
import catalogue from './jay-catalog.json';
const {studio,extras,photos}=catalogue;
const published='https://swc927.github.io/paperlight-gallery/jay-exhibit/';
const photoUrl=i=>(['phantabear.com','www.phantabear.com'].includes(location.hostname)?published:'jay-exhibit/')+photos[i].file;
const number=i=>String(i+1).padStart(2,'0');
const byline=()=>w('Jay Chou','周杰伦','周杰倫');
const name=r=>w(r.en,r.zh,r.tw);
const showName=r=>w(r.tw,r.en,r.en);
const ext=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+text+' ↗</a>';
const alt=p=>w(p.alt,p.altZh);
const tabs=()=>[
  ['studio',w('Studio albums','录音室专辑','錄音室專輯')],
  ['more',w('Other releases','其他发行','其他發行')],
  ['photos',w('Live photos','演唱会摄影','演唱會攝影')]
];
const sections={
  live:['In concert','演唱会','演唱會'],ep:['EPs','迷你专辑','迷你專輯'],
  soundtrack:['Soundtracks','电影原声带','電影原聲帶'],compilation:['Collections','精选集','精選集'],
  video:['Video albums','影音专辑','影音專輯']
};
function photoInfo(p){
  const who=p.author+(p.cropBy?' · '+w('Crop','裁剪','裁切')+' '+p.cropBy:'');
  return '<div class="jayCredit">'+who+' · '+ext(p.licenseUrl,p.license)+' · '+ext(p.source,w('Original','原图','原圖'))+'</div>';
}
function photo(i){
  const p=photos[i];
  return '<img decoding="async" referrerpolicy="no-referrer" alt="'+alt(p)+'" width="'+p.width+'" height="'+p.height+'" src="'+photoUrl(i)+'">';
}
function cover(canvas,index){
  const c=canvas.getContext('2d');
  c.save();c.scale(canvas.width/640,canvas.height/640);drawSleeve(c,index);c.restore();
}
function extraList(){
  return Object.entries(sections).map(([key,labels])=>'<section><h3>'+w(...labels)+'</h3>'+
    extras.filter(r=>r.type===key).map(r=>ext(r.url,'<time>'+r.year+'</time><span>'+name(r)+'<small>'+showName(r)+'</small></span>')).join('')+
    '</section>').join('');
}
export function jayArchive({openPanel,closeButton,overlay},tab='studio',selected){
  const title=w('Jay Collection','周杰伦典藏','周杰倫典藏');
  openPanel('jay','<section id="jayArchive" role="dialog" aria-label="'+title+'" data-no-translate>'+closeButton+
    '<div id="jayScroll"></div></section>');
  const root=overlay.querySelector('#jayScroll');
  let top=0;
  const isPhoto=()=>tab==='photos';
  function draw(){
    const single=selected!=null;
    root.innerHTML=single?detail():shelf();
    root.scrollTop=single?0:top;
    for(const canvas of root.querySelectorAll('canvas'))cover(canvas,Number(canvas.dataset.cover));
    for(const img of root.querySelectorAll('img'))img.onerror=()=>{
      img.hidden=true;
      img.parentElement.classList.add('jayUnavailable');
    };
  }
  function shelf(){
    const hero=photos[1];
    const intro='<div class="jayHero">'+photo(1)+'<div><small>PHANTABEAR &nbsp; / &nbsp; '+w('FAN ARCHIVE','乐迷档案','樂迷檔案')+'</small>'+
      '<h2>'+title+'</h2><b>2000 &nbsp;—&nbsp; 2026 &nbsp; / &nbsp; '+w('周杰倫','JAY CHOU')+'</b></div>'+
      '<button data-photo="1" aria-label="'+alt(hero)+'">'+hero.author+' &nbsp; ↗</button></div>';
    const bar='<div class="jayTabs" role="group">'+tabs().map(([id,label])=>'<button data-jtab="'+id+'" aria-pressed="'+(tab===id)+'">'+label+'</button>').join('')+'</div>';
    const list=tab==='studio'?'<div class="jayGrid">'+studio.map((r,i)=>
      '<button data-record="'+i+'"><canvas data-cover="'+i+'" width="400" height="400"></canvas><span><time>'+r.year+
      '</time>'+name(r)+'</span></button>').join('')+'</div>':
      isPhoto()?'<div class="jayPhotos">'+photos.map((p,i)=>'<figure><button data-photo="'+i+'">'+photo(i)+'</button>'+
      '<figcaption>'+p.date+' &nbsp; '+w(p.event,p.eventZh,p.eventZh.replace("伦","倫").replace("乐","樂"))+photoInfo(p)+'</figcaption></figure>').join('')+'</div>':
      '<div class="jayExtras">'+extraList()+'</div>';
    return intro+bar+list+'<footer><button class="jayHall" data-sky="jayHall">'+w('See the theatre display','前往剧院看展','前往劇院看展')+' →</button><br>'+w('Original fan sleeves · Open a record for the label’s album page.',
      '原创致敬封套 · 点按唱片可查看唱片公司的专辑页。','原創致敬封套 · 點按唱片可查看唱片公司的專輯頁。')+
      '<br>'+ext(hero.source,hero.author)+' · '+ext(hero.licenseUrl,hero.license)+'</footer>';
  }
  function detail(){
    const i=selected,p=photos[i],r=studio[i],live=isPhoto();
    const face=live?photo(i):'<canvas data-cover="'+i+'" width="640" height="640"></canvas>';
    const text=live?'<h2>'+w(p.event,p.eventZh,p.eventZh.replace("伦","倫").replace("乐","樂"))+'</h2><p>'+p.date+' &nbsp; / &nbsp; '+p.width+' × '+p.height+'</p>'+photoInfo(p):
      '<h2>'+name(r)+'</h2><p>'+showName(r)+'</p><b>'+r.year+' &nbsp; / &nbsp; JAY CHOU</b>'+
      '<p>'+w('Original fan sleeve','原创致敬封套','原創致敬封套')+'</p>'+
      ext(r.url,w('View official album','查看官方专辑','查看官方專輯'));
    return '<div id="jayDetail"><button data-jback>← &nbsp;'+title+'</button><div class="jaySpread"><div class="jayArt">'+face+
      '</div><div class="jayLabel"><small>'+byline()+' &nbsp; / &nbsp; '+number(i)+' — '+(live?'06':'16')+'</small>'+text+
      '<div class="jayArrows"><button data-jdir="-1" aria-label="'+w('Previous','上一个','上一個')+'">←</button>'+
      '<button data-jdir="1" aria-label="'+w('Next','下一个','下一個')+'">→</button></div></div></div></div>';
  }
  root.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(d.sky)return;
    if(d.jtab){tab=d.jtab;top=0}
    else if(d.jdir){
      const count=isPhoto()?photos.length:studio.length;
      selected=(selected+Number(d.jdir)+count)%count;
    }else if('jback' in d)selected=null;
    else{
      top=root.scrollTop;
      tab='photo' in d?'photos':'studio';
      selected=Number(d.photo??d.record);
    }
    draw();
    const focus=selected==null?'[data-jtab="'+tab+'"]':d.jdir?'[data-jdir="'+d.jdir+'"]':'[data-jback]';
    root.querySelector(focus)?.focus({preventScroll:true});
  };
  draw();
}

export {photoUrl,photos};
