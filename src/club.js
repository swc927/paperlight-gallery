import {has,mark,thumbnails} from './collectors.js';
import {printNumbers,printImage} from './collection-view.js';
import {volume,photoArrivals,findPhoto} from './edition.js';
import {clues} from './sky-levels.js';
import {salons} from './arcade-plan.js';

const symbols={
  menu:'M4 6h16M4 12h12M4 18h16',
  map:'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17M15 5v17',
  bears:'M6 8a3 3 0 114-3h4a3 3 0 114 3c5 7 1 13-6 13S1 15 6 8zm3 3v1m6-1v1m-4 3h2l-1 1z',
  friends:'M15 20v-2a6 6 0 10-12 0v2zm-2-13a4 4 0 11-8 0 4 4 0 018 0zm4-4q7 4 0 8m1 2q4 1 4 7',
  props:'M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4M12 11v6m-3-3h6',
  camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 11-8 0 4 4 0 018 0z',
  crown:'M3 7l5 5 4-8 4 8 5-5-2 10H5zM6 20h12',
  roof:'M2 16q3-3 5 0t5 0 5 0 5 0M2 20q3-3 5 0t5 0 5 0 5 0M5 12V4q2-3 4 0m3 8V4q2-3 4 0M5 7h7m-7 4h7',
  tour:'M5 17a3 3 0 1 0 .01 0M8 20h9a4 4 0 0 0 0-8H7a4 4 0 0 1 0-8h8m-2-2 3 2-3 2M21 5a2 2 0 1 0-.01 0',
  walk:'M4 12h16m-6-6 6 6-6 6'
};
export const glyph=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[k]+'"/></svg>';
export const tool=(code,label,cls='')=>'<button class="'+cls+'" data-sky="'+code+'">'+label+'</button>';
export const phases=['Daylight','Golden hour','Night'];
export const effects=['Auto','Smooth','High'];
export const tips=['Follow the curve of the sofa to see how the blossom colour changes against each coat.','Try a low angle to catch the dark ink reflections.','Face the light. Notice the difference between the window and the lightbox.','Take the spiral stairs to see the gallery from above.','Cross the bridge and look for the koi below.','The accessories here are miniature sculptures. Ask your bear to show one off.','Watch the barista, then take a coffee break beside a favourite print.','Look at the luminous rim of each case from the side.','Walk under the night sky and find the final gold bear.'];
export const poses=['wave','highfive','glasses','coffee','camera','cheer'];
const caption=['Wave','High five','Shades','Coffee','Snapshot','Cheer'];
export function mountClub(hud,run){
  hud.insertAdjacentHTML('beforeend','<div id="skyBar">'+['menu','map','bears','props','friends','camera'].map(k=>tool(k,glyph(k)+'<span>'+k[0].toUpperCase()+k.slice(1)+'</span>')).join('')+'</div><div id="skyTag"></div><div id="skyHint"></div>');
  hud.insertAdjacentHTML('beforeend','<div id="tourDock">'+tool('autoTour',glyph('tour')+'Auto tour')+
    '<div id="tourRail" hidden><button id="tourProgress" data-sky="tourArt" title="View artwork"></button>'+
    tool('pauseTour','Pause')+tool('endTour','End')+'</div></div>');
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-sky]');
    if(!b)return;
    run(b.dataset.sky,b);
  });
}
export const dayCode=()=>Math.floor((Date.now()+28800000)/86400000);
export function roomStamp(bay){mark('room'+bay)}
export function progress(prefix){return salons.filter((_,i)=>has(prefix+i)).length}
function row(...pairs){return '<div class="skyGrid">'+pairs.map(([key,title,cls])=>tool(key,title,cls)).join('')+'</div>'}
export function card(close,title,content,category='PhantaBear &nbsp; / &nbsp; Marina Bay'){
  return '<section class="panel skyPanel">'+close+'<small>'+category+'</small><h2>'+title+'</h2>'+content+'</section>';
}
export function clubMenu(close,light,quality,online,theatre,visitors='',sky='',privacy=''){
  const n=dayCode()%printNumbers.length;
  return card(close,'Your visit',
    '<div class="clubFeature">'+tool('roof',glyph('roof')+'Infinity pool&nbsp; ↗','bayButton')+
    tool('lift','Glass lift')+'</div>'+
    row(['autoTour',glyph('tour')+'Auto tour','lit'],['walk','Curator tour'])+
    row(['booth',glyph('camera')+'Photo booth'],['jay','Jay Collection'],['passport','Passport · '+progress('room')+'/'+salons.length],['play','Play together'],['treasure','Golden bears · '+progress('gold')+'/9'],['favs','Favourites'],['new','New arrivals'],['theatre','Theatre'],['balcony','Box seats'],['vvip','VVIP salon'],['catalogue','All prints'],['runway','Fashion runway'],['action','Bear actions'])+
    sky+'<h3>Salon light</h3><div class="skyOptions">'+phases.map((x,i)=>tool('light'+i,x,light===i?'lit':'')).join('')+'</div>'+
    '<h3>Graphics</h3><div class="skyOptions">'+effects.map((x,i)=>tool('quality'+i,x,quality===i?'lit':'')).join('')+'</div>'+
    visitors+'<h3>More controls</h3>'+row(['music','Music'],['show','Light show'],['concert',theatre?'Curtain call':'Concert mode'],['shine','Glass finish'],['fit','Fit view'],['extras','Full controls'],['portrait','Portrait studio'],['help','How to play'])+
    privacy+'<h3>Today’s spotlight</h3>'+tool('feature'+n,'<img src="'+printImage(n)+'" alt="">PhantaBear #'+printNumbers[n]+glyph('walk'),'skySpot'));
}
export function studioMenu(close,roof){
  return card(close,'Photo studio','<p>Choose a setting, pose your bear and save a photo. Tap Light to change the salon lighting. Nearby friends appear in the shot.</p>'+
    row(['booth',glyph('camera')+'Photo booth','lit'],['findBooth','Visit the booth'])+
    row(['self','Selfie here'],['group','Group photo'],['shootRoof','Bay at night'],['shootSakura','Blossoms'],['shootLotus','Lotus Garden'],['shootMoon','Moon Garden'],['portrait','Portrait studio'],['race','Photo challenge']));
}
export function actionMenu(close){
  return card(close,'Take a pose','<p>Face a friend to high-five. You can see each other’s gestures in a Friends room.</p>'+
    row(...poses.map((k,i)=>['pose'+i,caption[i]]),['props','Play with props'],['prop','Show prop'],['point','Point at art'],['runway','Runway'],['self','Selfie']));
}
export function gamesMenu(close,online,host,active){
  return card(close,'Play together','<p>'+(online?'You’re in a Friends room. '+(host?'Choose a game for everyone.':'Your host starts group games.'):'Join a Friends room for hide-and-seek or compete in a photo challenge. You can also play the photo challenge solo.')+'</p>'+
  row(['friends','Friends room'],['seek','Hide and seek'],['race','Photo challenge'],['group','Group photo'],['action','Pose together'],['runway','Runway'],['treasure','Gold hunt'],['passport','Passport'])+
  (active?'<p id="scores"></p>'+tool('endGame',host||!online?'End game':'Return to game','lit'):'')+
  '<h3>Hide and seek</h3><p>The host counts to 20. Hide in any salon or on the roof. The host finds a friend by walking within two metres.</p><h3>Photo challenge</h3><p>Race to the three stops. Tap the location prompt to take each photo. The first to finish wins.</p>');
}
export function passport(close){
  return card(close,'Gallery passport','<p>Visit each salon to stamp your passport. Find a miniature gold bear in each of the first nine salons.</p>'+
    '<div class="skyStamps">'+salons.map((s,i)=>tool('room'+i,'<b>'+(has('room'+i)?'✓':String(i+1).padStart(2,'0'))+'</b>'+s.name+(has('gold'+i)?' ★':''),has('room'+i)?'stamped':'')).join('')+'</div>'+
    row(['walk','Curator tour'],['treasure','Gold hunt'],['stamp','Save passport'],['roof','Visit pool']));
}
export function souvenir(){
  const c=document.createElement('canvas');c.width=1050;c.height=490+Math.ceil(salons.length/3)*198;
  const g=c.getContext('2d');g.fillStyle='#ffeed1';g.fillRect(0,0,c.width,c.height);
  g.strokeStyle='#be8c48';g.lineWidth=3;g.strokeRect(40,40,970,c.height-80);
  g.font='68px Display';g.fillStyle='#412132';g.textAlign='center';g.fillText('Gallery passport',525,159);
  g.font='26px Nunito';g.fillText('P H A N T A B E A R    /    M A R I N A   B A Y',525,226);
  salons.forEach(({name},i)=>{
    const x=225+300*(i%3),y=340+198*Math.floor(i/3);
    g.beginPath();g.arc(x,y,59,0,Math.PI*2);g.stroke();g.fillStyle=has('room'+i)?'#a14346':'#c2a784';g.font='46px Display';
    g.fillText(has('room'+i)?'✓':String(i+1),x,y+15);
    g.font='28px Nunito';g.fillText(name+(has('gold'+i)?' ★':''),x,y+105);
  });
  g.fillStyle='#442532';g.fillText(progress('room')+' salons   ·   '+progress('gold')+' gold bears   ·   phantabear.com',525,c.height-108);
  const a=document.createElement('a');a.download='PhantaBear-Passport.png';a.href=c.toDataURL();a.click();
}
export function personalShelf(close,fresh){
  const indices=printNumbers.map((_,i)=>i);
  const favs=indices.filter(i=>has('save'+printNumbers[i]));
  const added=fresh?photoArrivals.slice(-18).reverse().map(n=>'<a href="'+findPhoto(n).href+'" target="_blank" rel="noopener">View arrival #'+n+' ↗</a>').join(''):'';
  return card(close,fresh?'New arrivals':'Your favourites',
    (fresh?'<p>Latest additions to the gallery</p>'+added:favs.length?'':'<p>Open a lightbox and tap Save. Your favourites stay on this device.</p>')+
    thumbnails(fresh?indices.slice(-6).reverse():favs)+tool('catalogue','Browse all prints','lit'));
}
