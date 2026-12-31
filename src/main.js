import * as T from 'three';
import {makeStudio,compose,portraitControls,syncStudio,orbit} from './portrait.js';
import {makeActor} from './actors.js';
import {art,makeRoom} from './gallery.js';
import {bearChats,bearTalk} from './bear-story.js';
import {makeBear} from './bear-rig.js';
import {addGuestButton,openGuest} from './guest.js';
import {makeVisit} from './friends.js';
import {friendActors} from './friend-actors.js';
import {originalSlots,fitsSalons,volume} from './edition.js';
import {companions,party,assign} from './companions.js';
import {makeAlbum,paw} from './bear-album.js';
import {chats as artistChats,reactions,scenes} from './script.js';
import {clamp,boom as lobbyBoom,start,constrain as lobbyConstrain,stations,socialPlan,names,titles,colours,roles} from './world.js';
import {releasePortrait} from './reveal.js';
import {voices} from './voice.js';
import {mountDrawing} from './drawing.js';

import {halls,stops,stride,bayAt,hallBoom,hallConstrain} from './plan.js';
import {makePromenade} from './promenade.js';
import {works,discover,renderArt,exhibitionMap} from './exhibition.js';

import {galleryGuests,makeAudience} from './gallery-guests.js';
import {makeVisitorRoutes} from './visitor-route.js';
import {glassFinish} from './print-glass.js';
import {galleryMusic} from './gallery-music.js';
import {printVoice} from './print-voice.js';
import {openShow} from './show-controls.js';
import {makeSalon} from './salon.js';
import {furnishSalons} from './arcade-lounge.js';
import {makeArcade} from './arcade-room.js';
import {bindFitView} from './fit-view.js';
import {velvetDoor,threshold,clearGuards} from './velvet-door.js';
import {makeArcadeRoutes} from './arcade-routes.js';
import {arcadeConstrain,arcadeBoom,arcadeSight,arcadePath,salons,arcadeWidth,arcadeLength,bayFor,bayEntry,bays,mapOrder,hangingCount} from './arcade-plan.js';
import {salonBoom,salonConstrain} from './print-plan.js';
import {printCount,printNumbers,printImage,wardrobe,personal,feature,salonControls,fillSalon,slotIndex,slotName,changeFrames,locate,
  browse,showPrint,fillArcade,printTitle,currentPrint,offsetPrint,zoomPrint} from './collection-view.js';

const SALON=halls.length,ARCADE=SALON+1;
const showVisitors=()=>!studyView||!!studyView.seat;
const inTribute=()=>wing===SALON||wing===ARCADE;
let arcade,bay=-1;
const bears=companions(printNumbers,wardrobe,originalSlots);
let artists,album,members=party(bears.length),bearMode=false,chats=artistChats,groupStart=0;
const bearAt=i=>bears[members[i]];
const actorName=i=>bearMode?bearAt(i).name:names[i];
const badgeName=i=>bearMode?actorName(i)+' #'+bearAt(i).number:names[i];
const role=i=>bearMode?'Companion #'+bearAt(i).number:roles[i];
let cinema=null,studyView=null,salon,lobby,promenade,wing=-1,episode=0,turnIndex=0;
const constrain=(p,r)=>(wing<0?lobbyConstrain:wing===SALON?salonConstrain:wing===ARCADE?arcadeConstrain:hallConstrain)(p,r);
const boom=(...args)=>(wing<0?lobbyBoom:wing===SALON?salonBoom:wing===ARCADE?arcadeBoom:hallBoom)(...args);
const stageZ=()=>wing<0?-2.9:wing===SALON ? .45 : wing===ARCADE ? -5.5 : -8-stride*wing;

const $=id=>document.getElementById(id);
const svg=id=>'<svg><use href="#'+id+'"/></svg>';
const pi=Math.PI,V=T.Vector3,up=new V(0,1,0);
const world=$('world'),overlay=$('overlay'),hud=$('hud');
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const positions=['80% 22%','32% 20%','54% 17%','53% 21%','67% 21%','53% 22%'];
const face=i=>'<span class="face" data-face="'+i+'"></span>';
const closeButton='<button class="round x" aria-label="Close" data-cmd="close">'+svg('close')+'</button>';
const action=(cmd,label,style='primary')=>'<button class="'+style+'" data-cmd="'+cmd+'">'+label+'</button>';
let scene,room,camera,renderer,actors,player=0,nearest=null,mode='',elapsed=0,first=false;
let yaw=0,pitch=.125,range=3.75,targetDistance=3.75,social=0,round=0,seats,plan=[],currentLine='',focusId=0;
let observer=null,painting=null,photoRestore=null,flash=0,emerge=null,autowalk=null;
let studio,pose,spring=false,alternate,replay,storedPanel;
const keys=new Set(), stick=new T.Vector2(), projected=new V();
const seen=new Set();
try{for(const i of JSON.parse(localStorage.getItem('paperlight-v1')||'[]'))if(names[i])seen.add(i)}catch{}
function record(i){
  const previous=seen.size;
  seen.add(i);
  $('count').textContent=seen.size+' / 6';
  try{localStorage.setItem('paperlight-v1',JSON.stringify([...seen]))}catch{}
  if(previous<6 && seen.size===6)notify('All six portraits found! Open your sketchbook for a group photo.');
}
let toastTimer;
function notify(text){
  clearTimeout(toastTimer);$('toast').style.display='block';$('toast').textContent=text;
  toastTimer=setTimeout(()=>$('toast').style.display='none',3200);
}
const sound=voices($('voice'),notify);
const music=galleryMusic(notify);
const reaction=printVoice(music.duck);
let visitors,patrons,visit,remote,meetView,gesture=0;
function showAccessory(){
  const actor=actors[player];
  if(!actor.flourish||emerge||mode)return;
  studyView=null;
  if(first)changeView();
  actor.flourish(elapsed);
  gesture=(gesture+1)%128;
}
// Aim at an actual visible frame. Keep a blocked view from selecting a
// painting behind the wall or a painting hanging on the other side.
function pointToArt(){
  const actor=actors[player],p=actor.root.position;
  if(mode||emerge||!actor.point||!inTribute())return;
  let target,best=Infinity;
  for(const frame of room.frames){
    const q=frame.point,spot=screen(q,q.y),d=separation(p,q);
    if(!spot.visible||d<.4||wing===ARCADE&&(bayFor(q)!==bayFor(p)||!arcadeSight(p,q)))continue;
    const score=Math.abs(spot.x/innerWidth-.5)+Math.abs(spot.y/innerHeight-.5)*.45+d*.028;
    if(score<best){best=score;target=frame}
  }
  if(!target)return notify('Turn towards a lightbox to point at it.');
  const q=target.point;
  autowalk=studyView=meetView=null;
  if(first){first=false;updateView()}
  actor.root.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);
  if(actor.point(elapsed,q))gesture=128+(gesture+1)%128;
}
const fullHouse=fitsSalons(printNumbers.length)&&bears.every(b=>b.traits);
const audience=fullHouse?makeAudience(bears.length,hangingCount):null;
const gallerySeat=()=>wing===ARCADE?0:player;
const galleryCast=()=>wing===ARCADE?[actors[player],...patrons.guests]:patrons?actors.concat(patrons.guests):actors;
function musicState(){
  music.sync(inTribute(),mode==='duet'||mode==='chat');
}
function fillFaces(base){
  base.querySelectorAll('[data-face]').forEach(el=>{
    const i=Number(el.dataset.face);
    if(bearMode){
      el.style.backgroundImage='url('+album.take(members[i],actors[i])+')';
      el.style.backgroundSize='cover';el.style.backgroundPosition='center';
      return;
    }
    el.style.backgroundImage='url('+art[i]+')';
    el.style.backgroundPosition=positions[i];
  });
}
function refreshCast(){
  for(const [i,b] of [...$('cast').children].entries())b.setAttribute('aria-pressed',String(i===player));
}
function castButtons(){
  document.body.dataset.cast=bearMode?'bears':'artists';
  $('gesture').hidden=!actors[player].flourish;
  $('pointArt').hidden=!inTribute()||!actors[player].point;
  $('cast').innerHTML=actors.map((a,i)=>{
    a.bubble.hidden=true;a.bubble.setAttribute('aria-label','Talk to '+badgeName(i));a.text='';
    return '<button data-i="'+i+'" aria-label="Play as '+badgeName(i)+'" title="'+badgeName(i)+' ('+(i+1)+')">'+face(i)+actorName(i)+'</button>';
  }).join('');
  fillFaces($('cast'));refreshCast();
  $('company').innerHTML='<button data-team="choose" title="Choose a bear (K)">'+paw+'Bears · '+bears.length+'</button>'+
    (bearMode?'<button data-team="artists">Artists</button><button data-team="next" aria-label="Next bear" title="Next bear (N)">'+svg('arrow')+'</button>':'');
}
function changeCompany(indices){
  const old=actors,asBears=!!indices;
  if(asBears===bearMode&&(!asBears||indices.every((id,i)=>id===members[i])))return;
  const next=asBears?indices.map((id,i)=>bearMode&&id===members[i]?old[i]:makeBear(bears[id],studio)):artists;
  for(const [i,a] of next.entries()){
    const prior=old[i];
    if(prior===a)continue;
    a.root.position.copy(prior.root.position);a.root.rotation.copy(prior.root.rotation);
    Object.assign(a,{speed:0,shadow:prior.shadow,bubble:prior.bubble});
    scene.remove(prior.root);scene.add(a.root);
    if(bearMode)prior.dispose();
  }
  actors=next;bearMode=asBears;
  if(asBears)members=indices;
  chats=bearMode?bearChats:artistChats;episode=0;
  sound.tune(bearMode?members.map(id=>bears[id].pitch):null);
  room.setCasters(actors);castButtons();
}
// A shared visit controls the active bear only. Photo shoots and staged
// conversations never move a visitor on another person's screen.
function walkState(){
  const a=actors[player],saved=photoRestore?.[player];
  const p=saved?.p||a.root.position;
  return {bear:members[player],wing,gesture,x:p.x,z:p.z,yaw:saved?.r??a.root.rotation.y,speed:mode?0:a.speed};
}
function nextBear(){
  let id=bearMode?(members[player]+1)%bears.length:members[player];
  while(visit?.taken(id))id=(id+1)%bears.length;
  playBear(id);
}
function partyFaces(){
  const self=visit.mine();
  $('cast').innerHTML=visit.rows.map(r=>{
    const {name,number}=bears[r.bear],me=r.id===self.id;
    const label=(me?'Change bear · ':'Meet ')+name+' #'+number;
    return '<button data-friend-id="'+r.id+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+me+'">'+
      '<span class="face"></span>'+name+'</button>';
  }).join('');
  for(const [i,el] of [...$('cast').querySelectorAll('.face')].entries()){
    el.style.backgroundImage='url('+album.take(visit.rows[i].bear)+')';
    el.style.backgroundSize='cover';el.style.backgroundPosition='center';
  }
  const artists=$('company').querySelector('[data-team=artists]');
  if(artists)artists.hidden=true;
}
function visitUpdate({first:arrived,switched,me}){
  if(arrived||switched){
    const ids=members.slice(),slot=ids.indexOf(me.bear);
    if(slot>=0)ids[slot]=ids[player];
    ids[player]=me.bear;
    changeCompany(ids);
    if(switched&&['bears','printView'].includes(mode))exit();
    studyView=null;first=false;updateView();
    if(arrived){
      sound.stop();currentLine='';
      if(me.id!=='host')meetFriend('host',true);
    }
  }
  patrons?.reserve(members,visit.rows);
  partyFaces();
  if(mode==='bears')album.refresh();
  if(pose?.preview)previewStatus();
}
async function meetFriend(id,arrival=false){
  if(!visit?.active)return;
  if(id===visit.mine().id)return bearBook();
  const target=visit.rows.find(r=>r.id===id);
  if(!target)return;
  if(!arrival)exit();
  if(wing!==target.wing){
    if(target.wing===ARCADE)await enterArcade(bayFor(target));
    else if(target.wing===SALON)await enterSalon();
    else if(target.wing<0)home();
    else await travel(target.wing);
  }
  if(!visit.active||target.wing!==wing)return;
  const row=visit.rows.find(r=>r.id===id);
  if(!row||row.wing!==wing)return;
  // Try both sides of the host and avoid piling up at doors or paintings.
  const others=visit.others().filter(g=>g.wing===wing);
  const actor=actors[player],p=actor.root.position;
  let best=-1;
  const spots=[[-1.4,-.45],[1.4,-.45],[0,-1.7],[-1.5,-1.95],[1.5,-1.95],[0,1.65],[-1.3,1.4],[1.3,1.4]];
  const seat=arrival?Math.max(0,visit.rows.findIndex(r=>r.id===visit.mine().id)-1):0;
  for(let k=0;k<spots.length;k++){
    const [dx,dz]=spots[(k+seat)%spots.length];
    const q=new V(row.x+dx,0,row.z+dz);constrain(q);
    if(wing===ARCADE&&(bayFor(row)!==bayFor(q)||!arcadeSight(row,q)))continue;
    const gap=Math.min(...others.map(o=>separation(q,o)));
    if(gap>best){best=gap;p.copy(q)}
    if(gap>1.14)break;
  }
  actor.root.rotation.y=Math.atan2(row.x-p.x,row.z-p.z);
  actor.speed=0;studyView=null;autowalk=null;first=false;
  // Frame the pair from an open side. Keep the camera steady when a friend
  // walks away, then ease back to our usual view as we start moving.
  const mid=new V((p.x+row.x)*.5,0,(p.z+row.z)*.5);
  constrain(mid,.1);
  let score=-Infinity;
  for(let i=0;i<16;i++){
    const angle=i*pi/8,x=Math.sin(angle),z=Math.cos(angle);
    const width=Math.abs((p.x-row.x)*z-(p.z-row.z)*x);
    const value=boom(mid,x,z,3.9)+width+z*.16;
    if(value>score){score=value;yaw=angle}
  }
  meetView={id,mid,weight:1,yaw};
  pitch=-.09;range=targetDistance=3.9;updateView();
  if(wing===ARCADE)schedule(true);
  visit.move(walkState());
}
function syncWalk(dt){
  visit.move(walkState());
  const privateView=pose||observer||cinema||mode==='photo'||mode==='duet';
  if(!privateView)actors.forEach((a,i)=>{if(i!==player)a.root.visible=false});
  remote.step({frames:room.frames,guests:visit.others(),scene,wing,camera,dt,elapsed,show:!privateView&&showVisitors(),
    shadow:actors[player].shadow,host:'host'});
}
function soloAgain(){
  remote.clear();meetView=null;
  if(pose?.preview)previewStatus();
  if(mode==='bears'||mode==='duet'||observer)exit();
  castButtons();schedule(true);
}

function bearBook(){
  if(emerge)return;
  $('toast').style.display='none';
  openPanel('bears',album.markup(closeButton));
  album.show(overlay.firstElementChild,members,bearMode?player:-1,visit?.active?visit:null);
}
function playBear(id,meet=false){
  if(!bears[id]||emerge)return;
  if(visit?.active)return visit.choose(id);
  exit();studyView=null;
  if(meet&&!bearMode&&members[player]===id)player=(player+1)%6;
  const choice=assign(members,player,id,meet);
  changeCompany(choice.members);
  switchTo(choice.player);
  first=false;updateView();
  const root=actors[player].root;
  root.rotation.y=yaw-.27;
  if(meet&&choice.slot!==player){
    episode=chats.findIndex(([a,b])=>[a,b].includes(player)&&[a,b].includes(choice.slot));
    flash=0;world.style.filter='';stories();
  }
}
function nextTeam(){
  exit();studyView=null;
  groupStart=(groupStart+6)%bears.length;
  changeCompany(party(bears.length,groupStart));switchTo(0);
  first=false;updateView();actors[player].root.rotation.y=yaw-.25;
}
function disposeDrawing(){
  album?.close();
  replay?.dispose();replay=null;storedPanel=null;
}
let guestSalon=null;
function atEntrance(){
  exit();
  const distance=clamp(3.5/camera.aspect,6.72,7.36);
  standAt(threshold.x,-distance,pi,-Math.atan(.98/distance));
  updateBay();flash=.15;
}
// Entering the salon is always free. Only the separate exhibit form
// can request a wallet. Leave room to walk away when the visitor returns.
function throughDoor(){
  if(mode||emerge)return;
  if(actors[player].root.position.z> -2)standAt(threshold.x,-2.5,pi,-.08);
  enterGuest();
}
function enterGuest(){
  if(__PAGES__&&!mode&&!emerge){
    const exclude=[...(bearMode?members:[]),...(visit?.rows??[]).map(r=>r.bear)];
    guestSalon=openGuest({openPanel,exit,bears,exclude});
  }
}
function openPanel(type,html){
  if(guestSalon){guestSalon.dispose();guestSalon=null}
  reaction.stop();
  disposeDrawing();
  still=false;mode=type;overlay.className=type;overlay.innerHTML=html;overlay.hidden=false;hud.hidden=true;
  keys.clear();stick.set(0,0);autowalk=null;sound.stop();
  musicState();overlay.scrollTop=0;fillFaces(overlay);
  overlay.querySelector('button')?.focus({preventScroll:true});
}
function exit(){
  if(guestSalon){guestSalon.dispose();guestSalon=null}
  reaction.stop();
  pose?.preview?.dispose();
  disposeDrawing();
  if(camera.view?.enabled)camera.clearViewOffset();
  if(photoRestore){
    actors.forEach((a,i)=>{a.root.position.copy(photoRestore[i].p);a.root.rotation.y=photoRestore[i].r});
    photoRestore=null;
  }
  if(cinema&&studyView==='wall')recitalSpot('wall');
  cinema=null;observer=null;pose=null;mode='';hud.hidden=false;overlay.hidden=true;overlay.innerHTML='';
  musicState();sound.stop();currentLine='';nearest=null;$('interact').hidden=true;
  visit?.cancel();
}
function help(){
  openPanel('help','<section class="panel">'+closeButton+'<div class="caps">Marina Bay Gallery</div><h2>How to play</h2>'+
    '<p>Explore as a bear or an artist. Find all six portraits to unlock a group photo.</p>'+
    (__PAGES__?'<p><a href="https://phantabear.com/prints.php" target="_blank" rel="noopener noreferrer">Browse photos and find your original PNG ↗</a></p>':'')+
    '<div class="guide"><b>Move</b><span>W A S D, arrow keys, or the touch stick. Hold Shift to run. Click the floor to walk.</span>'+
    (visit?'<b>Friends</b><span>Create a room and copy its link. Use K to change bears. Select a friend’s face to meet them.</span>':'')+
    '<b>Look</b><span>Drag to turn. Scroll to zoom. On mobile, tap Fit view to reset the camera and page zoom. Press V for first person or F for fullscreen.</span>'+
    '<b>Explore</b><span>Click a picture or artist, or move close and press E. Each drawing starts on blank paper. Choose a numbered step to watch just that part.</span>'+
    '<b>Switch</b><span>Pick a face or press 1–6. Try a different artist at the same portrait.</span>'+
    '<b>Bears</b><span>K opens the bear album. Choose Play or Talk. N switches to the next bear. Tap the star beside the camera or press X to show off your accessory. Face a lightbox and tap Point or press Z. Artists restores the six friends.</span>'+
    '<b>Portrait</b><span>Press P, then drag to orbit. Zoom in or turn towards the window. Sora has a second outfit.</span>'+
    (fullHouse?'<b>Lightboxes</b><span>Press L to see all '+hangingCount+' lightboxes. Walk through the arches, tap Map or use [ and ] to change rooms. Approach a sofa or stool and press E for the view from that seat. Drag to look around. Move or press E to return.</span>':'')+
    '<b>Music</b><span>Select a recording or the three-piece piano playlist. Music or U opens the player. Shine switches between polished and matte glass. Visitors study prints quietly.</span>'+
    '<b>Listen</b><span>Press M for voices, C for two-person scenes, B for your sketchbook or Esc to return.</span>'+
    '<b>Galleries</b><span>Press G to explore 48 more works. Walk straight through the arches to visit each hall.</span>'+
    '<b>Recital</b><span>J opens the Jay Chou tribute. Press T for the light show or J again for prints. Use [ and ] to change frames, or Home for the lobby.</span></div>'+
    '<div class="actionbar">'+action('close','Back to gallery')+action('home','Return to entrance','secondary')+'</div></section>');
}
function directory(){
  openPanel('map',exhibitionMap(wing,closeButton,action,svg,feature));
}
function locationLabel(){
  $('location').textContent=wing<0?'MARINA BAY GALLERY':wing===SALON?'JAY CHOU TRIBUTE':wing===ARCADE?'GRAND LIGHTBOX HALL':halls[wing];
  $('pointArt').hidden=!inTribute()||!actors[player].point;
  salonControls(inTribute(),wing===ARCADE);bay=-1;musicState();
}
function moveTo(next,number){
  if(patrons&&next.scene!==scene){
    patrons.dispose();patrons=null;visitors=null;
  }
  studyView=null;meetView=null;wing=number;
  scene=next.scene;room=next.room;
  locationLabel();
  // Update the reflection probe before moving the artists into the room.
  if(actors[0].root.parent!==scene){
    studio.useRoom(scene,room,stageZ());
    for(const a of actors)scene.add(a.root,a.shadow);
    room.setCasters(actors);
  }
}
function standAt(x,z,heading,tilt,eyes=true){
  const root=actors[player].root;
  root.position.set(x,0,z);constrain(root.position);root.rotation.y=heading+pi;
  meetView=null;yaw=heading;pitch=tilt;first=eyes;range=targetDistance=3.75;updateView();
  autowalk=null;keys.clear();stick.set(0,0);nearest=null;
  studyView=null;$('interact').hidden=true;
}
function recitalSpot(view){
  if(view==='wall'){
    const fov=clamp(58+Math.max(0,1.45-camera.aspect)*18,54,79);
    const distance=clamp(6.2/(camera.aspect*Math.tan(fov*pi/360)),8.6,17.58);
    standAt(0,9.78-distance,pi,-Math.atan(1.91/distance));
    studyView='wall';
  }else if(view==='stage'){standAt(-1.58,-4.98,-.216,-.172);studyView='piano'}
  else standAt(Math.min(1.26,camera.aspect*.93),5.86,0,-.15,false);
}
function updateBay(){
  const next=bayFor(actors[player].root.position);
  if(next===bay)return;
  bay=next;
  $('location').textContent=salons[bay].name.toUpperCase();
  $('pageLabel').textContent=(bay+1)+' / '+bays;
}
async function enterArcade(index=0,print=-1){
  if(!fullHouse)return;
  if(!arcade){
    openPanel('building','<div class="panel"><div class="caps">'+bays+' salons · '+hangingCount+' lightboxes</div><h2>Lighting the gallery…</h2></div>');
    await frame();
    try{
      const hall=new T.Scene(),space=makeArcade(hall),lounge=furnishSalons(hall);
      const pictures=await fillArcade(hall),door=__PAGES__?velvetDoor(hall):null;
      arcade={scene:hall,room:{...space,seats:lounge.seats,frames:pictures.frames,step(time,dt){
        door?.step(time,dt,camera.position,actors[player].root.position);
        lounge.step(time,camera);space.step(time,dt,camera);pictures.step(time,camera);
      }}};
    }catch(error){
      console.error(error);exit();notify('Could not open the lightbox hall. Please retry.');return;
    }
  }
  exit();
  if(wing!==ARCADE)moveTo(arcade,ARCADE);
  if(print>=0)facePrint(room.frames[print]);
  else {
    const start=bayEntry(index);
    standAt(start.x,start.z,0,-.12,false);
  }
  updateBay();schedule(true);flash=.22;
}
async function enterSalon(view='entry'){
  openPanel('building','<div class="panel"><div class="caps">Jay Chou · Fan tribute</div><h2>Hanging the prints…</h2></div>');
  await frame();
  try{
    if(!salon){
      const hall=new T.Scene(),space=makeSalon(hall);
      await fillSalon(hall,space);
      salon={scene:hall,room:space};
    }
    exit();moveTo(salon,SALON);recitalSpot(view==='show'?'entry':view);schedule(true);flash=.28;
    if(view==='show')trip('show');
  }catch(error){console.error(error);home();notify('The exhibition could not load. Try opening the file in Chrome.')}
}
function inspect(i,wall=false,announce=true){
  showPrint(i,openPanel,closeButton,wall);
  reaction.show(announce);
}
function openCollection(){
  $('toast').style.display='none';browse(openPanel,closeButton,overlay,true);
}
async function toFrame(){
  const id=currentPrint();
  const f=wing===ARCADE?room.frames[id]:await locate(room);
  if(mode!=='printView'||id!==currentPrint()||!f)return;
  exit();facePrint(f);
  if(wing===ARCADE){updateBay();schedule(true)}
}
function facePrint(f){
  const hall=wing===ARCADE;
  const p=f.point.clone().addScaledVector(f.normal,hall?Math.min(7.3,Math.max(4.15,2.66/camera.aspect)):Math.max(3.45,2.03/camera.aspect));
  const tilt=hall?-Math.atan2(f.point.y-1.5,p.distanceTo(f.point)):-.105;
  standAt(p.x,p.z,Math.atan2(f.normal.x,f.normal.z),tilt);
  studyView='side';
}
async function turnPage(delta){
  if(wing===ARCADE)return enterArcade(bay+delta);
  if(await changeFrames(room,delta)&&wing===SALON){
    nearest=null;$('interact').hidden=true;
    if(studyView==='wall'&&!mode)recitalSpot('entry');
  }
}
function salonMap(){
  // North is up, matching the view on arrival. Names match the door signs.
  const tiles=mapOrder.map(i=>{
    const {color,name,first,count}=salons[i];
    return `<button data-cmd="salon-${i}" aria-current="${i===bay}" style="--ink:#${color.toString(16).padStart(6,'0')}">
      <span>${String(i+1).padStart(2,'0')}</span><strong>${name}</strong><small>${i===bay?'You are here':(first+1)+' – '+(first+count)}</small></button>`;
  }).join('');
  const {ids,current,pages,start}=volume;
  // New volumes open independently, so a visitor can keep a Friends session.
  const link=(i,title)=>i>0&&i<=pages?`<a href="?volume=${i}#lightboxes" target="_blank" rel="noopener noreferrer">${title} ↗</a>`:'';
  const volumes=pages>1?`<nav class="volumeList">${link(current-1,'Previous')}<span>Volume ${current} / ${pages}</span>${link(current+1,'Next')}</nav>`:'';
  const entrance=__PAGES__?'<button class="velvetLink" data-cmd="door">VVIP entrance · Sakura Court</button>':'';
  const newWorks=ids.length?`<button class="seeArrival" data-cmd="collect-${printCount}">View ${start?'arrivals':'new arrivals'} · #${ids[0]}${ids.length>1?' + '+(ids.length-1):''}</button>`:'';
  openPanel('salonMap','<section class="panel roomPlan">'+closeButton+
    '<div class="caps">'+hangingCount+' lightboxes · '+bays+' rooms</div><h2>Choose a salon</h2>'+
    volumes+newWorks+entrance+'<div class="salonGrid">'+tiles+'</div></section>');
}
function trip(cmd){
  if(mode||emerge)return;
  if(cmd==='arcade')return enterArcade();
  if(!inTribute())return enterSalon();
  if(wing===ARCADE){
    if(cmd==='map')return salonMap();
    if(cmd==='entry')return enterArcade(bay);
    if(['stage','wall','show','theatre'].includes(cmd))return enterSalon(cmd);
  }
  if(cmd==='shine'){
    glassFinish.value=1-glassFinish.value;
    document.querySelector('[data-trip=shine]').setAttribute('aria-pressed',String(!!glassFinish.value));
    notify(glassFinish.value?'Polished glass':'Matte glass');
    return;
  }
  if(cmd==='music'){
    $('toast').style.display='none';
    music.open(openPanel,closeButton);
    return;
  }
  if(cmd==='show'){
    $('toast').style.display='none';flash=0;world.style.filter='';
    cinema=openShow(room,openPanel,overlay,svg,closeButton);
    return;
  }
  if(cmd==='list')return openCollection();
  if(cmd==='back'||cmd==='forward')return turnPage(cmd==='back'?-1:1);
  recitalSpot(cmd);
}
async function travel(to){
  if(!promenade){
    openPanel('building','<div class="panel"><h2>Opening the grand promenade…</h2></div>');
    await frame();
    const hall=new T.Scene();
    const key=new T.DirectionalLight(0xffecd4,1.65);key.position.set(-3,6,-2);
    hall.add(key,new T.HemisphereLight(0xfff8f0,0xddd9ea,1.85));
    try{promenade={scene:hall,room:await makePromenade(hall,works)}}
    catch(error){console.error(error);exit();notify('Could not open the promenade. Reload to try again.');return}
  }
  exit();moveTo(promenade,to);
  const stop=stops[to],root=actors[player].root;
  root.position.set(stop.x,0,stop.z);root.rotation.y=pi;
  yaw=stop.yaw;pitch=.08;range=targetDistance=3.75;first=false;updateView();
  schedule(true);flash=.31;
}
function stories(){
  photoRestore=actors.map(a=>({p:a.root.position.clone(),r:a.root.rotation.y}));
  const playlist=chats.map(([a,b],k)=>'<option value="'+k+'">'+(k+1)+' · '+actorName(a)+' &amp; '+actorName(b)+'</option>').join('');
  const join=bearMode?'<button id="joinChat" data-cmd="joinChat"></button>':'';
  openPanel('duet',closeButton+join+'<section class="cinema"><label class="playlist"><span class="caps" id="episode"></span>'+
    '<select id="chooseScene" aria-label="Choose a conversation">'+playlist+'</select></label>'+
    '<div id="quote" aria-live="polite"></div><div class="sceneActions">'+
    action('prevScene','Previous','secondary')+action('replay','Replay','secondary')+
    action('volume','Voices on','secondary')+action('nextScene','Next','secondary')+'</div></section>');
  $('toast').style.display='none';
  $('chooseScene').onchange=e=>beginScene(Number(e.target.value)-episode);
  sound.toggle(true);sound.update();beginScene(0);
}
function beginScene(delta){
  episode=(episode+delta+chats.length)%chats.length;
  const [left,right]=chats[episode];
  $('chooseScene').value=episode;
  if(bearMode){
    const guest=left===player?right:left;
    $('joinChat').textContent='Talk to '+actorName(guest);
    $('joinChat').dataset.guest=guest;
  }
  $('episode').textContent='Scene '+(episode+1)+' / '+chats.length+'   ·   '+badgeName(left)+' & '+badgeName(right);
  for(const [k,id] of [left,right].entries()){
    const root=actors[id].root;
    const distance=bearMode?.59:.46;
    root.position.set(k?distance:-distance,0,stageZ());
    root.rotation.y=(k?-1:1)*(bearMode?.73:1.007);
  }
  speakTurn(0);
}
function speakTurn(index){
  turnIndex=index;
  const row=chats[episode],speaker=row[index%2],line=row[index+2];
  $('quote').innerHTML='<b>'+actorName(speaker)+'</b> '+line;
  sound.say(speaker,line,bearMode?row[6+index]:4*episode+index,row[1-index%2]);
}
function duetCamera(){
  const [a,b]=chats[episode];
  actors.forEach((actor,i)=>actor.root.visible=i===a||i===b);
  if(bearMode){
    const d=Math.max(2.17,3.23/camera.aspect);
    camera.position.set(.08*Math.sin(elapsed*.64),1.32,stageZ()+d);
    camera.lookAt(0,1.29-.047*d,stageZ());return 42;
  }
  const height=(actors[a].height+actors[b].height)*.5-.19;
  const distance=Math.max(1.47,2.06/camera.aspect);
  camera.position.set(.095*Math.sin(elapsed*.58),height-.013,stageZ()+distance);
  camera.lookAt(0,height-.135*distance,stageZ());
  return 40;
}
function journal(){
  let cards='';
  names.forEach((name,i)=>{
    cards+='<button data-cmd="work'+i+'"><img alt="" src="'+art[i]+'"><span class="mark">'+(seen.has(i)?'✓':'0'+(i+1))+'</span>'+name+'<small>'+titles[i]+'</small></button>';
  });
  openPanel('book','<section class="panel">'+closeButton+'<div class="caps">'+seen.size+' of 6 portraits found</div><h2>Sketchbook</h2><p>'+
    (seen.size===6?'Everyone’s here. Gather the artists by the window.':'Choose a portrait to visit its frame. Find all six to take a group photo.')+
    '</p><div class="grid">'+cards+'</div><div class="actionbar">'+(seen.size===6?action('photo','Group photo '+svg('camera')):'')+action('pencils','Visit the pencil studies','secondary')+'</div></section>');
}
function print(i,sketch){
  if(!sketch)return '<img alt="'+titles[i]+'" src="'+art[i]+'">';
  return '<span class="study" role="img" aria-label="'+names[i]+' in graphite" style="background-image:url('+art[7]+');background-position:'+(i%3)*50+'% '+Math.floor(i/3)*100+'%"></span>';
}
function showArt(i,sketch=false){
  clearTimeout(toastTimer);$('toast').style.display='none';
  if(wing===ARCADE)return inspect(i,true);
  if(wing===SALON)return inspect(slotIndex(i),true);
  painting={i,sketch};
  if(wing>=0){
    const message=discover(i);
    openPanel('art',renderArt(i,false,action,closeButton,svg));
    replay=mountDrawing(overlay.firstElementChild,12+i,works[i].url);
    if(message)notify(message);
    return;
  }
  record(i);
  openPanel('art','<section class="panel artpanel">'+closeButton+'<button class="print" title="Enlarge artwork" data-cmd="zoom">'+print(i,sketch)+'</button><div class="arttext">'+
    '<div class="caps">No. 0'+(i+1)+' &nbsp; / &nbsp; '+(sketch?'Graphite study':'Watercolour')+'</div><h2>'+titles[i]+'</h2><p>'+names[i]+' &nbsp;·&nbsp; '+roles[i]+'</p>'+
    '<div class="quote"><b>'+actorName(player)+'</b>“'+reactions[player][i]+'”</div><div class="actionbar">'+action('emerge','Bring '+names[i]+' to life '+svg('arrow'))+
    action('flip',sketch?'See in colour':'Pencil study','secondary')+action('zoom','Enlarge','secondary')+'</div></div></section>');
  replay=mountDrawing(overlay.firstElementChild,(sketch?6:0)+i,sketch?art[7]:art[i]);
  sound.say(player,reactions[player][i],127+player*13+i);
}
function zoomArt(){
  replay.pause();sound.stop();
  storedPanel=overlay.firstElementChild;
  mode=overlay.className='zoom';
  overlay.innerHTML=wing>=0?renderArt(painting.i,true,action,closeButton,svg):closeButton+print(painting.i,painting.sketch);
  overlay.querySelector('button').focus({preventScroll:true});
}
function returnToArt(){
  mode=overlay.className='art';overlay.replaceChildren(storedPanel);
  storedPanel.querySelector('.print').focus({preventScroll:true});
  storedPanel=null;replay.resume();
}
function visitArtwork(i){
  if(wing>=0)home();else exit();
  const f=i===-1?room.frames.find(f=>f.sketch&&f.i===1):room.frames.find(f=>!f.sketch&&f.i===i);
  const dest=f.point.clone().addScaledVector(f.normal,i===-1?3.43:2.24);dest.y=0;
  constrain(dest);actors[player].root.position.copy(dest);
  yaw=Math.atan2(f.normal.x,f.normal.z);pitch=-.17;first=true;updateView();
  if(i!==-1)showArt(i,false);
  else notify('Select a pencil drawing, then choose See in colour');
}
function switchTo(i,fromArt=false){
  if(visit?.active){
    if(fromArt)return notify('Leave the room to play as an artist.');
    const guest=visit.rows[i];
    if(guest)meetFriend(guest.id);
    return;
  }
  if(emerge)return;
  exit();studyView=null;
  if(fromArt&&bearMode)changeCompany(null);
  if(bearMode&&first){first=false;pitch=.065;range=targetDistance=3.75;updateView()}
  const old=actors[player].root, next=actors[i].root;
  const p=old.position.clone(),angle=old.rotation.y;
  old.position.copy(next.position);old.rotation.y=next.rotation.y;
  next.position.copy(p);next.rotation.y=angle;
  for(const a of actors)a.root.visible=true;
  player=i;refreshCast();flash=bearMode?.16:.47;autowalk=null;
  if(fromArt){
    const f=room.frames.find(f=>f.i===i&&!f.sketch);
    const dest=f.point.clone().addScaledVector(f.normal,1.25);dest.y=0;
    constrain(dest);
    next.position.copy(f.point).addScaledVector(f.normal,-.34);next.position.y=1.08;
    next.rotation.y=Math.atan2(f.normal.x,f.normal.z);
    yaw=next.rotation.y;pitch=.095;first=false;range=targetDistance=3.5;
    emerge={from:next.position.clone(),to:dest,t:0,reveal:releasePortrait(scene,f,i)};
    updateView();
  }
  schedule(false);
  notify('Playing as '+badgeName(i)+'  ·  '+(bearMode?bearAt(i).style[1]:roles[i]));
}
function talk(i,branch=-1,stage=0){
  if(i===player)return;
  if(bearMode&&stage===0)sound.toggle(true);
  const data=bearMode?bearTalk(i):scenes[i],pick=data.choices[branch];
  const entry=stage===1?pick.reply:stage===2?pick.end:data.open;
  const [line,cue]=bearMode?entry:[entry.replace('{name}, ','').replace(', {name}','').replace(/^\w/,c=>c.toUpperCase()),120+i*13+(stage===0?0:branch*2+stage)];
  focusId=i;
  const actions=stage===0?'<div class="choices">'+data.choices.map((c,k)=>action('pick'+k,c.label+svg('arrow'),'choice')).join('')+'</div>':
    '<div class="actionbar">'+(stage===1?action('end'+branch,'Continue '+svg('arrow')):action('close','See you around')+action('again','Ask something else','secondary'))+'</div>';
  openPanel('chat','<section class="panel">'+closeButton+'<div class="dialogrow">'+face(i)+'<div><div class="caps">'+role(i)+' &nbsp; · &nbsp; Talking to '+actorName(player)+'</div><h2>'+actorName(i)+'<button id="chatVoice" class="round" data-cmd="volume">'+svg('speak')+'</button></h2></div></div><p>'+line+'</p>'+actions+'</section>');
  sound.update();
  sound.say(i,line,cue);
  const a=actors[i],p=a.root.position;
  if(!observer){
    const towards=actors[player].root.position.clone().sub(p);
    towards.y=0;
    if(towards.length()<.1)towards.z=1;
    towards.normalize();
    const cam=p.clone().addScaledVector(towards,bearMode?Math.max(1.82,1.2/camera.aspect):1.19);
    constrain(cam,.22);
    cam.y=bearMode?1.35:a.height-.149;
    observer={cam,at:new V(p.x,bearMode?1.31:a.height-.392,p.z)};
    frameDialogue();
    a.root.rotation.y=Math.atan2(cam.x-p.x,cam.z-p.z);
  }
}
function frameDialogue(){
  // On landscape phones the conversation sits beside the speaker.
  const split=innerHeight<=600 && innerWidth/innerHeight>=1.25;
  const x=split ? .223:0;
  const y=split ? (bearMode?0:-.125) : bearMode?
    .5-clamp(overlay.querySelector('.panel').getBoundingClientRect().top/innerHeight,.25,.96)/2:
    innerWidth<520 ? .088:clamp((880-innerHeight)*.00039,0,.083);
  camera.setViewOffset(innerWidth,innerHeight,x*innerWidth,y*innerHeight,innerWidth,innerHeight);
}
function portrait(){
  photoRestore=actors.map(a=>({p:a.root.position.clone(),r:a.root.rotation.y}));
  pose={id:player,z:stageZ(),theta:-.15,tilt:.025,lit:true,zoom:bearMode?12:22,bears:bearMode?members.map((_,i)=>badgeName(i)):null};
  openPanel('portrait',portraitControls(closeButton,svg));
  syncStudio(overlay,pose,spring);
  $('lens').oninput=()=>pose.zoom=Number($('lens').value);
  $('toast').style.display='none';
}
// Previewing a number must never move the caller or claim a guest's seat.
// One temporary rig shares the portrait camera and the room light probe.
function previewStatus(){
  const button=$('wearPreview'),taken=!!visit?.taken(pose.id);
  button.disabled=taken;button.textContent=taken?'In use':'Play as '+bears[pose.id].name;
  overlay.querySelector('.studioName small').textContent='3D companion · '+(pose.id+1)+' / '+bears.length;
}
function loadPreview(id){
  pose.preview?.dispose();
  pose.id=id;pose.preview=makeBear(bears[id],studio);
  const reference=$('printReference');
  if(reference){
    reference.src=printImage(id);
    reference.alt='Original artwork #'+bears[id].number;
  }
  syncStudio(overlay,pose,spring);previewStatus();
}
function previewBear(){
  pose={id:0,z:stageZ(),theta:-.325,tilt:.055,lit:true,zoom:9,
    bears:bears.map(b=>b.name+' #'+b.number)};
  openPanel('portrait',portraitControls(closeButton,svg));
  if(bears[currentPrint()].traits){
    const label=overlay.querySelector('.studioName');
    const card=document.createElement('details');
    card.className='referenceCard';
    card.open=innerWidth>=840&&innerHeight>=540;
    card.innerHTML='<summary>Original print</summary><img id="printReference" draggable="false" alt="">';
    const flourish=document.createElement('button');
    flourish.className='showProp';flourish.dataset.cmd='flourish';
    flourish.textContent='Show off';flourish.title='Show off the accessory (X)';
    label.append(card,flourish);
  }
  const play=overlay.querySelector('[data-cmd=save]');
  play.id='wearPreview';play.dataset.cmd='wearPreview';play.removeAttribute('aria-label');
  overlay.querySelector('[data-cmd=prev]').setAttribute('aria-label','Previous bear');
  overlay.querySelector('[data-cmd=next]').setAttribute('aria-label','Next bear');
  $('lens').oninput=()=>pose.zoom=Number($('lens').value);
  $('toast').style.display='none';
  loadPreview(currentPrint());
}
function backToPrint(){exit();inspect(currentPrint(),false,false)}
function changeOutfit(){
  // Swap the render rig only. Keep the movement, interaction and social state.
  const a=actors[4];
  if(!alternate)alternate=makeActor(4,studio,true);
  const {root,update,height,headPoint}=a;
  alternate.root.position.copy(root.position);
  alternate.root.rotation.copy(root.rotation);
  scene.remove(root);
  Object.assign(a,alternate);alternate={root,update,height,headPoint};
  spring=!spring;
  scene.add(a.root);
  room.setCasters(actors);
}
function portraitAction(cmd){
  if(pose.preview){
    if(cmd==='flourish')return pose.preview.flourish(elapsed);
    if(cmd==='wearPreview'){
      const id=pose.id;
      exit();return playBear(id);
    }
    if(cmd==='prev'||cmd==='next')return loadPreview((pose.id+(cmd==='prev'?-1:1)+bears.length)%bears.length);
  }
  if(cmd==='save')return save();
  if(cmd==='prev'||cmd==='next')pose.id=(pose.id+(cmd==='prev'?5:1))%6;
  if(cmd==='light'){
    pose.lit=!pose.lit;
    if(pose.bears)pose.theta=0;
  }
  if(!bearMode&&cmd==='outfit'&&pose.id===4)changeOutfit();
  syncStudio(overlay,pose,spring);
}
function draw(){
  if(mode==='duet')studio.shoot(camera,actors[chats[episode][0]],.28,actors[chats[episode][1]]);
  else if(pose||observer)studio.shoot(camera,pose?.preview??actors[pose?pose.id:focusId],pose?pose.zoom/100:0);
  else renderer.render(scene,camera);
}
function groupPhoto(){
  if(wing>=0)home();
  photoRestore=actors.map(a=>({p:a.root.position.clone(),r:a.root.rotation.y}));
  openPanel('photo','<div class="actionbar">'+action('save','Save photo '+svg('camera'))+action('close','Back to gallery','secondary')+'</div>');
}
function save(){
  const out=document.createElement('a');
  look();draw();
  out.href=world.toDataURL('image/png');
  out.download='Paperlight — '+(pose?badgeName(pose.id):'All six of us')+'.png';
  out.click();notify(pose?'Portrait captured':'Group photo captured');
}
function updateView(){
  $('view').querySelector('span').textContent=first?'Third person':'First person';
}
function changeView(){
  studyView=null;first=!first;pitch=first?0:.125;updateView();notify(first?'First person':'Third person');
}
function home(){
  exit();moveTo(lobby,-1);$('toast').style.display='none';yaw=0;pitch=.125;first=false;updateView();range=targetDistance=3.75;
  const root=actors[player].root;root.position.set(start.x,0,start.z);root.rotation.y=pi;
  schedule(true);
}
overlay.addEventListener('click',e=>{
  if(e.target.closest('a[href]'))return;
  const cmd=e.target.closest('[data-cmd]')?.dataset.cmd;
  if(mode==='building')return;
  if(mode==='printZoom')return inspect(currentPrint(),false,false);
  if(mode==='zoom'){returnToArt();return}
  if(cmd==='close'&&pose?.preview)return backToPrint();
  if(cmd==='close'||(e.target===overlay&&mode!=='photo'))return exit();
  if(!cmd)return;
  if(cinema)return cinema.command(cmd);
  if(pose)return portraitAction(cmd);
  if(cmd==='joinChat'){
    const guest=Number($('joinChat').dataset.guest);
    exit();return talk(guest);
  }
  if(cmd==='newTeam')return nextTeam();
  if(cmd==='portraitBear'){exit();return portrait()}
  if(cmd.startsWith('wear-'))return playBear(+cmd.slice(5));
  if(cmd.startsWith('meet-'))return playBear(+cmd.slice(5),true);
  if(cmd==='printPlay')return reaction.play();
  if(cmd==='printMute')return reaction.toggle();
  if(cmd==='previewBear')return previewBear();
  if(cmd==='buddy')return playBear(currentPrint());
  if(cmd==='salon')return enterSalon();
  if(cmd?.startsWith('salon-'))return enterArcade(Number(cmd.slice(6)));
  if(__PAGES__&&cmd==='door'&&wing===ARCADE)return atEntrance();
  if(cmd==='findBox')return enterArcade(0,currentPrint());
  if(cmd==='locate')return toFrame();
  if(cmd==='shelves')return browse(openPanel,closeButton,overlay);
  if(cmd==='magnify')return openPanel('printZoom',closeButton+zoomPrint());
  if(cmd.startsWith('collect-'))return inspect(Number(cmd.slice(8)),mode==='salonMap');
  if(cmd==='older'||cmd==='newer')return inspect(offsetPrint(cmd==='older'?-1:1));
  if(cmd==='home'||cmd==='lobby')return home();
  if(cmd.startsWith('warp')||cmd==='tour')return travel(cmd==='tour'?0:+cmd.at(-1));
  if(cmd==='artNext'||cmd==='artPrev'){
    const index=(painting.i+(cmd==='artPrev'?47:1))%48;
    if(works[index].bay!==wing)travel(works[index].bay);
    return showArt(index);
  }
  if(cmd==='replay')return beginScene(0);
  if(cmd==='prevScene'||cmd==='nextScene')return beginScene(cmd==='prevScene'?-1:1);
  if(cmd==='volume')return sound.toggle(false,true);
  if(cmd==='photo')groupPhoto();
  if(cmd==='save')save();
  if(cmd==='pencils')visitArtwork(-1);
  if(cmd.startsWith('work'))visitArtwork(+cmd.at(-1));
  if(cmd.startsWith('pick'))talk(focusId,+cmd.at(-1),1);
  if(cmd.startsWith('end'))talk(focusId,+cmd.at(-1),2);
  if(cmd==='again')talk(focusId);
  if(cmd==='flip')showArt(painting.i,!painting.sketch);
  if(cmd==='zoom')zoomArt();
  if(cmd==='emerge')switchTo(painting.i,true);
});
const separation=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
const distToPlayer=i=>separation(actors[i].root.position,actors[player].root.position);
function schedule(reset=false) {
  if(inTribute()){
    plan=[];currentLine='';sound.stop();
    if(!visitors||(reset&&wing!==ARCADE))visitors=wing===ARCADE?makeArcadeRoutes(room.frames,bears.length):makeVisitorRoutes(room.frames,printCount,fullHouse);
    if(fullHouse){
      patrons??=galleryGuests(scene,studio,bears,actors[player].shadow,visitors.count-(wing===ARCADE?0:5),audience,wing===ARCADE);
      patrons.reserve(members,visit?.rows??[]);
    }
    visitors.place(galleryCast(),gallerySeat());
    return;
  }
  seats=socialPlan(player,round);
  const pass=Math.floor(round/10)%2;
  plan=[0,2].map(j=>{
    const pair=[seats[j],seats[j+1]];
    const rows=chats.filter(([a,b])=>pair.includes(a)&&pair.includes(b));
    return rows[pass%rows.length];
  });
  social=reset?5:0;currentLine='';
  seats.forEach((i,k)=>{
    const actor=actors[i];
    const [x,z]=stations[k];
    actor.goal=new V(x,0,z+(wing<0?0:stageZ()+.34));
    if(reset)actor.root.position.copy(actor.goal);
  });
  if(reset)seats.forEach((i,k)=>{
    const a=actors[i].root,b=k===4?actors[player].root:actors[seats[k^1]].root;
    a.rotation.y=Math.atan2(b.position.x-a.position.x,b.position.z-a.position.z)*.86;
  });
}
function movePlayer(dt) {
  const a=actors[player],p=a.root.position;
  if(emerge){
    emerge.t+=dt;
    emerge.reveal(emerge.t);
    const k=clamp((emerge.t-.10)/1.19,0,1);
    p.lerpVectors(emerge.from,emerge.to,1-(1-k)**2);
    p.y=emerge.from.y*(1-k*k)+.15*Math.sin(k*pi);
    if(emerge.t>=1.29)emerge=null;
    return;
  }
  const held=(...codes)=>codes.some(code=>keys.has(code))?1:0;
  const right=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+stick.x;
  const forward=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')-stick.y;
  const spin=(held('KeyQ')-held('KeyR'))*dt*1.85;
  if(studyView?.seat)studyView.yaw+=spin;
  else yaw+=spin;
  const v=new V(right*Math.cos(yaw)-forward*Math.sin(yaw),0,-forward*Math.cos(yaw)-right*Math.sin(yaw));
  if(v.lengthSq()>.0025)autowalk=null;
  if(autowalk){
    v.copy(autowalk).sub(p);v.y=0;
    if(v.length()<.13){v.set(0,0,0);autowalk=autowalk.next??null}
    else v.normalize();
  }
  if(studyView&&(v.lengthSq()>.0025||!studyView.seat&&spin))studyView=null;
  if(v.lengthSq()>1)v.normalize();
  const ox=p.x,oz=p.z;
  p.addScaledVector(v,dt*(held('ShiftLeft','ShiftRight')?3.9:2.08));
  constrain(p);
  if(__PAGES__&&wing===ARCADE){
    clearGuards(p);
    if(p.z> -1.16&&Math.abs(p.x-threshold.x)<.98&&p.z>oz&&oz<=-1.16)return throughDoor();
  }
  a.speed=dt?Math.hypot(p.x-ox,p.z-oz)/dt:0;
  if(v.lengthSq()>.005)a.root.rotation.y=turn(a.root.rotation.y,Math.atan2(v.x,v.z),1-Math.exp(-dt*15));
}
function stepFriends(dt) {
  if(inTribute()){
    const nearby=visit?.active?visit.others().filter(g=>g.wing===wing):[];
    return visitors.step(dt,galleryCast(),gallerySeat(),nearby);
  }
  social+=dt;
  if(social>=36){round++;schedule()}
  for(const [k,i] of seats.entries()){
    const a=actors[i],p=a.root.position,b=k===4?actors[player].root.position:actors[seats[k^1]].root.position;
    if(wing>=0&&wing<SALON){
      // Remain beside a painting until the player moves to another bay.
      const target=stageZ()+stations[k][1]+.34;
      a.goal.z=clamp(target,actors[player].root.position.z-10,actors[player].root.position.z+8);
    }
    const prev=p.clone(),gap=separation(a.goal,p);
    const offset=a.goal.clone().sub(p);
    offset.y=0;
    if(gap>.03)p.addScaledVector(offset,Math.min(1,dt*(wing<0?1.55:clamp(1.55+gap*.72,1.55,4.12))/gap));
    for(let j=0;j<6;j++){
      if(j===i)continue;
      const q=actors[j].root.position,d=separation(p,q);
      const space=bearMode?.99:.63;
      if(d<space){
        const f=(space-d)*(j===player?1:.54);
        p.x+=d>.001?f*(p.x-q.x)/d:f;p.z+=d>.001?f*(p.z-q.z)/d:0;
        if(j!==player&&gap>.2) p.z+=dt*.31*(i>j?1:-1);
      }
    }
    constrain(p);
    a.speed=dt?Math.min(1.75,separation(prev,p)/dt):0;
    const walking=gap>.14&&a.speed>.48;
    let direction=walking?Math.atan2(offset.x,offset.z):Math.atan2(b.x-p.x,b.z-p.z);
    if(k!==4&&!walking)direction=turn(direction,0,.17);
    a.root.rotation.y=turn(a.root.rotation.y,direction,1-Math.exp(-dt*7));
  }
}
function look(dt=0){
  const p=actors[player].root.position,aspect=camera.aspect;
  let fov=clamp(58+Math.max(0,1.45-aspect)*18,54,79);
  if(__PAGES__&&wing===ARCADE&&first&&aspect<.72){
    // Fit both doormen in a narrow screen on the walk up from the map.
    const alignment=T.MathUtils.smoothstep(-Math.cos(yaw),.76,.98);
    const approach=T.MathUtils.smoothstep(-p.z,4,7)*(1-T.MathUtils.smoothstep(Math.abs(p.x-threshold.x),.5,3));
    fov+=Math.max(0,Math.min(97,2*Math.atan(.464/aspect)*180/pi)-fov)*alignment*approach;
  }
  actors.forEach(a=>a.root.visible=true);
  if(cinema){
    actors.forEach(a=>a.root.visible=false);
    fov=cinema.step(camera,dt);
  }else if(mode==='duet'){
    fov=duetCamera();
  }else if(pose){
    actors.forEach((a,i)=>a.root.visible=!pose.preview&&i===pose.id);
    fov=compose(camera,pose.preview??actors[pose.id],pose);
  }else if(observer){
    camera.position.copy(observer.cam);camera.lookAt(observer.at);actors[player].root.visible=false;
    for(const [i,a] of actors.entries())if(i!==focusId)a.root.visible=false;
    fov=clamp(46+Math.max(0,.76-aspect)*48,46,72);
    if(innerHeight<=600&&aspect>=1.25)fov=35;
    if(bearMode){
      const split=innerHeight<=600&&aspect>=1.25;
      const opening=split?1:Math.max(.25,1-2*camera.view.offsetY/innerHeight);
      const span=Math.max(1.37/opening,1.3/(aspect*(split?.49:1)));
      fov=clamp(360/pi*Math.atan(span/(2*observer.cam.distanceTo(observer.at))),35,100);
    }
  }else if(studyView?.seat&&mode!=='photo'){
    // Camera-only view. Leave the shared walking position outside the furniture.
    actors.forEach(a=>a.root.visible=false);
    camera.position.copy(studyView.seat.eye);
    camera.rotation.set(-studyView.pitch,studyView.yaw,0,'YXZ');
  }else if(emerge){
    const k=emerge.t/1.29;
    const dir=new V(Math.sin(yaw),0,Math.cos(yaw));
    const perp=new V(dir.z,0,-dir.x);
    camera.position.copy(emerge.to).addScaledVector(dir,3.5+.19*Math.sin(k*pi)).addScaledVector(perp,Math.sin(k*pi)*.67);
    camera.position.y=1.875+.75*(1-k);
    camera.lookAt(emerge.to.x,1.54+.72*(1-k),emerge.to.z);
    actors.forEach((a,i)=>{if(i!==player&&separation(a.root.position,emerge.to)<3.5)a.root.visible=false});
  }else if(mode==='photo'){
    if(aspect<.92){
      [3,1,5,2,0,4].forEach((i,k)=>{
        actors[i].root.position.set((k%3-1)*(bearMode?1.05:.85),0,k<3?-3.6:-1.65);
        actors[i].root.rotation.y=-(k%3-1)*.12;
      });
      camera.position.set(0,3.67,Math.min(5.5,2.69/aspect-1.35));camera.lookAt(0,1,-2.27);
      fov=clamp(2*Math.atan((bearMode?1.82:1.57)/aspect/(camera.position.z+1.65))*180/pi,41,88);
    }else{
      [3,2,0,1,4,5].forEach((i,k)=>{
        actors[i].root.position.set((k-2.5)*(bearMode?1.06:.72),0,-2.48+Math.abs(k-2.5)*.125);
        actors[i].root.rotation.y=-(k-2.5)*.123;
      });
      camera.position.set(0,1.41,Math.max(3.31,(bearMode?8.75:6.18)/aspect)-2.15);camera.lookAt(0,1.02,-2.4);fov=45;
    }
  }else{
    const dir=new V(Math.sin(yaw),0,Math.cos(yaw));
    const head=bearMode?1.265:actors[player].height-.18;
    if(meetView){
      if(first||yaw!==meetView.yaw||actors[player].speed>.01||!visit.rows.some(g=>g.id===meetView.id&&g.wing===wing))meetView.releasing=true;
      if(meetView.releasing)meetView.weight*=Math.exp(-dt*7);
      if(meetView.weight<.01)meetView=null;
    }
    const center=meetView?p.clone().lerp(meetView.mid,meetView.weight):p;
    const dist=boom(center,dir.x,dir.z,range*Math.cos(pitch));
    const hidden=first||dist<.91;
    const y=hidden?head:Math.min(5.14,Math.max(.31,1.46+p.y*.55+dist*Math.tan(pitch)));
    actors[player].root.visible=!hidden;
    camera.position.set(hidden?p.x:center.x,y,hidden?p.z:center.z).addScaledVector(dir,hidden?0:dist);
    // Offset the shoulder view without sliding the camera through the walls.
    if(inTribute()&&!hidden){
      const shoulder=Math.min(1.26,aspect*.93)*Math.min(1,(dist-.91)/1.9)*(1-(meetView?.weight||0));
      camera.position.x-=dir.z*shoulder;
      camera.position.z+=dir.x*shoulder;
      constrain(camera.position,.1);
    }
    if(studyView==='wall')camera.position.y=2.61;
    if(studyView==='side')camera.position.y=1.5;
    if(studyView==='piano')camera.position.y=2.35;
    if(studyView)actors.forEach(a=>a.root.visible=false);
    camera.rotation.order='YXZ';camera.rotation.set(-pitch,yaw,0);
    if(!hidden&&y===.31)camera.lookAt(p.x,1.54,p.z);
    for(let i=0;i<6;i++){
      if(i===player)continue;
      if(wing===ARCADE||separation(actors[i].root.position,camera.position)<(patrons ? .79 : .44))actors[i].root.visible=false;
    }
  }
  if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
  camera.updateMatrixWorld();
}
function screen(p,y){
  projected.set(p.x,y,p.z).project(camera);
  const x=(projected.x*.5+.5)*innerWidth,v=(-projected.y*.5+.5)*innerHeight;
  return {x,y:v,visible:projected.z>0&&projected.z<1&&x>0&&x<innerWidth&&v>0&&v<innerHeight};
}
function chatBubbles(){
  let activeLine='',toSay;
  for(const a of actors)a.bubble.hidden=true;
  if(mode||emerge)return;
  if(inTribute()||studyView||visit?.active){
    if(currentLine){currentLine='';sound.stop()}
    return;
  }
  for(let k=0;k<2;k++){
    const exchange=plan[k];
    const line=Math.floor((social-5)/3.8)-k*4;
    if(line<0||line>3)continue;
    const i=exchange[line%2],a=actors[i];
    const loc=screen(a.root.position,a.height+.095);
    const text=exchange[line+2],el=a.bubble;
    if(distToPlayer(i)>11)continue;
    activeLine=i+' '+text;toSay=[i,text,bearMode?exchange[6+line]:chats.indexOf(exchange)*4+line,exchange[1-line%2]];
    if(!loc.visible||loc.y<100||!a.root.visible)continue;
    if(a.text!==text){el.innerHTML='<b>'+badgeName(i)+'</b>'+text;a.text=text}
    el.hidden=false;
    const limit=el.offsetWidth*.5+6;
    const place=clamp(loc.x,limit,innerWidth-limit);
    el.style.left=place+'px';el.style.top=loc.y+'px';el.style.setProperty('--tail','calc(50% + '+(loc.x-place)+'px)');
  }
  if(currentLine!==activeLine){currentLine=activeLine;if(toSay)sound.say(...toSay);else sound.stop()}
}
function proximity(){
  if(mode||emerge){$('interact').hidden=true;nearest=null;return}
  const position=actors[player].root.position;
  let best=Infinity,found=null;
  function consider(type,i,p,y,range,source){
    const d=separation(position,p),s=screen(p,y);
    if(!s.visible||d>range||wing===ARCADE&&!arcadeSight(position,p))return;
    const score=d+Math.abs(s.x/innerWidth-.5)*1.7+Math.abs(s.y/innerHeight-.5);
    if(score<best){best=score;found={type,i,source}}
  }
  if(!inTribute())actors.forEach((a,i)=>{if(i!==player&&a.root.visible)consider('talk',i,a.root.position,a.height*.76,2.1,a)});
  for(const f of room.frames)consider('art',f.i,f.point,f.point.y,2.56,f);
  if(wing===ARCADE){
    if(studyView?.seat)found={type:'leaveSeat',source:studyView};
    else for(const seat of room.seats){
      const d=separation(position,seat.eye);
      if(d<2.72&&d<best){best=d;found={type:'seat',source:seat}}
    }
  }
  if(__PAGES__&&wing===ARCADE&&!studyView&&Math.abs(position.x-threshold.x)<2.48&&position.z> -7.65&&
    Math.cos(yaw)<-.58&&screen(threshold,1.7).visible)found={type:'door',source:threshold};
  if(wing===SALON&&position.z>8.23&&Math.cos(yaw)<-.55)found={source:room.wall,type:'prints'};
  if(wing===0&&position.z> -2.2&&Math.abs(position.x)<2.5)found={source:lobby,type:'lobby'};
  if(nearest?.source===found?.source)return;
  nearest=found;
  $('interact').hidden=!found;
  if(!found)return;
  const actions={door:'Enter VVIP',seat:'View from seat',leaveSeat:'Return to walk',prints:'Browse prints',lobby:'Return to lobby'};
  const i=found.i;
  const label=actions[found.type]??(found.type==='talk'?'Talk to '+actorName(i):
    'View '+(wing<0?titles[i]:wing===SALON?slotName(i):wing===ARCADE?printTitle(i):works[i].title));
  $('interact').innerHTML='<kbd>E</kbd> '+label;
}
function interact(){
  if(!nearest||mode)return;
  if(nearest.type==='door')return throughDoor();
  if(nearest.type==='seat'){
    const seat=nearest.source;
    studyView={seat,yaw:seat.yaw,pitch:-.085};
    autowalk=null;meetView=null;
  }else if(nearest.type==='leaveSeat')studyView=null;
  else if(nearest.type==='prints')openCollection();
  else if(nearest.type==='lobby')home();
  else if(nearest.type==='talk')talk(nearest.i);
  else showArt(nearest.i,nearest.source.sketch);
}
const ray=new T.Raycaster(),ground=new T.Plane(up,0);
function pick(x,y,hover=false){
  if(mode||emerge)return;
  const rect=world.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height),camera);
  if(__PAGES__&&wing===ARCADE&&bay===0&&ray.ray.direction.z>.05){
    const t=(threshold.z-camera.position.z)/ray.ray.direction.z;
    const q=ray.ray.at(t,new V());
    if(t>0&&Math.abs(q.x-threshold.x)<2.34&&q.y>0&&q.y<4.81&&arcadeSight(camera.position,q,true)){
      if(!hover)throughDoor();
      return true;
    }
  }
  let best=null,min=Infinity;
  if(!inTribute())for(const [i,a] of actors.entries()){
    if(i===player||!a.root.visible)continue;
    const p=a.root.position;
    for(const height of [.14,.34,.55,.76,.9]){
      const q=ray.ray.intersectSphere(new T.Sphere(new V(p.x,a.height*height,p.z),bearMode?(height>.65?.41:.32):.272),new V());
      if(q&&q.distanceTo(camera.position)<min){best=i;min=q.distanceTo(camera.position)}
    }
  }
  if(best!==null){
    if(!hover)talk(best);
    return true;
  }
  if(wing===SALON){
    const rear=ray.intersectObject(room.wall,false)[0];
    if(rear){
      if(!hover)inspect(Math.floor(rear.faceIndex/2),true);
      return true;
    }
  }
  const hit=ray.intersectObjects(room.frames.filter(f=>wing<0||inTribute()||works[f.i].bay===wing).map(f=>f.mesh),false)[0];
  if(hit&&(wing!==ARCADE||arcadeSight(camera.position,hit.point))){
    if(!hover)showArt(hit.object.userData.i,hit.object.userData.sketch);
    return true;
  }
  if(wing===SALON&&ray.ray.direction.z<-.05){
    const t=(-10.23-camera.position.z)/ray.ray.direction.z;
    const spot=ray.ray.at(t,new V());
    if(t>0&&Math.abs(spot.x)<5.81&&spot.y>.64&&spot.y<9.63){
      if(!hover)trip('show');
      return true;
    }
  }
  if(!hover){
    const pt=ray.ray.intersectPlane(ground,new V());
    if(pt&&wing===ARCADE){
      if(Math.abs(pt.x)<arcadeWidth&&pt.z<0&&pt.z>-arcadeLength&&arcadeSight(camera.position,pt)){
        const path=arcadePath(actors[player].root.position,constrain(pt));
        autowalk=path.reduceRight((next,p)=>Object.assign(new V(p.x,0,p.z),{next}),null);
      }
    }else if(pt&&(wing<0?Math.abs(pt.z)<6.5&&Math.abs(pt.x)<5.4:wing===SALON?Math.abs(pt.x)<7&&pt.z<10&&pt.z>-9:pt.z<0&&pt.z>-96&&Math.abs(pt.x)<12))autowalk=constrain(pt);
  }
  return false;
}
function resize(){
  still=false;
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  if(observer)frameDialogue();
  if(studyView==='wall'&&!mode)recitalSpot('wall');
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(3200000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
}
function full(){
  if(document.fullscreenElement)document.exitFullscreen?.();
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>notify('Fullscreen is unavailable'));
  else notify('Fullscreen is unavailable');
}
function bind(){
  const pad=$('pad'),knob=pad.firstElementChild;
  let drag=null,stickId=null,tap=null;
  function release(){drag=null;stickId=null;tap=null;knob.style.transform='';stick.set(0,0);keys.clear()}
  bindFitView(()=>{
    release();autowalk=null;
    if(pose){
      pose.zoom=pose.preview?9:bearMode?12:22;
      $('lens').value=pose.zoom;
    }else if(!mode){
      studyView=meetView=null;first=false;pitch=.125;range=targetDistance=3.75;
      updateView();notify('View restored');
    }
  });
  function padMove(e){
    if(e.pointerId!==stickId)return;
    const rect=pad.getBoundingClientRect(),r=rect.width/2;
    stick.set(e.clientX-rect.left-r,e.clientY-rect.top-r).divideScalar(r*.65).clampLength(0,1);
    knob.style.transform='translate('+stick.x*r*.6+'px,'+stick.y*r*.6+'px)';
  }
  pad.onpointerdown=e=>{stickId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e)};
  pad.onpointermove=padMove;
  pad.onlostpointercapture=()=>{stickId=null;knob.style.transform='';stick.set(0,0)};
  world.onpointerdown=e=>{
    if((mode&&!pose)||emerge||e.button!==0)return;
    tap=null;world.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,yaw:studyView?.yaw??yaw,pitch:studyView?.pitch??pitch,theta:pose?.theta,tilt:pose?.tilt};
  };
  world.onpointermove=e=>{
    if(drag&&e.pointerId===drag.id){
      if(pose){if(drag.theta!=null)orbit(pose,drag,e);return}
      if(mode||drag.theta!=null)return;
      if(studyView?.seat){
        studyView.yaw=drag.yaw-(e.clientX-drag.x)*.0055;
        studyView.pitch=clamp(drag.pitch+(e.clientY-drag.y)*.004,-1.13,1.04);
        return;
      }
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)studyView=null;
      yaw=drag.yaw-(e.clientX-drag.x)*.0055;
      pitch=clamp(drag.pitch+(first?1:-1)*(e.clientY-drag.y)*.004,-1.13,1.04);
      world.style.cursor='grabbing';
    }else if(!drag)world.style.cursor=pick(e.clientX,e.clientY,true)?'pointer':'grab';
  };
  world.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)tap={x:e.clientX,y:e.clientY};
    drag=null;world.style.cursor='grab';
  };
  // Wait for the native click. Opening a panel on touch pointerup can
  // send the same tap's compatibility click into its Enlarge button.
  world.onclick=()=>{
    if(!tap)return;
    const {x,y}=tap;tap=null;pick(x,y);
  };
  world.onlostpointercapture=()=>drag=null;
  world.onwheel=e=>{
    if(pose){
      pose.zoom=clamp(pose.zoom-e.deltaY*.045,0,100);
      $('lens').value=pose.zoom;
    }else if(!first&&!mode)targetDistance=clamp(targetDistance+e.deltaY*.004,1.38,4.85);
  };
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    const code=e.code;
    if(mode==='building')return;
    if(guestSalon&&e.key==='Escape')return guestSalon.back();
    if(e.key==='Escape'){
      if(pose?.preview)return backToPrint();
      if(mode==='printZoom')inspect(currentPrint(),false,false);
      else if(mode==='zoom')returnToArt();
      else if(mode)exit();
      else autowalk=null;
      return;
    }
    if(mode){
      if(cinema&&!e.repeat){
        if(code==='KeyT')return exit();
        if(code==='KeyH')return cinema.command('hideRail');
        if(e.target.tagName!=='SELECT'){
          if(code==='Space'){e.preventDefault();return cinema.command('playTour')}
          if(code==='ArrowLeft'||code==='ArrowRight')return cinema.command(code==='ArrowRight'?'advance':'rewind');
        }
      }
      if(mode==='music'&&code==='KeyU')return exit();
      if(mode==='bears'&&code==='KeyK')return exit();
      if(mode==='catalogue'&&code==='KeyJ')return exit();
      if(mode==='printView'&&['ArrowLeft','ArrowRight'].includes(code))return inspect(offsetPrint(code==='ArrowLeft'?-1:1));
      if(mode==='art')replay?.key(e);
      if(code==='Tab'){
        const tab=[...overlay.querySelectorAll('button,input,select,a[href]')].filter(el=>!el.disabled&&el.getClientRects().length);
        if(!tab.length)return;
        const ix=tab.indexOf(document.activeElement);
        e.preventDefault();tab[(ix+(e.shiftKey?-1:1)+tab.length)%tab.length]?.focus();
      }
      if(pose&&!e.repeat){
        if(!pose.preview&&/^Digit[1-6]$/.test(code)){pose.id=+code[5]-1;syncStudio(overlay,pose,spring)}
        if(code==='KeyP')exit();
        if(code==='KeyL')portraitAction('light');
        if(code==='KeyX')(pose.preview??actors[pose.id]).flourish?.(elapsed);
        if(code==='KeyR'&&pose){pose.theta=-.15;pose.tilt=.025}
        if(document.activeElement!==$('lens')&&['ArrowLeft','ArrowRight'].includes(code))
          portraitAction(code==='ArrowLeft'?'prev':'next');
      }
      if(mode==='book'&&code==='KeyB'||mode==='map'&&code==='KeyG'||mode==='duet'&&code==='KeyC')exit();
      if(!e.repeat&&code==='KeyM'&&e.target.tagName!=='INPUT')sound.toggle(false,true);
      if(mode==='duet'&&e.target!==$('chooseScene')&&['ArrowLeft','ArrowRight'].includes(code))beginScene(code==='ArrowLeft'?-1:1);
      if(mode==='help'&&code==='KeyH')exit();
      return;
    }
    if(emerge)return;
    keys.add(code);
    if(e.repeat)return;
    if(/^Digit[1-6]$/.test(code))switchTo(+code[5]-1);
    if(code==='KeyE')interact();
    if(code==='KeyV')changeView();
    if(code==='KeyM')sound.toggle();
    if(code==='KeyF')full();
    if(code==='KeyH')help();
    if(code==='KeyB')journal();
    if(code==='KeyP')portrait();
    if(code==='KeyC')stories();
    if(code==='KeyK')bearBook();
    if(code==='KeyN')nextBear();
    if(code==='KeyX')showAccessory();
    if(code==='KeyZ')pointToArt();
    if(fullHouse&&code==='KeyL')trip('arcade');
    if(inTribute()&&code==='KeyU')trip('music');
    if(inTribute()&&code==='KeyT')trip('show');
    if(code==='KeyJ')trip('list');
    if(inTribute()&&['BracketLeft','BracketRight'].includes(code))turnPage(code==='BracketLeft'?-1:1);
    if(code==='KeyG')directory();
    if(code==='Home')home();
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){release();sound.stop();currentLine=''}
    else if(mode==='duet')speakTurn(turnIndex);
  });
  window.addEventListener('resize',resize);
  castButtons();
  $('gesture').onclick=showAccessory;
  $('pointArt').onclick=pointToArt;
  $('company').onclick=e=>{
    if(mode||emerge)return;
    const cmd=e.target.closest('[data-team]')?.dataset.team;
    if(cmd==='choose')bearBook();
    if(cmd==='artists'&&!visit?.active){changeCompany(null);switchTo(player)}
    if(cmd==='next')nextBear();
  };
  $('cast').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(visit?.active)meetFriend(b.dataset.friendId);
    else switchTo(+b.dataset.i);
  };
  $('salonBar').onclick=e=>{const cmd=e.target.closest('[data-trip]')?.dataset.trip;if(cmd)trip(cmd)};
  $('galleries').onclick=()=>{if(!emerge)directory()};
  $('stories').onclick=()=>{if(!emerge)stories()};
  $('portrait').onclick=()=>{if(!emerge)portrait()};
  $('journal').onclick=()=>{if(!emerge)journal()};$('help').onclick=()=>{if(!emerge)help()};$('interact').onclick=interact;
  $('view').onclick=()=>{if(!emerge)changeView()};$('full').onclick=full;
}
let lastTime=0,still=false;
function tick(stamp){
  const dt=lastTime?Math.min((stamp-lastTime)/1000,.075):0;
  lastTime=stamp;
  if(guestSalon){
    if(visit?.active)visit.move(walkState());
    guestSalon.step(stamp/1000,dt);requestAnimationFrame(tick);return;
  }
  // The drawing has its own clock. Keep the defocused WebGL view still
  // behind the paper and release the GPU while the visitor studies a step.
  const desk=['art','zoom','printView','printZoom','catalogue','bears','salonMap'].includes(mode);
  if(desk&&still&&flash===0){requestAnimationFrame(tick);return}
  still=desk;
  elapsed+=dt;
  if(!mode){
    movePlayer(dt);
    if(wing===ARCADE)updateBay();
    if(wing>=0&&wing<SALON){
      const bay=bayAt(actors[player].root.position);
      if(bay!==wing){wing=bay;locationLabel()}
    }
    if(!emerge&&(!visit?.active||patrons))stepFriends(dt);
  }
  range+=(targetDistance-range)*(1-Math.exp(-dt*9));
  if(mode==='duet'&&sound.over&&!document.hidden){
    if(turnIndex===3)beginScene(1);else speakTurn(turnIndex+1);
  }
  if(!pose)look(dt);
  if(visit?.active)syncWalk(dt);
  patrons?.step(elapsed,!mode,showVisitors()&&!cinema&&!observer&&!pose&&mode!=='duet'&&mode!=='photo',camera.position);
  chatBubbles();proximity();
  for(const [i,a] of actors.entries()){
    const p=a.root.position;
    a.shadow.position.set(p.x,.008,p.z);
    a.shadow.visible=a.root.visible;
    a.shadow.material.opacity=.78*clamp(1-p.y,0,1);
    const performance=sound.acting(i),speaking=!!performance.speaking;
    if(inTribute()&&i!==player&&a.visit&&(!mode||mode==='music'))Object.assign(performance,a.visit);
    if(mode==='duet'&&a.root.visible){
      const [left,right]=chats[episode],other=actors[i===left?right:left];
      performance.lookX=i===left?.23:-.23;
      performance.lookY=(other.height-a.height)*.84;
    }
    a.update(elapsed,mode||emerge?0:a.speed,speaking,mode==='photo'?[0,4,3].includes(i):!!(emerge&&i===player)||speaking&&Math.sin(elapsed*1.7+i)>.4,!!(pose||observer||mode==='duet'),performance);
  }
  if(flash>0){
    flash=Math.max(0,flash-dt);
    world.style.filter=flash?'brightness('+(1+flash*.85)+')':'';
  }
  if(pose?.preview)pose.preview.update(elapsed,0,false,false,true);
  if(pose)look();
  room.step(elapsed,dt);
  draw();
  requestAnimationFrame(tick);
}
async function init(){
  scene=new T.Scene();scene.background=new T.Color(0xffeebc);
  camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.034,145);
  renderer=new T.WebGLRenderer({canvas:world,antialias:true,powerPreference:'high-performance'});
  resize();
  const key=new T.DirectionalLight(0xffecd4,1.65);key.position.set(-3,6,-2);
  scene.add(key,new T.HemisphereLight(0xfff8f0,0xddd9ea,1.85));
  await Promise.all([document.fonts.load('400 36px Display'),document.fonts.load('700 15px Nunito')]);
  // Only the card faces need small illustrations from the original prints.
  const loader=new T.TextureLoader();
  await Promise.all(bears.filter(b=>['JOKER CARD','PLAYING CARDS'].includes(b.traits?.Accessories)).map(async b=>{
    b.image=await loader.loadAsync(printImage(b.i));
    b.image.colorSpace=T.SRGBColorSpace;b.image.anisotropy=4;b.image.userData.keep=true;
  }));
  if(__PAGES__)window.paperlightBoot.phase(9,'Building the gallery');
  await frame();room=await makeRoom(scene);lobby={scene,room};
  if(__PAGES__)window.paperlightBoot.phase(10,'Hanging the prints');
  else $('loading').querySelector('small').textContent='MEETING THE ARTISTS';
  await frame();
  studio=makeStudio(scene,room,renderer);
  actors=names.map((name,i)=>{
    const a=makeActor(i,studio);
    a.speed=0;
    a.shadow=room.shadow(0,0,1.01,.64,.78);
    const b=document.createElement('button');b.className='bubble';b.hidden=true;
    b.style.setProperty('--c',colours[i]);b.setAttribute('aria-label','Talk to '+name);
    b.onclick=()=>talk(i);$('speech').append(b);a.bubble=b;
    scene.add(a.root);return a;
  });
  $('count').textContent=seen.size+' / 6';
  room.setCasters(actors);
  artists=actors;album=makeAlbum(renderer,studio,bears);
  bind();home();
  // Room invites keep their fragment for makeVisit. The personal file keeps its theatre entrance.
  const entry=location.hash;
  const publicSalons=__PAGES__&&entry!=='#lobby'&&entry!=='#salon'&&entry!=='#theatre';
  if(fullHouse&&(entry==='#lightboxes'||publicSalons))await enterArcade();
  else if(entry==='#salon'||(personal&&entry!=='#lobby'))await enterSalon();
  if(inTribute()&&printNumbers.length){
    changeCompany(members);schedule(true);actors[player].root.rotation.y=-.23;
  }
  if(__PAGES__&&fullHouse){
    remote=friendActors(bears,studio);
    visit=makeVisit({openPanel,exit,notify,bears,canOpen:()=>!emerge,face:id=>album.take(id),current:walkState,
      update:visitUpdate,finish:soloAgain,meet:meetFriend,album:bearBook});
  }
  if(__PAGES__){
    addGuestButton(enterGuest);
    window.addEventListener('hashchange',()=>{if(location.hash==='#vvip')enterGuest();
      if(location.hash==='#entrance'&&!mode&&wing===ARCADE)atEntrance()});
    if(entry==='#vvip')enterGuest();
    if(entry==='#entrance'&&wing===ARCADE)atEntrance();
  }
  if(__PAGES__)window.paperlightBoot.phase(11,'Opening the doors');
  await frame();tick(performance.now());
  await frame();
  if(__PAGES__)window.paperlightBoot.finish();
  $('loading').remove();document.body.dataset.ready='yes';
}
init().catch(err=>{
  console.error(err);
  if(__PAGES__)return window.paperlightBoot.failed(!renderer);
  $('loading').querySelector('small').textContent='Please open this file in Chrome with WebGL 2 enabled.';
  $('loading').querySelector('.bar').remove();
});
