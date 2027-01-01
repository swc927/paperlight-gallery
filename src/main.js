import {walkTarget,playerStep} from './walk-traffic.js';
import {clearSpace,steer} from './crowd.js';
import {boothDoor,boothSpot} from './booth-door.js';
import {photoBooth} from './photo-booth.js';
import {createTour} from './auto-tour.js';
import {pivotFirst,turnForVisit,walkYaw} from './walk-direction.js';
import {startPlayerStats,recordPlay,togglePlayerStats,privacyMenu} from './player-stats.js';
import {waterDepth,waterActor,dryActor,poolTarget,splash} from './swimming.js';
import {poolCompany,deckSeats} from './pool-company.js';
import {createRooftop} from './rooftop.js';
import {salonLift} from './salon-design.js';
import {balconySeat} from './show.js';
import {bridgeLimit,stairs,miniTreasures,runway,clues} from './sky-levels.js';
import {engagement,mark,has,shareLink} from './collectors.js';
import {mountClub,tool,glyph,clubMenu,actionMenu,studioMenu,passport,roomStamp,gamesMenu,personalShelf,souvenir,progress,phases,effects,poses,tips,card} from './club.js';
import {makePlaytime,spots} from './playtime.js';
import * as kitLighting from './collection-kit.js';
import * as T from 'three';
import {makeStudio,compose,portraitControls,syncStudio,orbit} from './portrait.js';
import {makeActor} from './actors.js';
import {art,makeRoom,contactShadows} from './gallery.js';
import {bearChats,bearTalk} from './bear-story.js';
import {makeBear} from './bear-rig.js';
import {addGuestButton,openGuest} from './guest.js';
import {makeVisit} from './friends.js';
import {roomLife} from './room-life.js';
import {deckPlayers} from './shared-stage.js';
import {wealthGate,wealthTrait} from './wealth.js';
import {pickShowOff} from './show-off.js';
import {visitorPlay} from './visitor-play.js';
import {visitorInvites} from './visitor-invites.js';
import {makeProps} from './social-play.js';
import {words,stopSkate} from './social-menu.js';
import {t,installLanguage} from './language.js';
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
import {artSwipe} from './art-swipe.js';
import {printVoice} from './print-voice.js';
import {openShow} from './show-controls.js';
import {jayGallery} from './jay-gallery.js';
import {jayBalcony} from './jay-balcony.js';
import {jayArchive} from './jay-archive.js';
import {makeSalon} from './salon.js';
import {furnishSalons} from './arcade-lounge.js';
import {isSeated,freeSeat,furnitureHit} from './lounge-life.js';
import {makeArcade} from './arcade-room.js';
import {bindFitView} from './fit-view.js';
import {guardRadios} from './guard-radio.js';
import {createPatrols} from './guard-patrol.js';
import {velvetDoor,threshold,clearGuards} from './velvet-door.js';
import {makeArcadeRoutes} from './arcade-routes.js';
import {arcadeConstrain,arcadeBoom,arcadeSight,arcadePath,salons,arcadeWidth,arcadeLength,bayFor,bayEntry,bays,mapOrder,hangingCount} from './arcade-plan.js';
import {salonBoom,salonConstrain} from './print-plan.js';
import {printCount,printNumbers,printImage,wardrobe,personal,feature,salonControls,fillSalon,slotIndex,slotName,changeFrames,locate,
  browse,showPrint,fillArcade,printTitle,currentPrint,offsetPrint,zoomPrint} from './collection-view.js';

const SALON=halls.length,ARCADE=SALON+1,ROOF=ARCADE+1;
const showVisitors=()=>!studyView||!!studyView.seat;
const inTribute=()=>wing===SALON||wing===ARCADE||wing===ROOF;
let arcade,bay=-1,deck,swimClub,treasures,catwalk,upper=false,ride=null,studioSession=null;
let quality=0,low=matchMedia('(pointer:coarse)').matches,light=1,concert=true,guide=-1,hunting=false;
let emote='',until=0,curator=null,walkShow=null,scale=1,perfFrames=0,perfMs=0,tagText='',promptText='';
const games=makePlaytime();
const drift=new T.Vector3();
let inPool=false;
const mobile=matchMedia('(pointer:coarse)').matches;

const bears=companions(printNumbers,wardrobe,originalSlots);
let artists,album,members=party(bears.length),bearMode=false,chats=artistChats,groupStart=0;
const bearAt=i=>bears[members[i]];
const actorName=i=>bearMode?bearAt(i).name:names[i];
const badgeName=i=>bearMode?actorName(i)+' #'+bearAt(i).number:names[i];
const role=i=>bearMode?'Companion #'+bearAt(i).number:roles[i];
let cinema=null,studyView=null,salon,lobby,promenade,wing=-1,episode=0,turnIndex=0;
const constrain=(p,r)=>wing===ROOF?deck.constrain(p,r):wing===ARCADE&&upper?bridgeLimit(p,r):(wing<0?lobbyConstrain:wing===SALON?salonConstrain:wing===ARCADE?arcadeConstrain:hallConstrain)(p,r);
function roofBoom(p,x,z,d){
  const stop=(limit,from,axis)=>Math.abs(axis)<.001?d:Math.max(0,(Math.sign(axis)*limit-from)/axis);
  return Math.min(d,stop(14.83,p.x,x),stop(z>0&&Math.abs(p.x+x*d)<2.8?13.28:14.7,p.z,z));
}
const boom=(...args)=>wing===ROOF?roofBoom(...args):wing===ARCADE&&upper?args[3]:(wing<0?lobbyBoom:wing===SALON?salonBoom:wing===ARCADE?arcadeBoom:hallBoom)(...args);
const stageZ=()=>wing===ROOF?4:wing<0?-2.9:wing===SALON ? .45 : wing===ARCADE ? -5.5 : -8-stride*wing;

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
let aimDrag=null,tour=null,booth=null;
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
let props,life,invites,shared,deckCrowd,gate,gateRequest,propSwitch=false,companionFrame=0,companionSide=0;
const skating=()=>props?.packet(members[player],wing)?.kind==='skate';
const sharedSeat=()=>wing===ARCADE&&studyView?.seat;
const canLounge=()=>__PAGES__&&!tour&&wing===ARCADE&&bearMode&&!upper&&!ride&&guide<0&&!hunting&&
  !walkShow&&!games.state(visit)&&!document.body.classList.contains('classic');
const seatPose=()=>studyView?.drink||'sit';
function usedLounge(){
  document.dispatchEvent(new CustomEvent('gallery:engage',{detail:'lounge'}));
}
function serveDrink(drink){
  if(!sharedSeat()||!studyView.relax)return;
  studyView.drink=drink;
  if(drink)usedLounge();
}
function rest(target,change=false,automatic=false){
  const current=sharedSeat();
  if(current&&!target&&!change){exit();studyView=null;return}
  if(wing!==ARCADE||upper||!bearMode)return;
  if(current&&target?.drink&&studyView.relax)return serveDrink(target.drink);
  const p=actors[player].root.position;
  const seat=freeSeat(room.seats,bayFor(p),target?.eye||p,visit.others(),wing,change?current:null);
  exit();
  if(!seat)return notify(words('Try another salon for a free seat.','去别的展厅找个空位吧。','到別的展廳找個空位吧。'));
  if(current===seat&&studyView.relax)return;
  props.stop();emote='';autowalk=meetView=null;first=false;updateView();
  const a=actors[player];a.speed=0;
  // The shared seat is rendered on the cushion. Keep the walking anchor
  // outside the upholstery so the next step can safely resume collisions.
  p.copy(seat.eye);p.y=0;constrain(p);
  const center=salons[seat.room];
  const angle=seat.room===6?Math.sign(seat.eye.x-center.x)*.66:
    Math.atan2(seat.eye.x-center.x,seat.eye.z-center.z)-.49;
  studyView={seat,yaw:angle-pi,pitch:-.085,relax:true,drink:target?.drink||studyView?.drink};
  if(!automatic)usedLounge();
}
function loungeChoices(){
  const drink=studyView.drink;
  const tea=tool('sipTea',words('Tea','喝茶'));
  const coffee=tool('sipCoffee',words('Coffee','喝咖啡'));
  const putDown=tool('cupDown',words('Put down','放下杯子'));
  const move=studyView.seat.more?tool('nextSeat',words('Next seat','换座','換座')):'';
  return (drink==='sitTea'?putDown:tea)+(drink==='sitCoffee'?putDown:coffee)+move;
}
function equipProp(id){
  if(id===members[player])return props.open();
  if(visit.active){
    propSwitch=true;playBear(id);
    setTimeout(()=>{propSwitch=false},8000);
  }else{playBear(id);props.open()}
}
let propViewer;
function releaseViewer(){
  if(propViewer)delete propViewer.encounter;
  propViewer=null;
}
function stageProp(kind,target,art,choice){
  endTour();
  releaseViewer();
  const a=actors[player],p=a.root.position;
  emote='';studyView=autowalk=aimDrag=meetView=null;
  if(!art)first=false;
  guide=-1;walkShow=null;updateView();
  if(kind==='skate'){pitch=.17;range=targetDistance=3.9;return}
  const q=target?.position;
  a.speed=0;
  if(!q){
    if(art){
      const facing=Math.atan2(art.x-p.x,art.z-p.z);
      a.root.rotation.y=facing;
      // Borrow a close-up, preserving the room camera and the selected print.
      // For a detail, look past the pointing shoulder toward the work itself.
      const detail=choice===3,side=choice===2?-.28:-.51;
      const nearby=[...(patrons?.guests??[]),...(visit?.others()??[])];
      const angles=detail?[-pi+.38,pi-.38,-pi+.24,pi-.24,-pi+.65,pi-.65,pi]:[side,-side,-1.21,1.21,pi];
      for(const offset of angles){
        const az=facing+offset;
        const d=boom(p,Math.sin(az),Math.cos(az),detail?3.12:2.56);
        if(d<2.05)continue;
        const eye=new V(p.x+Math.sin(az)*d,detail?1.67:1.24,p.z+Math.cos(az)*d);
        if(offset!==pi&&nearby.some(g=>{
          const pos=g.root?.position??g;
          return separation(eye,pos)<1.15;
        }))continue;
        const focus=p.clone();
        focus.y=detail?1.38:.94;
        if(detail){
          // Keep the bear inside the portrait safe area even if a bystander
          // forces a wider angle or a wall shortens the camera boom.
          const lead=Math.min(1.18,.105*d/Math.max(.1,Math.abs(Math.sin(offset))));
          focus.x+=Math.sin(facing)*lead;
          focus.z+=Math.cos(facing)*lead;
        }
        meetView={art,eye,focus,mid:p.clone(),weight:1,yaw,trick:true};
        break;
      }
      return;
    }
    a.root.rotation.y=yaw;
    pitch=.094;range=targetDistance=3.05;
    meetView={mid:p.clone(),weight:1,yaw,trick:true};
    return;
  }
  // Pause a solo recipient in the walking simulation. Pinning only the
  // rendered model lets its route run ahead and pulls it back at release.
  if(!visit.active&&inTribute()){
    pauseVisitors();
    propViewer=galleryCast().find(g=>!g.seated&&(g.rig?.root??g.root)===target);
    if(propViewer)propViewer.encounter={x:q.x,z:q.z,look:p};
  }
  // Stage the pair from the side. Sample both standing positions and
  // camera rays so a wall, pool or sofa cannot split the two participants.
  const spots=new V(),mid=new V();
  let best=-Infinity;
  for(let i=0;i<16;i++){
    const az=i*pi/8;
    spots.set(q.x+1.66*Math.sin(az),upper?3.3:0,q.z+1.66*Math.cos(az));
    constrain(spots);
    if(wing===ARCADE&&!upper)clearGuards(spots,.63);
    if(wing===ROOF&&waterDepth(spots)>.01||wing===ARCADE&&bayFor(spots)!==bayFor(q))continue;
    const gap=separation(spots,q);
    if(gap<1.17||gap>3.4)continue;
    mid.copy(spots).lerp(q,.5);
    const axis=Math.atan2(spots.x-q.x,spots.z-q.z);
    for(const side of [-1,1]){
      const angle=axis+side*1.32,x=Math.sin(angle),z=Math.cos(angle);
      const view=boom(mid,x,z,4.45);
      const clearance=visit.others().some(g=>g.wing===wing&&!g.privateSalon&&separation(g,spots)<1.16)?10:0;
      const score=view-Math.abs(gap-1.66)-clearance+.14*z;
      if(score<=best)continue;
      best=score;p.copy(spots);yaw=angle;
    }
  }
  a.root.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);
  mid.copy(p).lerp(q,.5);
  pitch=.145;range=targetDistance=camera.aspect<.8?4.45:3.44;
  meetView={trick:true,mid,weight:1,yaw};
}
function propContext(){
  return {me:members[player],scene,visit,wing,root:actors[player].root,hiddenCast:wing===ARCADE||visit?.active?actors:null,
    frames:room.frames,art:(wing===ARCADE&&!upper||wing===SALON)?()=>artFrame(true):null,
    moving:actors[player].speed>.05,hiding:!!document.body.dataset.hideTags,
    canSit:wing===ARCADE&&!upper,seated:!!sharedSeat()};
}
function showAccessory(){
  pauseVisitors();
  const actor=actors[player];
  if(!actor.flourish||emerge||mode)return;
  if(wing===ROOF&&inPool){
    if(splash(actor.root,elapsed))gesture=(gesture+1)%128;
    return;
  }
  studyView=null;
  if(first)changeView();
  actor.flourish(elapsed);
  life?.greet();
  gesture=(gesture+1)%128;
}
// Aim at an actual visible frame. Keep a blocked view from selecting a
// painting behind the wall or a painting hanging on the other side.
function artFrame(nearby=false){
  const p=actors[player].root.position;
  if(nearby&&meetView?.art&&!meetView.releasing)return room.frames.findIndex(f=>f.point===meetView.art);
  let target=-1,best=Infinity;
  for(const [i,frame] of room.frames.entries()){
    const q=frame.point,spot=screen(q,q.y),d=separation(p,q);
    if((!nearby&&!spot.visible)||d<.4||wing===ARCADE&&(bayFor(q)!==bayFor(p)||!arcadeSight(p,q)))continue;
    const score=Math.abs(spot.x/innerWidth-.5)+Math.abs(spot.y/innerHeight-.5)*.45+d*.028;
    const occluded=nearby&&wing===ARCADE&&arcadeBoom(p,(q.x-p.x)/d,(q.z-p.z)/d,d)<d-.01;
    const rank=(spot.visible?score:10+d)+(nearby?d*.084:0)+(occluded?100:0);
    if(rank<best){best=rank;target=i}
  }
  return target;
}
function pointToArt(){
  pauseVisitors();
  const actor=actors[player],p=actor.root.position;
  if(mode||emerge||!actor.point||!inTribute())return;
  const target=room.frames[artFrame()];
  if(!target)return notify('Turn towards a lightbox to point at it.');
  const q=target.point;
  autowalk=studyView=meetView=null;
  if(first){first=false;updateView()}
  actor.root.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);
  if(actor.point(elapsed,q))gesture=128+(gesture+1)%128;
}
const fullHouse=fitsSalons(printNumbers.length)&&bears.every(b=>b.traits);
const audience=fullHouse?makeAudience(bears.length,hangingCount,bears.findIndex(b=>b.traits?.Accessories==='TEAPOT')):null;
const gallerySeat=()=>wing===ARCADE?0:player;
const galleryCast=()=>wing===ARCADE?[actors[player],...patrons.guests]:patrons?actors.concat(patrons.guests):actors;
function musicState(){
  music.sync(inTribute(),mode==='duet'||mode==='chat');
}
function fillFaces(base){
  base.querySelectorAll('[data-face]').forEach(el=>{
    const i=Number(el.dataset.face);
    if(bearMode){
      // The club hides the classic cast strip. Avoid six synchronous GPU
      // readbacks on arrival. Full 3D portraits still render in the album.
      const image=__PAGES__&&base===$('cast')&&!document.body.dataset.ready?
        printImage(members[i]):album.take(members[i],actors[i]);
      el.style.backgroundImage='url('+image+')';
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
  pauseVisitors();
  const old=actors,asBears=!!indices;
  if(asBears===bearMode&&(!asBears||indices.every((id,i)=>id===members[i])))return;
  if(!asBears)artists??=names.map((_,i)=>makeActor(i,studio));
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
function canWelcome(){
  return invites?.mode==='lively'&&bearMode&&inTribute()&&!mode&&!document.hidden&&!guestSalon&&
    !emerge&&!tour&&!autowalk&&!ride&&!upper&&guide<0&&!hunting&&!walkShow&&!studioSession&&!emote&&!entranceView()&&
    !actors[player].root.userData.swimming&&(!studyView||studyView.relax)&&!games.state(visit)&&
    !document.body.classList.contains('classic')&&!!$('chatPanel')?.hidden;
}
const areaNow=()=>wing===ARCADE?bayFor(actors[player].root.position):wing===ROOF?-2:wing===SALON?-1:-4;
function walkState(){
  const a=actors[player],saved=photoRestore?.[player];
  const seat=sharedSeat(),p=seat?.eye||saved?.p||a.root.position;
  return {bear:members[player],wing,gesture,view:Math.round(yaw*100)/100,welcomes:!!canWelcome(),privateSalon:!!guestSalon,salon:guestSalon?.motion??null,y:seat ? .23 : p.y,pose:seat?seatPose():walkShow?'runway':emote,
    ...games.packet(visit),action:guestSalon?guestSalon.action:props?.packet(members[player],wing)??null,x:p.x,z:p.z,
    yaw:seat?seat.yaw+pi:saved?.r??a.root.rotation.y,speed:mode||seat?0:a.speed};
}
function nextBear(){
  let id=bearMode?(members[player]+1)%bears.length:members[player];
  while(visit?.taken(id))id=(id+1)%bears.length;
  playBear(id);
}
function partyFaces(){
  const self=visit.mine();
  $('cast').innerHTML=visit.rows.map(r=>{
    const {number}=bears[r.bear],name=bears[r.bear].name,me=r.id===self.id;
    const label=(me?'Change bear · ':'Meet ')+name+' #'+number;
    return '<button data-friend-id="'+r.id+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+me+'">'+
      '<span class="face"></span><span data-no-translate></span></button>';
  }).join('');
  for(const [i,el] of [...$('cast').querySelectorAll('.face')].entries()){
    const r=visit.rows[i],name=r.nick||bears[r.bear].name;
    el.nextElementSibling.textContent=name;
    el.parentElement.title=(r.id===self.id?'Change bear · ':'Meet ')+name+' #'+bears[r.bear].number;
    el.parentElement.setAttribute('aria-label',el.parentElement.title);
    el.style.backgroundImage='url('+album.take(r.bear)+')';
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
    if(switched&&propSwitch&&!mode){propSwitch=false;props.open()}
    if(arrived){
      sound.stop();currentLine='';
      if(me.id!=='host')meetFriend('host',true);
    }
  }
  patrons?.reserve(members,visit.rows);
  if($('wealthGate')){
    if(switched&&gateRequest?.i===me.bear&&wealthTrait(bears[me.bear])){
      const {exhibit}=gateRequest;gateRequest=null;exit();enterGuest(exhibit);
    }else gate?.refresh();
  }
  partyFaces();
  if(mode==='bears')album.refresh();
  if(pose?.preview)previewStatus();
}
// Reserve the same landing on the host before the very first snapshot.
// A joining client can use it immediately, even before its first move.
function arrivalSpot(row,rows,seat=rows.length-1){
  // Try both sides of the host and avoid piling up at doors or paintings.
  const others=rows.filter(g=>g.wing===row.wing&&!g.privateSalon&&(row.wing!==ARCADE||(g.y>1.5)===upper));
  if(visit?.active&&!upper&&wing===row.wing)others.push(...shared.obstacles(row,areaNow(),6));
  const p=new V();
  let best=-1;
  const spots=[[-1.4,-.45],[-1.3,1.4],[1.4,-.45],[-1.5,-1.95],[1.5,-1.95],[0,1.65],[0,-1.7],[1.3,1.4],
    [-2.88,.76],[2.88,.76],[0,3.18],[-2.6,-2.94],[2.6,-2.94],[-3,-1.1],[3,-1.1]];

  for(let k=0;k<spots.length;k++){
    const [dx,dz]=spots[(k+seat)%spots.length];
    const q=new V(row.x+dx,upper?3.3:0,row.z+dz);constrain(q);
    if(wing===ARCADE&&!upper)clearGuards(q,.63);
    if(wing===ARCADE&&(bayFor(row)!==bayFor(q)||!arcadeSight(row,q)))continue;
    const gap=Math.min(...others.map(o=>separation(q,o)));
    if(gap>best){best=gap;p.copy(q)}
    if(gap>1.16)break;
  }
  clearSpace(p,others,1.16,upper?bridgeLimit:groundLimit);
  return p;
}
async function meetFriend(id,arrival=false){
  endTour();
  if(!visit?.active)return;
  if(id===visit.mine().id)return bearBook();
  if(!arrival&&games.state(visit)?.game==='seek')return notify('Find your friends on foot during hide and seek.');
  const target=visit.rows.find(r=>r.id===id);
  if(!target)return;
  if(!arrival)exit();
  if(target.privateSalon){if(!arrival)enterGuest();return}
  if(wing!==target.wing){
    if(target.wing===ROOF)await enterRoof();
    else if(target.wing===ARCADE)await enterArcade(bayFor(target));
    else if(target.wing===SALON)await enterSalon();
    else if(target.wing<0)await home();
    else await travel(target.wing);
  }
  if(!visit.active||target.wing!==wing)return;
  const row=visit.rows.find(r=>r.id===id);
  if(!row||row.wing!==wing)return;
  if(wing===ARCADE){upper=row.y>3;actors[player].root.position.y=upper?3.3:0}
  const actor=actors[player],p=actor.root.position;
  const slot=arrival?Math.max(0,visit.rows.findIndex(r=>r.id===visit.mine().id)-1):0;
  const mine=visit.mine();
  if(arrival&&mine.wing===row.wing)p.set(mine.x,mine.y||0,mine.z);
  else p.copy(arrivalSpot(row,visit.others(),slot));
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
// Each peer owns its walking input. Protect both the requested walk
// and the spaces between received samples, keeping floor levels separate.
function groundLimit(p){
  if(wing===ARCADE)return clearGuards(arcadeConstrain(p),.63);
  if(wing===ROOF)return clearSpace(p,deckSeats,1.14,deck.constrain);
  return constrain(p);
}
function syncWalk(dt){
  visit.move(walkState());
  const privateView=pose||observer||cinema||mode==='photo'||mode==='duet';
  if(!privateView)actors.forEach((a,i)=>{if(i!==player)a.root.visible=false});
  remote.step({me:visit.mine(),actor:actors[player],speech:visit.speech,frames:room.frames,guests:visit.others().filter(r=>!r.privateSalon),scene,wing,camera,dt,elapsed,show:!privateView&&showVisitors(),
    shadow:actors[player].shadow,host:'host',groundLimit,bridgeLimit,
    local:sharedSeat()?.eye||actors[player].root.position});
}
function soloAgain(){
  pauseVisitors();
  propSwitch=false;props?.clear();
  shared?.reset();
  for(const g of patrons?.guests??[]){g.offstage=false;g.stride=null;if(g.encounter?.shared)delete g.encounter}
  deckCrowd?.dispose();deckCrowd=null;
  remote.clear();meetView=null;games.end();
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
  const pos=actors[player].root.position;
  if(visit?.active)yaw=pi+Math.atan2(threshold.x-pos.x,-pos.z);
  updateBay();flash=.15;
}
// Entering the salon is always free. Only the separate exhibit form
// can request a wallet. Leave room to walk away when the visitor returns.
function throughDoor(){
  if(mode||emerge)return;
  if(actors[player].root.position.z> -2)standAt(threshold.x,-2.5,pi,-.08);
  enterGuest();
}
function enterGuest(exhibit=null){
  pauseVisitors();
  if(__PAGES__&&!mode&&!emerge){
    if(!bearMode||!wealthTrait(bears[members[player]])){
      gateRequest=null;
      gate=wealthGate({openPanel,close:closeButton,bears,face:printImage,taken:i=>visit?.taken(i),choose:i=>{
        if(visit?.active){gateRequest={i,exhibit};visit.choose(i);return}
        playBear(i);
        if(bearMode&&wealthTrait(bears[members[player]]))enterGuest(exhibit);
      }});
      return;
    }
    const exclude=visit?.active?visit.rows.map(r=>r.bear):members;
    props?.clear();
    clearTimeout(toastTimer);$('toast').style.display='none';
    guestSalon=openGuest({openPanel,exit,bears,exclude,shared,visit,me:members[player],face:printImage,music,reaction,exhibit:typeof exhibit==='string'?exhibit:null});
    recordPlay('salon');
  }
}
function closeBooth(){
  if(booth){booth.dispose();booth=null;resize()}
}
function openPanel(type,html){
  closeBooth();
  // Browsing a work holds the current leg and its timer until the viewer closes.
  if(tour&&type!=='printView'&&type!=='printZoom')endTour();
  pauseVisitors();
  if(guestSalon){guestSalon.dispose();guestSalon=null}
  reaction.stop();
  disposeDrawing();
  still=false;mode=type;overlay.className=type;overlay.innerHTML=html;overlay.hidden=false;hud.hidden=true;
  keys.clear();stick.set(0,0);if(!tour)autowalk=null;sound.stop();
  musicState();overlay.scrollTop=0;fillFaces(overlay);
  overlay.querySelector('button')?.focus({preventScroll:true});
}
function exit(){
  closeBooth();
  gate=gateRequest=null;
  if(studioSession)releaseSession();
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
    (__PAGES__&&fullHouse?'<p>Auto tour visits every lightbox. Tap the number to inspect a work, or move to take over.</p>':'')+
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
  $('location').textContent=wing===ROOF?'MARINA BAY ROOFTOP':wing<0?'MARINA BAY GALLERY':wing===SALON?'JAY CHOU TRIBUTE':wing===ARCADE?'GRAND LIGHTBOX HALL':halls[wing];
  $('pointArt').hidden=!inTribute()||!actors[player].point;
  salonControls(inTribute(),wing===ARCADE);bay=-1;musicState();
  document.body.dataset.level=wing===ROOF?'roof':wing===ARCADE?'salons':wing===SALON?'theatre':'art';
}
function moveTo(next,number){
  endTour();
  pauseVisitors();
  props?.clear();
  if(wing===ROOF){
    deckCrowd?.dispose();deckCrowd=null;swimClub?.leave();inPool=false;drift.set(0,0,0);
    delete document.body.dataset.pool;
    for(const a of actors){dryActor(a.root);a.root.userData.localSwimmer=false;a.root.userData.pose=''}
  }
  if(wing!==number){upper=false;ride=walkShow=null;emote='';if(wing===ARCADE)guide=-1}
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
  endTour();
  aimDrag=null;
  const root=actors[player].root;
  drift.set(0,0,0);
  root.position.set(x,0,z);constrain(root.position);root.rotation.y=heading+pi;
  if(visit?.active&&[SALON,ROOF,ARCADE].includes(wing)){
    const me=visit.mine(),slot=Math.max(0,visit.rows.indexOf(me));
    const peers=visit.others().filter(p=>p.wing===wing&&!p.privateSalon&&!(p.y>1.5));
    // Reserve different landing positions even during simultaneous map jumps.
    if(slot){
      const lateral=[0,-1,1,-2,2][slot%5];
      root.position.x+=1.43*lateral;
      root.position.z+=(z>3?-1:1)*1.43*Math.floor(slot/5);
    }
    clearSpace(root.position,peers,1.22,groundLimit);
  }
  meetView=null;yaw=heading;pitch=tilt;first=eyes;range=targetDistance=3.75;updateView();
  autowalk=null;keys.clear();stick.set(0,0);nearest=null;
  studyView=null;$('interact').hidden=true;
}
function recitalSpot(view){
  if(view==='records'){
    standAt(1.05,3.6,pi/2-.08,-.35);
    studyView='records';
  }else if(view==='wall'){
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
  bay=next;roomStamp(bay);
  if(upper){$('location').textContent='SKY BRIDGE';return}
  $('location').textContent=salons[bay].name.toUpperCase();
  $('pageLabel').textContent=(bay+1)+' / '+bays;
}
function entranceView(){
  const p=camera.position;
  return __PAGES__&&wing===ARCADE&&first&&!upper&&!studyView&&!pose&&!observer&&
    Math.cos(yaw)<-.58&&Math.abs(p.x-threshold.x)<2.48&&p.z> -7.65&&threshold;
}
async function buildArcade(){
  const hall=new T.Scene(),space=makeArcade(hall),lounge=furnishSalons(hall);
  const portraits=__PAGES__?jayGallery(hall):null;
  const boothSign=__PAGES__?boothDoor(hall):null;
  const radios=__PAGES__?guardRadios():null;
  const pictures=await fillArcade(hall),door=__PAGES__?velvetDoor(hall,radios):null;
  const patrols=__PAGES__?createPatrols(hall,ARCADE,radios):null;
  treasures=miniTreasures(hall);
  arcade={scene:hall,room:{...space,portraits,boothSign,radios,seats:lounge.seats,service:lounge.service,frames:pictures.frames,step(time,dt){
    const focus=actors[player].root.position;
    door?.step(time,dt,camera.position,focus,shared?.roster?shared.time??time:time,shared);
    if(patrols&&(!visit?.active||shared.controls(bayFor(focus)))&&document.body.dataset.ready==='yes'&&showVisitors()&&!cinema&&!observer&&!pose&&!walkShow&&mode!=='photo'&&mode!=='duet'){
      patrols.step(time,dt,camera.position,focus,patrons?.guests,shared,mobile||low,entranceView(),visit?.active?remote.ground:[]);
    }else patrols?.hide();
    if(boothSign)boothSign.root.visible=bayFor(focus)===0;
    portraits?.step(camera);
    lounge.step(time,camera);space.step(time,dt,camera,light,low,pictures.frames);pictures.step(time,camera);
    treasures.step(time,actors[player].root.position,hunting&&!upper);
  }}};
}
async function enterArcade(index=0,print=-1){
  if(!fullHouse)return;
  if(!arcade){
    openPanel('building','<div class="panel"><div class="caps">'+bays+' salons · '+hangingCount+' lightboxes</div><h2>Lighting the gallery…</h2></div>');
    await frame();
    try{
      await buildArcade();
    }catch(error){
      console.error(error);exit();notify('Could not open the lightbox hall. Please retry.');return;
    }
  }
  exit();
  upper=false;ride=null;bay=-1;
  guide=-1;curator=null;walkShow=null;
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
      if(__PAGES__)space.records=jayBalcony(hall);
      salon={scene:hall,room:space};
    }
    exit();moveTo(salon,SALON);recitalSpot(view==='show'?'entry':view);schedule(true);flash=.28;
    if(view==='show')trip('show');
  }catch(error){console.error(error);home();notify('The exhibition could not load. Try opening the file in Chrome.')}
}
function inspect(i,wall=false,announce=true){
  showPrint(i,openPanel,closeButton,wall);
  if(printNumbers[i]&&mode==='printView')recordPlay('art');
  reaction.show(announce);
  if(printNumbers[i])engagement(overlay.querySelector('.labelText'),printNumbers[i]);
}
function turnArt(delta){
  if(mode==='vvip')return guestSalon?.turnArt(delta);
  if(mode==='jay')return overlay.querySelector('[data-jdir="'+delta+'"]')?.click();
  if(mode!=='printView'&&mode!=='printZoom')return;
  const i=offsetPrint(delta);
  if(i==null||i===currentPrint())return;
  if(mode==='printView')return inspect(i);
  openPanel('printZoom',closeButton+zoomPrint(i));
  if(printNumbers[i])recordPlay('art');
}
artSwipe(overlay,turnArt);
function openCollection(){
  $('toast').style.display='none';browse(openPanel,closeButton,overlay,true);
}
async function toFrame(){
  const id=currentPrint();
  if(wing!==SALON&&wing!==ARCADE||upper)return enterArcade(0,id);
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
  if(wing!==SALON)return;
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
    '<div class="skyLinks">'+tool('roof','Infinity pool')+tool('lift','Glass lift')+tool('theatre','Theatre')+tool('jay','Jay Collection')+'</div>'+volumes+newWorks+entrance+'<div class="salonGrid">'+tiles+'</div></section>');
}
function trip(cmd){
  if(mode||emerge)return;
  if(cmd==='arcade')return enterArcade();
  if(wing===ROOF&&!['music','list','shine'].includes(cmd))return cmd==='map'?salonMap():enterSalon(cmd);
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
  recordPlay('art');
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
async function visitArtwork(i){
  if(wing>=0){if(!await home())return}else exit();
  const f=i===-1?room.frames.find(f=>f.sketch&&f.i===1):room.frames.find(f=>!f.sketch&&f.i===i);
  const dest=f.point.clone().addScaledVector(f.normal,i===-1?3.43:2.24);dest.y=0;
  constrain(dest);actors[player].root.position.copy(dest);
  yaw=Math.atan2(f.normal.x,f.normal.z);pitch=-.17;first=true;updateView();
  if(i!==-1)showArt(i,false);
  else notify('Select a pencil drawing, then choose See in colour');
}
function switchTo(i,fromArt=false){
  endTour();
  pauseVisitors();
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
async function groupPhoto(){
  if(wing>=0&&!await home())return;
  photoRestore=actors.map(a=>({p:a.root.position.clone(),r:a.root.rotation.y}));
  openPanel('photo','<div class="actionbar">'+action('save','Save photo '+svg('camera'))+action('close','Back to gallery','secondary')+'</div>');
}
function save(){
  const out=document.createElement('a');
  look();draw();
  out.href=world.toDataURL('image/png');
  out.download='PhantaBear — '+(pose?badgeName(pose.id):'All six of us')+'.png';
  out.click();shutterFeedback();notify(pose?'Portrait captured':'Group photo captured');
}
function updateView(){
  $('view').querySelector('span').textContent=first?'Third person':'First person';
}
function changeView(){
  if(meetView?.art){props.stop();meetView=null}
  studyView=null;first=!first;pitch=first?0:.125;updateView();notify(first?'First person':'Third person');
}
async function buildLobby(){
  const hall=new T.Scene();hall.background=new T.Color(0xffeebc);
  const key=new T.DirectionalLight(0xffecd4,1.65);key.position.set(-3,6,-2);
  hall.add(key,new T.HemisphereLight(0xfff8f0,0xddd9ea,1.85));
  lobby={scene:hall,room:await makeRoom(hall)};
}
async function home(){
  if(!lobby){
    openPanel('building','<div class="panel"><h2>'+words('Loading paintings','正在加载画作','正在載入畫作')+'</h2></div>');
    await frame();
    try{await buildLobby()}
    catch(error){
      console.error(error);exit();
      notify(words('Could not open the lobby. Please try again.','无法打开大厅，请重试。','無法打開大廳，請重試。'));
      return false;
    }
  }
  exit();moveTo(lobby,-1);$('toast').style.display='none';yaw=0;pitch=.125;first=false;updateView();range=targetDistance=3.75;
  const root=actors[player].root;root.position.set(start.x,0,start.z);root.rotation.y=pi;
  schedule(true);return true;
}
overlay.addEventListener('click',e=>{
  if(e.target.closest('a[href]'))return;
  const cmd=e.target.closest('[data-cmd]')?.dataset.cmd;
  if(mode==='building')return;
  if(mode==='printZoom')return e.target===overlay?exit():inspect(currentPrint(),false,false);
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
  if(__PAGES__&&cmd==='door')return goDoor();
  if(cmd==='findBox')return enterArcade(0,currentPrint());
  if(cmd==='locate')return toFrame();
  if(cmd==='shelves')return browse(openPanel,closeButton,overlay);
  if(cmd==='magnify')return openPanel('printZoom',closeButton+zoomPrint());
  if(cmd.startsWith('collect-'))return inspect(Number(cmd.slice(8)),mode==='salonMap');
  if(cmd==='older'||cmd==='newer')return turnArt(cmd==='older'?-1:1);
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
  if(wing===ROOF){
    actors.filter((_,i)=>i!==player).forEach((a,k)=>{
      const [x,z]=[[-4.55,5.3],[5,4.1],[-4.9,8.6],[8.85,7.2],[-11,-4]][k];
      a.root.position.set(x,0,z);a.root.rotation.y=-Math.sign(x)*.82;a.speed=0;
    });return;
  }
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
  if(ride){travelVertical(dt);return}
  if(walkShow){advanceRunway(dt);return}
  const held=(...codes)=>codes.some(code=>keys.has(code))?1:0;
  const right=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+stick.x;
  const forward=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')-stick.y;
  const spin=(held('KeyQ')-held('KeyR'))*dt*1.85;
  if(studyView?.seat)studyView.yaw+=spin;
  else yaw+=spin;
  const v=new V(right*Math.cos(yaw)-forward*Math.sin(yaw),0,-forward*Math.cos(yaw)-right*Math.sin(yaw));
  if(v.lengthSq()>.0025){endTour();autowalk=null;emote='';guide=-1}
  if(tour){
    if(wing!==ARCADE||upper)endTour();
    else if(advanceTour(a,dt))return;
  }
  let traffic=wing===ROOF?deckSeats:null;
  if(__PAGES__&&bearMode&&visit?.active&&!sharedSeat()&&(autowalk||v.lengthSq()||drift.lengthSq())){
    // Steer only around players sharing this floor. The sender still owns
    // the other player's position.
    const peers=visit.others().filter(g=>!g.privateSalon&&g.wing===wing&&
      (wing!==ARCADE||(g.y>1.5)===upper)&&Math.abs(g.x-p.x)<3&&Math.abs(g.z-p.z)<3);
    if(!upper)peers.push(...shared.obstacles(p,areaNow()));
    if(peers.length)traffic=traffic?peers.concat(traffic):peers;
  }
  if(autowalk){
    autowalk=walkTarget(p,autowalk,traffic,dt,constrain);
    if(!autowalk)drift.set(0,0,0);
  }
  if(autowalk){
    v.copy(autowalk).sub(p);v.y=0;
    if(v.length()<.13){v.set(0,0,0);autowalk=autowalk.next??null}
    else v.normalize();
  }
  if(studyView&&(v.lengthSq()>.0025||!studyView.seat&&spin))studyView=null;
  if(v.lengthSq()>1)v.normalize();
  const ox=p.x,oz=p.z;
  const sprint=held('ShiftLeft','ShiftRight'),stride=sprint?3.9:2.08;
  if(skating()&&!(wing===ROOF&&waterDepth(p)>.02)){
    // Keep momentum between pushes without overshooting tap destinations.
    const rolling=v.lengthSq()>.001;
    const top=autowalk?Math.min(4.26,p.distanceTo(autowalk)*6):4.26;
    drift.lerp(v.multiplyScalar(top),1-Math.exp(-dt*(autowalk?20:rolling?5.7:3.8)));
    if(!rolling&&drift.lengthSq()<.003)drift.set(0,0,0);
    p.addScaledVector(drift,dt);v.copy(drift);
  }else if(wing===ROOF&&bearMode&&waterDepth(p)>.02){
    // Drag gives the last stroke some glide, with extra damping at a stop.
    drift.lerp(v.multiplyScalar(sprint?2.6:1.62),1-Math.exp(-dt*(v.lengthSq()>.001?7.5:11)));
    p.addScaledVector(drift,dt);
    v.copy(drift);
  }else{
    p.addScaledVector(v,dt*stride);
    drift.copy(v).multiplyScalar(stride);
  }
  if(traffic)playerStep(p,{x:ox,z:oz},traffic,dt,constrain,!autowalk);
  else constrain(p);
  if(__PAGES__&&wing===ARCADE&&!upper){
    clearGuards(p,.63);
    if(!tour&&p.z> -1.16&&Math.abs(p.x-threshold.x)<.98&&p.z>oz&&oz<=-1.16)return throughDoor();
  }
  a.speed=dt?Math.hypot(p.x-ox,p.z-oz)/dt:0;
  if(v.lengthSq()>.005){
    const r=a.root.rotation;
    const intent=turn(r.y,Math.atan2(v.x,v.z),1-Math.exp(-dt*15));
    r.y=walkYaw(r.y,p.x-ox,p.z-oz,dt,intent);
  }
}
function stepFriends(dt) {
  if(wing===ROOF){
    const occupied=[actors[player].root.position,...deckSeats];
    const at=[[-4.55,5.3],[5,4.1],[-9.3,11.38],[8.85,7.2],[-11,-4]];
    actors.filter((_,i)=>i!==player).forEach((a,k)=>{
      const [x,z]=at[k],t=elapsed*.38+k*2;
      const dest=a.encounter;
      a.root.userData.pose=dest?dest.pose||'':['camera','wave','sitCoffee','coffee','camera'][k];
      if(k===2){
        a.root.position.set(x,.5,z);a.root.rotation.y=pi+.07*Math.sin(t);a.speed=0;return;
      }
      const p=a.root.position,dx=(dest?.x??x+.46*Math.sin(t))-p.x,dz=(dest?.x!=null?dest.z:z+.25*Math.cos(t))-p.z;
      const d=Math.hypot(dx,dz),r=a.root.rotation,placed=a.deckHome===k;
      const pivot=placed?turnForVisit(a,dx,dz,dt):null;
      const step=!placed?1:pivot!=null?0:Math.min(1,dt*1.92/(d||1));
      const next={x:p.x+dx*step,z:p.z+dz*step};
      steer(next,p,occupied,1.16,placed?dt:0,deck.constrain,{x:p.x+dx,z:p.z+dz});
      const ux=next.x-p.x,uz=next.z-p.z;
      p.set(next.x,0,next.z);occupied.push(p);
      a.speed=placed&&dt?Math.min(3,Math.hypot(ux,uz)/dt):0;
      const facing=dest?.look?Math.atan2(dest.look.x-p.x,dest.look.z-p.z):-Math.sign(x)*.82+Math.sin(t)*.28;
      const idle=pivot??turn(r.y,facing,Math.min(1,dt*6));
      r.y=placed?walkYaw(r.y,ux,uz,dt,idle):facing;
      a.deckHome=k;
    });return;
  }
  if(inTribute()){
    const key=areaNow(),controlled=visit?.active&&shared.controls(key);
    if(controlled)return;
    const nearby=visit?.active?visit.others().filter(g=>g.wing===wing&&!g.privateSalon&&g.y<1.5):[];
    return visitors.step(dt,galleryCast(),gallerySeat(),nearby,-1);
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
    const idle=turn(a.root.rotation.y,direction,1-Math.exp(-dt*7));
    a.root.rotation.y=walkYaw(a.root.rotation.y,p.x-prev.x,p.z-prev.z,dt,idle);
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
  if(studioSession||walkShow){
    fov=shootView(p,aspect);
  }else if(cinema){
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
  }else if(studyView?.relax&&mode!=='photo'){
    const eye=studyView.seat.eye,angle=studyView.yaw+pi;
    // On a narrow screen, ease the camera back to include the serving bear.
    const guest=shared?.companion||life?.companion||visit?.others().find(r=>r.wing===wing&&r.action?.target===members[player]&&separation(eye,r)<4);
    const focus=studyView.focus??=eye.clone();
    const blend=1-Math.exp(-dt*6);
    focus.x+=((guest?(eye.x+guest.x)/2:eye.x)-focus.x)*blend;
    focus.z+=((guest?(eye.z+guest.z)/2:eye.z)-focus.z)*blend;
    const distance=guest?3.7+Math.max(0,.96-aspect)*2.45:2.6+Math.max(0,.96-aspect)*1.1;
    const pull=studyView.pull=T.MathUtils.lerp(studyView.pull??distance,distance,blend);
    camera.position.copy(focus).addScaledVector(new V(Math.sin(angle),0,Math.cos(angle)),pull);
    camera.position.y=1.85;
    camera.lookAt(focus.x,1.2+studyView.pitch,focus.z);
    actors.forEach((a,i)=>a.root.visible=i===player);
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
      if(first&&!meetView.art||yaw!==meetView.yaw||actors[player].speed>.01||(meetView.trick?!props.packet(members[player],wing):!visit.rows.some(g=>g.id===meetView.id&&g.wing===wing)))meetView.releasing=true;
      if(meetView.releasing)meetView.weight*=Math.exp(-dt*7);
      if(meetView.weight<.01)meetView=null;
    }
    const center=meetView?p.clone().lerp(meetView.mid,meetView.weight):p;
    // Ease toward a two-shot while a bear invites us. Never change yaw,
    // zoom preference or the walking anchor. Respect walls and user input.
    const guest=shared?.companion||life?.companion;
    const blend=1-Math.exp(-dt*5);
    companionFrame+=((guest&&!first?1:0)-companionFrame)*blend;
    const side=guest?((guest.x-p.x)*dir.z-(guest.z-p.z)*dir.x)*.5:0;
    companionSide+=((first?0:clamp(side,-1,1))-companionSide)*blend;
    fov+=companionFrame*Math.max(0,1-aspect)*14;
    const dist=boom(center,dir.x,dir.z,range*Math.cos(pitch));
    const hidden=first||dist<.91;
    const immersed=wing===ROOF&&bearMode?waterDepth(p):0;
    const y=(wing===ARCADE?p.y:0)+(hidden?head:Math.min(5.14,Math.max(.31,1.46+(wing===ARCADE?0:p.y*.55)+dist*Math.tan(pitch))));
    actors[player].root.visible=!hidden;
    const eye=immersed?Math.max(.38,y-(hidden?.775:.23)*immersed):y;
    camera.position.set(hidden?p.x:center.x,eye,hidden?p.z:center.z).addScaledVector(dir,hidden?0:dist);
    // Offset the shoulder view without sliding the camera through the walls.
    if(inTribute()&&!hidden&&wing!==ROOF&&!upper&&!ride){
      const shoulder=(Math.min(1.26,aspect*.93)*(1-companionFrame)-companionSide)*Math.min(1,(dist-.91)/1.9)*(1-(meetView?.weight||0));
      camera.position.x-=dir.z*shoulder;
      camera.position.z+=dir.x*shoulder;
      constrain(camera.position,.1);
      if(wing===ARCADE&&companionFrame>.01)clearGuards(camera.position,.62);
    }
    if(studyView==='records')camera.position.y=4.14;
    if(studyView==='wall')camera.position.y=2.61;
    if(studyView==='side')camera.position.y=1.5;
    if(studyView==='piano')camera.position.y=2.35;
    if(studyView)actors.forEach(a=>a.root.visible=false);
    camera.rotation.order='YXZ';camera.rotation.set(-pitch,yaw,0);
    if(tour&&!hidden){
      // Lift the eye over the hat as the bear stops. Aim slightly above its
      // shoulders to keep the complete lightbox in the clear part of the view.
      camera.rotation.x+=clamp((pitch-.18)*.46,0,.12);
      fov=Math.max(fov,innerHeight<=550?69:63);
    }
    if(!hidden&&y===.31)camera.lookAt(p.x,1.54,p.z);
    if(meetView?.art&&!meetView.releasing){
      actors[player].root.visible=true;
      camera.position.copy(meetView.eye);camera.lookAt(meetView.focus);
      fov=clamp(51+Math.max(0,1-aspect)*34,51,82);
    }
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
  if(mode||emerge||ride||walkShow||tour){$('interact').hidden=true;nearest=null;return}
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
      if(d<2.72&&d<best){best=d;found={type:'seat',source:seat,label:canLounge()?words('Take a seat','坐下来','坐下來'):undefined}}
    }
  }
  if(__PAGES__&&wing===ARCADE&&!studyView&&Math.abs(position.x-threshold.x)<2.48&&position.z> -7.65&&
    Math.cos(yaw)<-.58&&screen(threshold,1.7).visible)found={type:'door',source:threshold};
  if(wing===SALON&&position.z>8.23&&Math.cos(yaw)<-.55)found={source:room.wall,type:'prints'};
  if(wing===0&&position.z> -2.2&&Math.abs(position.x)<2.5)found={source:lobby,type:'lobby'};
  const cue=!studyView?.seat&&nearCue(position);
  if(cue)found={type:'sky',source:cue[0],label:cue[1]};
  else if(upper)found=null;
  if(nearest?.source===found?.source)return;
  nearest=found;
  $('interact').hidden=!found;
  if(!found)return;
  const actions={door:'Enter VVIP',seat:'View from seat',leaveSeat:'Return to walk',prints:'Browse prints',lobby:'Return to lobby'};
  const i=found.i;
  const label=found.label??actions[found.type]??(found.type==='talk'?'Talk to '+actorName(i):
    'View '+(wing<0?titles[i]:wing===SALON?slotName(i):wing===ARCADE?printTitle(i):works[i].title));
  $('interact').innerHTML='<kbd>E</kbd> '+label;
}
function interact(){
  if(!nearest||mode)return;
  if(nearest.type==='sky')return command(nearest.source);
  if(nearest.type==='door')return throughDoor();
  if(nearest.type==='seat'){
    const seat=nearest.source;
    if(canLounge())return rest(seat);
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
  if(wing===ARCADE&&hunting&&treasures?.finds[bay]?.visible&&ray.intersectObject(treasures.finds[bay],true).length){
    if(!hover)command('found');return true;
  }
  const portrait=wing===ARCADE&&!upper&&room.portraits?.pick(ray);
  const sign=wing===ARCADE&&!upper&&room.boothSign?.pick(ray);
  if(!hover&&shared&&bearMode&&inTribute()&&!games.state(visit)){
    const hit=pickShowOff(ray,scene,actors[player].root,22);
    if(__PAGES__&&wing===ARCADE&&!upper&&!hunting&&room.radios.tap(ray.ray,elapsed,Math.min(12,hit?.distance??Infinity),shared)){
      notify(words('“Radio check.”  ·  “Loud and clear.”','“信号测试。”  ·  “收到，声音清晰。”','「訊號測試。」  ·  「收到，聲音清晰。」'));
      return true;
    }
    if(hit&&(wing!==ARCADE||arcadeSight(camera.position,hit.point))){
      const frames=room.frames.map(f=>f.mesh);
      if(wing===SALON)frames.push(room.wall);
      const wall=ray.intersectObjects(frames,false)[0];
      if((!wall||hit.distance<wall.distance)&&(!portrait||hit.distance<portrait.distance)){
        shared.show(hit.root,hit.kind);return true;
      }
    }
  }
  if(__PAGES__&&wing===ARCADE&&bay===0&&ray.ray.direction.z>.05){
    const t=(threshold.z-camera.position.z)/ray.ray.direction.z;
    const q=ray.ray.at(t,new V());
    if(t>0&&(!portrait||t<portrait.distance)&&Math.abs(q.x-threshold.x)<2.34&&q.y>0&&q.y<4.81&&arcadeSight(camera.position,q,true)){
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
    const record=room.records?.(ray);
    if(record){
      if(!hover)jayArchive({openPanel,closeButton,overlay},record.tab,record.index);
      return true;
    }
    const rear=ray.intersectObject(room.wall,false)[0];
    if(rear){
      if(!hover)inspect(Math.floor(rear.faceIndex/2),true);
      return true;
    }
  }
  const hit=ray.intersectObjects(room.frames.filter(f=>wing<0||inTribute()||works[f.i].bay===wing).map(f=>f.mesh),false)[0];
  if(sign&&(!hit||sign.distance<hit.distance)&&(!portrait||sign.distance<portrait.distance)&&arcadeSight(camera.position,sign.point)){
    if(!hover)command('booth');
    return true;
  }
  if(portrait&&(!hit||portrait.distance<hit.distance)){
    if(!hover)jayArchive({openPanel,closeButton,overlay},portrait.tab,portrait.index);
    return true;
  }
  if(canLounge()){
    const furniture=furnitureHit(ray.ray,room,bay,hit?.distance);
    if(furniture){
      if(!hover)rest(furniture);
      return true;
    }
  }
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
    const pt=ray.ray.intersectPlane(upper?new T.Plane(up,-3.3):ground,new V());
    if(pt&&(wing===ROOF||upper)){autowalk=constrain(pt);return false}
    if(pt&&wing===ARCADE){
      if(Math.abs(pt.x)<arcadeWidth&&pt.z<0&&pt.z>-arcadeLength&&arcadeSight(camera.position,pt)){
        endTour();
        const path=arcadePath(actors[player].root.position,constrain(pt));
        autowalk=path.reduceRight((next,p)=>Object.assign(new V(p.x,0,p.z),{next}),null);
      }
    }else if(pt&&(wing<0?Math.abs(pt.z)<6.5&&Math.abs(pt.x)<5.4:wing===SALON?Math.abs(pt.x)<7&&pt.z<10&&pt.z>-9:pt.z<0&&pt.z>-96&&Math.abs(pt.x)<12))autowalk=constrain(pt);
  }
  return false;
}
function resize(){
  if(booth)return booth.resize();
  still=false;
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  if(observer)frameDialogue();
  if(studyView==='wall'&&!mode)recitalSpot('wall');
  renderer.setPixelRatio(Math.min(devicePixelRatio,quality===2?1.65:low?1.1:1.45,Math.sqrt((low?810000:2150000)/(innerWidth*innerHeight)))*scale);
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
  hud.addEventListener('roomtyping',()=>{
    release();drift.set(0,0,0);
    if(tour){tour.paused=true;paintTour()}
    else autowalk=null;
  });
  bindFitView(()=>{
    release();if(!tour)autowalk=null;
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
    aimDrag=null;tap=null;world.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,yaw:studyView?.yaw??yaw,pitch:studyView?.pitch??pitch,theta:pose?.theta,tilt:pose?.tilt};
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
      const next=drag.yaw-(e.clientX-drag.x)*.0055;
      const tilt=clamp(drag.pitch+(first?1:-1)*(e.clientY-drag.y)*.004,-1.13,1.04);
      if(mobile&&fullHouse&&!ride&&guide<0&&!matchMedia('(prefers-reduced-motion: reduce)').matches)aimDrag={yaw:next,pitch:tilt};
      else{yaw=next;pitch=tilt}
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
      if(walkShow){walkShow=null;return}
      if(pose?.preview)return backToPrint();
      if(mode==='printZoom')inspect(currentPrint(),false,false);
      else if(mode==='zoom')returnToArt();
      else if(mode)exit();
      else if(tour)endTour();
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
      if((mode==='printView'||mode==='printZoom'||mode==='jay'||mode==='vvip'&&overlay.querySelector('.gViewing'))&&
          ['ArrowLeft','ArrowRight'].includes(code))return turnArt(code==='ArrowLeft'?-1:1);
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
    if(tour&&/^(Key[WASDXZ]|Arrow(Up|Down|Left|Right))$/.test(code))endTour();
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
    if(code==='KeyY'&&props)command('props');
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
async function enterRoof(){
  exit();
  if(!deck){
    openPanel('building','<section class="panel"><h2>Going up to the pool…</h2></section>');
    await frame();
    deck=createRooftop({mobile});shared?.applySky();
    swimClub=poolCompany(deck.scene,bears,studio);
    catwalk=runway(deck.scene);
    deck.room={frames:[],seats:[],setCasters(){},setReflections(){},
      step(t,dt){
        const online=visit?.active;
        if(online){
          deckCrowd??=galleryGuests(scene,studio,bears,actors[player].shadow,3,
            ()=>deckPlayers(bears.length,visit.rows),false);
          deckCrowd.reserve(members,visit.rows);
          shared.animate(deckCrowd.guests,dt,-2);
          deckCrowd.step(shared.time??t,true,!pose&&!walkShow&&
            deckCrowd.guests[0].root.position.z>2.9,camera.position,low);
        }
        swimClub.step(t,dt,camera,low,members,online?visit.rows:[],actors[player].root.position,
          !!(studioSession?.group&&!online)||!!walkShow||!!pose,online?shared.time:null,online?remote.ground:[],online?shared:null);
        deck.step(t,dt,camera,low);
      }};
    exit();
  }
  walkShow=null;moveTo(deck,ROOF);standAt(deck.spawn.x,deck.spawn.z,0,.1,true);
  schedule(true);flash=.13;
}
async function deepLink(key){
  if(!fullHouse||guestSalon?.locked||ride||emerge||mode==='building')return;
  if(key==='#photo-booth')return command('findBooth');
  if(key==='#rooftop')return enterRoof();
  if(key==='#bridge')return command('bridge');
  if(key==='#passport')return command('passport');
  const frame=key.match(/^#bear-(\d{1,5})$/);
  if(frame){
    const i=printNumbers.indexOf(String(Number(frame[1])));
    if(i<0)return notify('This print has left the collection.');
    exit();return inspect(i,true,false);
  }
  const guest=key.match(/^#exhibition-([a-f0-9]{32})$/);
  if(guest){exit();enterGuest(guest[1])}
}
async function goDoor(){if(wing!==ARCADE||upper)await enterArcade();atEntrance()}
function budget(ms){
  if(ms>210||ms<1||quality!==0||ride)return;
  perfMs+=ms;perfFrames++;
  if(perfMs<2800)return;
  const fps=perfFrames*1000/perfMs;
  perfMs=perfFrames=0;
  const last=scale,old=low;
  if(fps<29){low=true;scale=Math.max(.68,scale-.1)}
  if(fps>51){scale=Math.min(1,scale+.05);if(scale===1&&!mobile)low=false}
  if(old!==low||last!==scale)resize();
}
function floorMenu(){
  openPanel('club',card(closeButton,'Glass lift','<p>Lotus Garden · Passenger lift</p><div class="skyGrid">'+
    tool('roof','R  ·  Infinity pool','bayButton')+tool('bridge','2  ·  Sky bridge')+tool('pond','1  ·  Lotus Garden')+tool('library','Spiral stairs')+'</div>'));
}
async function upright(kind,up){
  exit();const spiral=kind==='stairs';
  if(wing!==ARCADE)await enterArcade(spiral?3:4);
  upper=false;studyView=autowalk=meetView=walkShow=null;keys.clear();stick.set(0,0);
  actors[player].speed=0;first=true;pitch=.06;updateView();
  ride={spiral,up,t:0};bay=-1;travelVertical(0);
}
function travelVertical(dt){
  const p=actors[player].root.position;
  const {spiral,up}=ride;
  ride.t+=dt/(matchMedia('(prefers-reduced-motion: reduce)').matches?.1:spiral?3.15:2.1);
  const k=clamp(ride.t,0,1),ease=k*k*(3-2*k),u=up?ease:1-ease;
  if(spiral){
    stairs(u,p);yaw=4.21*u+(up?-pi/2:pi/2);actors[player].speed=2;
  }else{
    const level=.31+2.83*u;
    salonLift(level,Math.min(1,Math.abs(2*k-1)**6));
    p.set(0,level+.19,-33);yaw=pi;
  }
  if(k===1){
    ride=null;upper=up;salonLift(up?3.14:.31,1);
    if(up){
      standAt(spiral?20.1:1.36,-33,spiral?pi/2:-pi/2,.05);
      p.y=3.3;
    }else standAt(spiral?22:0,-29.4,pi,.08);
    bay=-1;updateBay();actors[player].speed=0;
    notify(up?'Sky bridge · Walk across to the other landing':spiral?'Reading Room':'Lotus Garden');
  }
}
function nearCue(p){
  if(wing===ROOF){
    if(Math.hypot(p.x,p.z-13)<3.35)return ['lift','Glass lift'];
    if(!bearMode||!__PAGES__)return;
    if(inPool)return ['dry','Climb out'];
    if(Math.abs(p.x)<11.8&&p.z<6.1)return ['swim','Swim'];
    return;
  }
  if(wing!==ARCADE)return;
  if(upper){
    if(p.x<2.85)return ['lift','Glass lift'];
    if(p.x>18.9)return ['descend','Walk downstairs'];
    return;
  }
  if(hunting&&treasures?.finds[bay]?.visible&&separation(p,treasures.finds[bay].position)<2.15)return ['found','Collect gold bear'];
  if(bay===0&&room.boothSign&&separation(p,boothSpot)<6.12&&screen(boothSpot,1.9).visible)return ['booth','Photo booth'];
  if(bay===4&&Math.hypot(p.x,p.z+29.5)<2.9)return ['lift','Glass lift'];
  if(bay===3&&Math.hypot(p.x-22,p.z+29.5)<3.6)return ['stairs','Climb spiral stairs'];
  if(bay===6&&Math.hypot(p.x+22,p.z+51.6)<3.1)return ['coffee','Coffee break'];
}
function releaseSession(){
  const old=studioSession;
  studioSession=null;emote='';
  if(deck?.risers)deck.risers.visible=false;
  for(const [i,a] of actors.entries()){
    a.root.userData.pose='';
    a.root.position.copy(old.loc[i]);a.root.rotation.y=old.turn[i];
  }
  first=old.first;updateView();
}
function photoMode(group=false){
  exit();walkShow=null;studyView=autowalk=meetView=null;
  const p=actors[player].root.position;
  studioSession={first,group,loc:actors.map(a=>a.root.position.clone()),turn:actors.map(a=>a.root.rotation.y)};
  const groupShot=group&&!visit?.active;
  if(groupShot){
    if(!deck.risers){
      const step=new T.Mesh(new T.BoxGeometry(5.35,.84,1.63),new T.MeshStandardMaterial({color:0x762144,roughness:.58}));
      step.position.set(0,.42,3.73);
      const gold=new T.Mesh(new T.BoxGeometry(5.4,.035,1.66),new T.MeshStandardMaterial({color:0xffd996}));
      gold.position.y=.42;step.add(gold);deck.scene.add(step);deck.risers=step;
    }
    deck.risers.visible=true;
    actors.forEach((a,i)=>{
      const u=(i%3-1)*(i<3?1.64:1.33);
      a.root.position.set(u,i<3?.86:0,i<3?3.73:5.62);a.root.rotation.y=-u*.1;
      a.root.userData.pose=poses[i];
    });
  }else actors[player].root.rotation.y=yaw;
  emote='wave';until=Infinity;
  openPanel('postcard','<div class="skyCamera">'+tool('snap','Save photo','lit')+tool('nextpose','Pose')+tool('wide','Zoom')+(wing===ARCADE?tool('cycle','Light'):'')+tool('close','Done')+'</div>');
}
function shootView(p,aspect){
  const m=studioSession,group=m?.group&&!visit?.active;
  const angle=group||walkShow?0:yaw,dx=Math.sin(angle),dz=Math.cos(angle);
  let center=group?new V(0,0,4.65):p;
  if(m?.group&&visit?.active){
    const near=visit.others().filter(g=>g.wing===wing&&separation(p,g)<7);
    center=p.clone();for(const r of near){center.x+=r.x;center.z+=r.z}
    center.x/=near.length+1;center.z/=near.length+1;
  }
  const d=(walkShow?4.25:m.group?5.35:3.25)*(m?.wide?1.34:1);
  const dist=m?.group?Math.min(8.45,Math.max(d,3.7/aspect)):d;
  camera.position.set(center.x+dx*dist,group?4.47:p.y+2.02,center.z+dz*dist);
  if(!group&&wing===ARCADE)camera.position.set(center.x+dx*boom(center,dx,dz,d),p.y+1.85,center.z+dz*boom(center,dx,dz,d));
  if(wing===ROOF&&camera.position.z>13.26&&Math.abs(camera.position.x)<2.75)camera.position.z=13.26;
  camera.lookAt(center.x,group?1.46:p.y+(walkShow?1.04:1.21),center.z);
  actors.forEach((a,i)=>a.root.visible=!!group||i===player);
  return clamp(51+Math.max(0,1-aspect)*30+(m?.group&&m.wide?9:0),46,88);
}
// Draw the shutter over the screen only after the PNG is complete.
function shutterFeedback(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.getElementById('shutterGlow'))return;
  const glow=document.createElement('div');
  glow.id='shutterGlow';glow.setAttribute('aria-hidden','true');
  document.body.append(glow);
  setTimeout(()=>glow.remove(),440);
}
function snapPhoto(){
  draw();
  const link=document.createElement('a');
  link.href=world.toDataURL('image/png');link.download='PhantaBear-'+(bearAt(player)?.number||'Bay')+'-'+Date.now()+'.png';link.click();
  const models=studioSession?.group&&!visit?.active?actors:[actors[player]];
  for(const a of models)if(a?.root.visible)a.root.userData.shutter?.();
  shutterFeedback();
}
function advanceRunway(dt){
  const a=actors[player],k=walkShow.t+=dt;
  const t=k<4.8?k/4.8:k<7?1:Math.max(0,1-(k-7)/4.8);
  a.root.position.set(0,.04,3.4+5.46*t);
  a.speed=k>4.8&&k<7?0:1.52;
  a.root.rotation.y=k<4.8?0:k<7?2*pi*(k-4.8)/2.2:pi;
  if(k>11.8){walkShow=null;a.root.position.y=0;a.speed=0;first=false;updateView();yaw=0;pitch=.075;notify('Take a bow!')}
}
function menu(markup){exit();openPanel('club',markup)}
function endTour(){
  if(!tour)return;
  tour=autowalk=null;
  drift.set(0,0,0);actors[player].speed=0;
  $('tourRail').hidden=true;
  $('tourDock').querySelector('[data-sky=autoTour]').hidden=false;
}
function paintTour(){
  const button=$('tourProgress'),i=tour.target.i;
  button.dataset.step=tour.viewing?'view':'walk';
  button.dataset.index=i;
  button.textContent=tour.number+' / '+tour.count+'  ·  #'+(printNumbers[i]??volume.ids[i-printCount]);
  $('tourRail').querySelector('[data-sky=pauseTour]').textContent=tour.paused?'Resume':'Pause';
}
async function startTour(){
  if(games.state(visit))return notify('Finish the game before starting a tour.');
  if(wing!==ARCADE||upper)await enterArcade();
  if(wing!==ARCADE||upper)return;
  exit();pauseVisitors();props.stop();
  if(curator)curator.pointTime=undefined;
  guide=-1;curator=autowalk=studyView=meetView=aimDrag=null;hunting=false;
  emote='';drift.set(0,0,0);keys.clear();stick.set(0,0);
  first=false;updateView();document.body.classList.remove('classic');
  tour=createTour(actors[player].root.position);
  $('tourDock').querySelector('[data-sky=autoTour]').hidden=true;
  $('tourRail').hidden=false;
  paintTour();
}
function advanceTour(a,dt){
  const p=a.root.position;
  if(document.hidden||tour.paused){a.speed=0;return true}
  const i=tour.number,view=tour.viewing;
  const path=tour.step(p,dt,!!autowalk);
  if(path==='done'){endTour();notify('Tour complete');return true}
  if(path==='blocked'){
    paintTour();notify('Path blocked. Resume to try again.');a.speed=0;return true;
  }
  if(path)autowalk=path.reduceRight((next,q)=>Object.assign(new V(q.x,0,q.z),{next}),null);
  if(view!==tour.viewing||i!==tour.number)paintTour();
  const art=tour.target.point,goal=autowalk??art;
  const dx=goal.x-p.x,dz=goal.z-p.z;
  const facing=Math.atan2(dx,dz),distance=Math.hypot(dx,dz);
  if(distance>.13){
    // Look ahead into the turn, then settle on the lightbox with the bear.
    const pathYaw=facing+pi,artYaw=Math.atan2(p.x-art.x,p.z-art.z);
    const remaining=autowalk?distance:0;
    const aim=autowalk?.next?pathYaw:turn(pathYaw,artYaw,Math.max(0,1-remaining/3.5));
    yaw=turn(yaw,aim,1-Math.exp(-dt*3.45));
    const settle=autowalk?.next?0:Math.max(0,1-remaining/2.7);
    pitch+=((first?-.16:.18+.245*settle)-pitch)*(1-Math.exp(-dt*4));
    const pivot=pivotFirst(a.root.rotation.y,dx,dz,dt);
    if(!autowalk||pivot!=null){
      a.root.rotation.y=pivot??turn(a.root.rotation.y,facing,1-Math.exp(-dt*9));
      a.speed=0;return true;
    }
  }
  return false;
}
async function curatorTour(index){
  await enterArcade(index);
  guide=index;curator=null;hunting=false;
  const r=salons[guide],dest=room.frames[r.first].point;
  const p=actors[player].root.position;
  const goal=dest.clone().addScaledVector(room.frames[r.first].normal,3.25);
  goal.y=0;
  const path=arcadePath(p,constrain(goal));
  autowalk=path.reduceRight((next,q)=>Object.assign(new V(q.x,0,q.z),{next}),null);
  first=true;updateView();
  notify(tips[index]||'Take a closer look at this salon.');
}
function whereNow(){
  if(wing===ROOF)return spots[2];
  if(wing===ARCADE&&!upper)return salons[bay]?.name;
}
async function command(cmd,button){
  if(ride||emerge||guestSalon||mode==='building')return;
  if(cmd==='findBooth'){
    await enterArcade();
    if(wing===ARCADE)standAt(boothSpot.x+(camera.aspect<.62?5.78:4.25),boothSpot.z,pi/2,-.10);
    return;
  }
  if(cmd==='booth'){
    if(games.state(visit))return notify('Finish the game before taking photos.');
    exit();walkShow=null;
    const online=!!visit?.active;
    const others=online?visit.others().map(r=>r.bear):[];
    openPanel('booth','<section class="pbBox" data-no-translate></section>');
    try{
      booth=photoBooth({overlay,renderer,studio,bears,owner:members[player],
        company:others.length?others:members,online:!!others.length,shutter:shutterFeedback});
      overlay.querySelector('.pbShoot').focus({preventScroll:true});
    }catch(error){console.error(error);exit();resize();notify('Could not open the photo booth.')}
    return;
  }
  if(cmd==='autoTour')return startTour();
  if(cmd==='endTour')return endTour();
  if(cmd==='pauseTour'&&tour){tour.paused=!tour.paused;paintTour();return}
  if(cmd==='tourArt'&&tour)return inspect(tour.target.i,true);
  if(cmd==='snap'){snapPhoto();button.textContent='Saved ✓';return}
  if(cmd==='close')return exit();
  if(cmd==='cycle'&&studioSession){light=(light+1)%3;notify(phases[light]);return}
  if(cmd==='wide'&&studioSession){studioSession.wide=!studioSession.wide;return}
  if(cmd==='nextpose'&&studioSession){
    emote=poses[(poses.indexOf(emote)+1)%poses.length];button.textContent=emote==='highfive'?'High five':emote;return;
  }
  if(cmd==='stamp')return souvenir();
  if(cmd==='props'){
    if(!bearMode)return bearBook();
    if(walkShow){walkShow=null;actors[player].root.position.y=0}
    return props?.open();
  }
  if(cmd==='stopSkate'){drift.set(0,0,0);return props.stop()}
  if(cmd==='rest')return rest();
  if(cmd==='nextSeat'&&sharedSeat())return rest(null,true);
  if(cmd==='sipTea')return serveDrink('sitTea');
  if(cmd==='sipCoffee')return serveDrink('sitCoffee');
  if(cmd==='cupDown')return serveDrink(null);
  if(cmd==='privacy'){
    togglePlayerStats();
    const holder=button.closest('[data-no-translate]');
    if(holder){holder.outerHTML=privacyMenu();overlay.querySelector('[data-sky="privacy"]')?.focus({preventScroll:true})}
    return;
  }
  if(cmd==='menu'){
    menu(clubMenu(closeButton,light,quality,visit?.active,salon?.room?.show?.live,invites?.settings(),shared?.menu(),privacyMenu()));
    shared?.bind();
    return invites?.bindSettings();
  }
  if(cmd==='passport')return menu(passport(closeButton));
  if(cmd==='play')return menu(gamesMenu(closeButton,visit?.active,visit?.mine()?.id==='host',games.state(visit)));
  if(cmd==='camera')return menu(studioMenu(closeButton));
  if(cmd==='action')return menu(actionMenu(closeButton));
  if(cmd==='favs'||cmd==='new')return menu(personalShelf(closeButton,cmd==='new'));
  if(cmd==='lift'){exit();return floorMenu()}
  exit();
  if(cmd==='extras'){document.body.classList.toggle('classic');return}
  if(cmd==='map')return salonMap();
  if(cmd==='bears')return bearBook();
  if(cmd==='friends')return visit?.open();
  if(cmd==='roof')return enterRoof();
  if((cmd==='swim'||cmd==='dry')&&wing===ROOF){
    studyView=meetView=null;
    const p=actors[player].root.position;
    autowalk=poolTarget(p,cmd==='dry');first=false;
    pitch=.18;range=targetDistance=3.65;
    updateView();return;
  }
  if(cmd==='bridge')return upright('lift',true);
  if(cmd==='stairs')return upright('stairs',true);
  if(cmd==='descend')return upright('stairs',false);
  if(cmd==='pond')return upright('lift',false);
  if(cmd==='library')return enterArcade(3);
  if(cmd==='jayHall')return enterSalon('records');
  if(cmd==='jay')return jayArchive({openPanel,closeButton,overlay});
  if(cmd==='theatre')return enterSalon();
  if(cmd==='vvip')return enterGuest();
  if(cmd==='catalogue')return openCollection();
  if(cmd==='fit')return $('fitView').click();
  if(cmd==='self'||cmd==='group'){
    if(cmd==='group'&&!visit?.active&&wing!==ROOF)await enterRoof();
    if(wing===ARCADE&&upper&&!visit?.active)await enterRoof();
    return photoMode(cmd==='group');
  }
  if(cmd.startsWith('shoot')){
    if(cmd==='shootRoof')await enterRoof();
    else await enterArcade({shootSakura:0,shootLotus:4,shootMoon:8}[cmd]);
    return photoMode();
  }
  if(cmd==='endShow'){walkShow=null;actors[player].root.position.y=0;return}
  if(cmd==='runway'){
    await enterRoof();first=false;updateView();walkShow={t:0};return;
  }
  if(cmd==='help')return help();
  if(cmd==='portrait')return portrait();
  if(cmd==='point')return pointToArt();
  if(cmd==='prop'||cmd==='splash')return showAccessory();
  if(cmd==='coffee'){
    if(canLounge())return rest({eye:actors[player].root.position,drink:'sitCoffee'});
    emote='coffee';until=elapsed+7;first=false;updateView();actors[player].root.rotation.y=yaw;return;
  }
  if(cmd.startsWith('pose')){
    emote=poses[+cmd.at(-1)];until=elapsed+4;first=false;updateView();
    const other=visit?.others().find(g=>g.wing===wing&&separation(g,actors[player].root.position)<2.2);
    const r=actors[player].root;
    if(other&&emote==='highfive')r.rotation.y=Math.atan2(other.x-r.position.x,other.z-r.position.z);
    else r.rotation.y=yaw;
    return;
  }
  if(cmd==='balcony'||cmd==='concert'){
    if(wing!==SALON)await enterSalon();
    if(cmd==='balcony'){
      const seat=balconySeat(1,0);
      studyView={seat,yaw:seat.yaw,pitch:seat.pitch};notify('Box seat · Move to return');return;
    }
    concert=!room.show.live;room.show.concert(concert);notify(concert?'Concert lights on':'Piano recital');return;
  }
  if(cmd==='music')return music.open(openPanel,closeButton);
  if(cmd==='shine'||cmd==='show')return trip(cmd);
  if(cmd.startsWith('feature'))return inspect(Number(cmd.slice(7)),true,false);
  if(cmd.startsWith('room'))return enterArcade(Number(cmd.slice(4)));
  if(cmd.startsWith('light')){
    light=+cmd.at(-1);
    if(wing!==ARCADE)await enterArcade();
    notify(phases[light]);return;
  }
  if(cmd.startsWith('quality')){
    quality=+cmd.at(-1);scale=1;low=quality===1||!quality&&mobile;
    perfFrames=perfMs=0;resize();notify(effects[quality]+' graphics');return;
  }
  if(cmd==='walk')return curatorTour(0);
  if(cmd==='nextstop'){
    if(guide+1>=salons.length){guide=-1;return command('passport')}
    return curatorTour(guide+1);
  }
  if(cmd==='stop'){if(curator)curator.pointTime=undefined;curator=null;hunting=false;guide=-1;autowalk=null;return}
  if(cmd==='treasure'){
    if(wing!==ARCADE||upper)await enterArcade();
    if(progress('gold')>=9)return command('passport');
    if(has('gold'+bay)||bay>=9)await enterArcade(clues.findIndex((_,i)=>!has('gold'+i)));
    guide=-1;hunting=true;return;
  }
  if(cmd==='found'&&treasures.take(bay)){
    notify('Gold bear · '+progress('gold')+' of 9');
    if(progress('gold')===9){hunting=false;return command('passport')}
    return;
  }
  if(cmd==='endGame'){if(!visit?.active||visit.mine().id==='host')games.end();return}
  if(cmd==='seek'||cmd==='race'){
    if(cmd==='seek'&&(!visit?.active||visit.rows.length<2)){notify('Invite a friend before starting.');return visit?.open()}
    if(!games.start(cmd,visit))return notify('Ask the room host to start a round.');
    guide=-1;hunting=false;return;
  }
  if(cmd==='capture'){
    if(games.snap(visit,whereNow())){snapPhoto();notify('Challenge photo saved!')}
    else command('map');
    return;
  }
}
function nearGuide(){
  const cast=patrons?.guests||[];
  if(guide<0||guide!==bay||upper||wing!==ARCADE){curator=null;return}
  const p=actors[player].root.position;
  if(!curator?.rig||bayFor(curator.root.position)!==guide)curator=cast.find(g=>!g.seated&&g.rig&&bayFor(g.root.position)===guide);
  if(!curator)return;
  const f=room.frames[salons[guide].first],p2=curator.rig.root.position;
  const moving=!!autowalk;
  if(visit?.active){
    // A tour is a camera choice. Do not drag a shared visitor to this camera.
    if(!moving)yaw=Math.atan2(f.normal.x,f.normal.z);
    return;
  }
  if(moving){
    const view=autowalk.clone().sub(p);yaw=turn(yaw,Math.atan2(-view.x,-view.z),.05);
    p2.copy(p).addScaledVector(view.normalize(),1.76);constrain(p2);
    curator.rig.root.rotation.y=Math.atan2(view.x,view.z);
  }else{
    if(!curator.pointTime)yaw=Math.atan2(f.normal.x,f.normal.z);
    p2.copy(f.point).addScaledVector(f.normal,1.6);p2.y=0;p2.x+=1.3*f.normal.z;p2.z-=1.3*f.normal.x;
    curator.rig.root.rotation.y=Math.atan2(f.point.x-p2.x,f.point.z-p2.z);
    if(!curator.pointTime||elapsed-curator.pointTime>3){curator.rig.point?.(elapsed,f.point);curator.pointTime=elapsed}
  }
  const people=cast.filter(g=>g!==curator&&g.rig?.root.visible).map(g=>g.rig.root.position);
  people.push(...(visit?.active?remote.ground:[p]));
  clearSpace(p2,people,1.15,groundLimit);
  curator.rig.root.visible=true;curator.rig.shadow.position.set(p2.x,.008,p2.z);
}
function updateSwimmers(dt){
  if(wing!==ROOF)return;
  const group=studioSession?.group&&!visit?.active;
  const active=bearMode&&!group&&!walkShow&&!pose&&mode!=='photo'&&mode!=='duet';
  for(const [i,a] of actors.entries()){
    const root=a.root;
    root.userData.localSwimmer=active&&i===player;
    if(root.userData.localSwimmer)waterActor(root,mode?0:a.speed,elapsed,dt);
    else if(root.userData.swim){
      const y=root.position.y;dryActor(root);
      if(group||pose||mode==='photo')root.position.y=y;
    }
  }
  if(!active){
    if(!bearMode){inPool=false;delete document.body.dataset.pool}
    return;
  }
  const now=!!actors[player].root.userData.swimming;
  if(now!==inPool){
    inPool=now;
    if(now){
      first=false;meetView=null;pitch=.17;range=targetDistance=3.6;
      updateView();
    }
  }
  const key=inPool?'swim':'deck';
  if(document.body.dataset.pool!==key)document.body.dataset.pool=key;
}
function clubTick(dt){
  if(elapsed>until)emote='';
  kitLighting.setBearLight(wing===ARCADE?light:wing===ROOF?(shared?.day?0:3):4,elapsed);
  if(aimDrag){
    if(mode||ride||walkShow||studyView||guide>=0)aimDrag=null;
    else{
      const f=1-Math.exp(-dt*28);
      yaw+=(aimDrag.yaw-yaw)*f;pitch+=(aimDrag.pitch-pitch)*f;
      if(Math.abs(aimDrag.yaw-yaw)+Math.abs(aimDrag.pitch-pitch)<.0008)aimDrag=null;
    }
  }
  if(studyView?.relax&&visit?.active&&sharedSeat()){
    // Simultaneous taps resolve in room order. The later visitor gets a
    // different free seat or stands if every seat in this salon is taken.
    const me=visit.mine();
    for(const r of visit.rows){
      if(r.id===me?.id)break;
      if(!r.privateSalon&&r.wing===wing&&isSeated(r.pose)&&separation(r,studyView.seat.eye)<.82){
        const other=freeSeat(room.seats,bay,studyView.seat.eye,visit.others(),wing);
        if(other&&!mode)rest(other,false,true);
        else studyView=null;
        break;
      }
    }
  }
  actors[player].root.userData.pose=sharedSeat()?seatPose():emote;
  if(wing!==ROOF&&!studioSession)for(const [i,a] of actors.entries())if(i!==player)a.root.userData.pose=a.encounter?.pose||'';
  if(catwalk)catwalk.visible=!!walkShow||!!visit?.others().some(g=>g.wing===ROOF&&g.pose==='runway');
  if(!__PAGES__||!$('skyBar'))return;
  const state=games.state(visit);
  const host=visit?.mine()?.id==='host';
  document.body.classList.toggle('counting',!!(state?.game==='seek'&&host&&state.seconds));
  if(state){
    games.step(visit,walkState());
    if($('scores')){
      const rows=visit?.active?visit.rows:[{bear:members[player],turn:state.start,points:state.score}];
      const scores=rows.map(g=>'#'+printNumbers[g.bear]+' '+(state.game==='race'?((g.turn===state.start?g.points:0)+'/3'):g.id==='host'?'Seeker':state.caught.includes(g.id)?'Found':'Hiding')).join(' · ');
      const winner=state.win.replace(/#(\d+)/,(_,i)=>'#'+printNumbers[i]);
      const line=t(scores+(winner?' · '+winner:''));
      if($('scores').textContent!==line)$('scores').textContent=line;
    }
  }
  if(state?.game==='seek')document.body.dataset.hideTags='1';
  else if(document.body.dataset.hideTags)delete document.body.dataset.hideTags;
  const msg=tool('vvip',glyph('crown')+'VVIP')+
    (wing===ROOF?tool('lift','↓ &nbsp;Glass lift'):tool('roof',glyph('roof')+'Infinity pool'));
  const dock=$('tourDock'),hideTour=wing!==ARCADE||upper||!!(state||hunting||guide>=0||ride||emerge);
  if(dock.hidden!==hideTour)dock.hidden=hideTour;
  if(tagText!==msg){$('skyTag').innerHTML=tagText=msg}
  let prompt='';
  if(walkShow)prompt=tool('endShow','Leave runway');
  else if(state?.game==='race'){
    const next=spots[state.score],correct=next===whereNow();
    const result=state.win.replace(/#(\d+)/,(_,i)=>'#'+printNumbers[i]);
    prompt=tool(next?'capture':'play',next?(correct?'Take photo · ':'Go to ')+next+' · '+(state.score+1)+'/3':result||'3 of 3 · Complete!')+tool('play','Scores');
  }else if(state?.game==='seek'){
    const count=state.caught.length;
    const found=state.caught.includes(visit.mine()?.id);
    prompt=tool('play',state.seconds?(host?'Count down · ':'Hide! ')+state.seconds+'s':count>=visit.rows.length-1?'All found!':(host?'Seek':found?'Found':'Stay hidden')+' · '+count+'/'+(visit.rows.length-1));
  }else if(guide>=0){
    prompt=tool('nextstop','Tour · '+(guide+1)+'/'+salons.length+' &nbsp; Next →')+tool('stop','End');
  }else if(hunting){
    prompt=tool('treasure',has('gold'+bay)||!clues[bay]?'Next gold bear →':clues[bay])+tool('stop','End');
  }
  if(!prompt&&studyView?.relax&&sharedSeat())prompt=loungeChoices();
  if(!prompt&&skating())prompt=tool('stopSkate',stopSkate());
  if(!prompt&&wing===ROOF&&inPool)prompt=tool('splash','Splash');
  if(prompt!==promptText)$('skyHint').innerHTML=promptText=prompt;
}

function pauseVisitors(){
  if(!life)return;
  shared?.stopOffer();life.clear();companionSide=companionFrame=0;
  const data=document.body.dataset;
  if(data.visitorPair)delete data.visitorPair;
  if(data.visitorPlay)delete data.visitorPlay;
}
function stepVisitors(dt){
  if(!life)return;
  const me=actors[player];
  if(propViewer&&(visit.active||!props.packet(members[player],wing)))releaseViewer();
  if(visit.active){
    life.clear();
    shared.prompt(visit.mine(),canWelcome()&&me.speed<.1&&!props.packet(members[player],wing));
    const guest=shared.companion;
    if(guest&&!first&&!studyView&&me.speed<.04&&!autowalk&&document.body.dataset.visitorPlayer===bears[members[player]].number){
      const p=me.root.position;
      me.root.rotation.y=turn(me.root.rotation.y,Math.atan2(guest.x-p.x,guest.z-p.z),Math.min(1,dt*6));
    }
    return;
  }
  if(invites.mode==='quiet'||!bearMode||!inTribute()||document.hidden||ride||upper||
    tour||guide>=0||hunting||walkShow||studioSession||emerge||cinema||pose||observer||me.root.userData.swimming||
    entranceView()||studyView&&!studyView.relax||props.packet(members[player],wing))return pauseVisitors();
  const center=wing===ARCADE?salons[bayFor(me.root.position)]:null;
  life.step({dt,area:center|| (wing===ROOF?'deck':'theatre'),center,player:me.root,
    guests:patrons?.guests||[],cast:center?[]:actors,seated:studyView?.seat?.eye,
    yaw:studyView?studyView.yaw+pi:yaw,aspect:camera.aspect,moving:me.speed>.04||!!autowalk,
    first,canInvite:!emote&&!document.body.classList.contains('classic')});
  const data=document.body.dataset;
  for(const key of ['visitorPlay','visitorPair']){
    const kind=life.actions.find(a=>(a.target===me.root)===(key==='visitorPlay'))?.kind;
    if(data[key]!==kind){if(kind)data[key]=kind;else delete data[key]}
  }
}
let lastTime=0,still=false;
function tick(stamp){
  props?.reset();
  if(lastTime&&fullHouse&&!mode&&!document.hidden)budget(stamp-lastTime);
  const dt=lastTime?Math.min((stamp-lastTime)/1000,.075):0;
  lastTime=stamp;
  if(visit?.active)shared.frame();
  if(booth){
    if(visit?.active){clubTick(0);visit.move(walkState())}
    booth.step(dt);requestAnimationFrame(tick);return;
  }
  if(guestSalon){
    guestSalon.step(stamp/1000,dt);
    if(visit?.active)visit.move(walkState());
    requestAnimationFrame(tick);return;
  }
  // The drawing has its own clock. Keep the defocused WebGL view still
  // behind the paper and release the GPU while the visitor studies a step.
  const desk=['jay','art','zoom','printView','printZoom','catalogue','bears','salonMap','club'].includes(mode);
  if(desk&&still&&flash===0){
    if(visit?.active){clubTick(0);visit.move(walkState())}
    requestAnimationFrame(tick);return
  }
  still=desk;
  elapsed+=dt;
  if(!mode){
    if(tour&&games.state(visit))endTour();
    if(!document.body.classList.contains('counting'))movePlayer(dt);
    if(wing===ARCADE)updateBay();
    if(wing>=0&&wing<SALON){
      const bay=bayAt(actors[player].root.position);
      if(bay!==wing){wing=bay;locationLabel()}
    }
    stepVisitors(dt);
    if(!emerge&&(!visit?.active||patrons))stepFriends(dt);
  }
  range+=(targetDistance-range)*(1-Math.exp(-dt*9));
  if(mode==='duet'&&sound.over&&!document.hidden){
    if(turnIndex===3)beginScene(1);else speakTurn(turnIndex+1);
  }
  if(fullHouse){updateSwimmers(dt);clubTick(dt)}
  if(!pose)look(dt);
  if(visit?.active){
    syncWalk(dt);
    if(patrons&&!emerge)shared.animate(patrons.guests,dt,areaNow());
  }
  const playerFocus=__PAGES__&&wing===ARCADE&&!upper&&!mode&&actors[player].root.visible&&
    !document.body.classList.contains('classic')&&(sharedSeat()?.eye||actors[player].root.position);
  patrons?.step(visit?.active?shared.time??elapsed:elapsed,!mode,(!visit?.active||shared.controls(areaNow()))&&showVisitors()&&!cinema&&!observer&&!pose&&mode!=='duet'&&mode!=='photo',camera.position,low,visit?.active?undefined:actors[player].root.position,!!life?.actions.length||!!life?.companion||!!shared?.companion||!!document.body.dataset.visitorPair,playerFocus,entranceView(),invites?.mode==='quiet');
  if(!mode&&wing===ARCADE&&guide>=0)nearGuide();
  chatBubbles();proximity();
  const seated=studyView?.relax&&mode!=='photo'&&sharedSeat(),rig=actors[player].root;
  if(seated){
    const saved=studyView.anchor??={p:new V(),yaw:0};
    saved.p.copy(rig.position);saved.yaw=rig.rotation.y;
    rig.position.copy(seated.eye);rig.position.y=.23;
    const guest=shared?.companion||life?.companion,base=seated.yaw+pi;
    const facing=guest?Math.atan2(guest.x-seated.eye.x,guest.z-seated.eye.z):base;
    rig.rotation.y=studyView.facing=turn(studyView.facing??base,facing,Math.min(1,dt*4));
  }
  for(const [i,a] of actors.entries()){
    const p=a.root.position;
    a.shadow.position.set(p.x,(upper||ride||studioSession?p.y:0)+.008,p.z);
    a.shadow.visible=a.root.visible&&!a.root.userData.swimming&&!isSeated(a.root.userData.pose);
    a.shadow.material.opacity=.78*(upper||ride?1:clamp(1-p.y,0,1));
    const performance=sound.acting(i),speaking=!!performance.speaking;
    if(inTribute()&&i!==player&&a.visit&&(!mode||mode==='music'))Object.assign(performance,a.visit,{quiet:invites?.mode==='quiet'});
    if(mode==='duet'&&a.root.visible){
      const [left,right]=chats[episode],other=actors[i===left?right:left];
      performance.lookX=i===left?.23:-.23;
      performance.lookY=(other.height-a.height)*.84;
    }
    a.update(elapsed,mode||emerge||a.encounter?.skate||i===player&&skating()?0:a.speed,speaking,mode==='photo'?[0,4,3].includes(i):!!(emerge&&i===player)||speaking&&Math.sin(elapsed*1.7+i)>.4,!!(pose||observer||mode==='duet'),performance);
  }
  if(flash>0){
    flash=Math.max(0,flash-dt);
    world.style.filter=flash?'brightness('+(1+flash*.85)+')':'';
  }
  if(pose?.preview)pose.preview.update(elapsed,0,false,false,true);
  if(pose)look();
  room.step(elapsed,dt);
  if(props){
    const layers=life.actions.slice();
    if(!mode&&!studioSession&&!walkShow&&!pose)shared.layers(scene,rig,areaNow(),layers,!games.state(visit));
    props.step(dt,elapsed,layers);
  }
  draw();
  if(seated){rig.position.copy(studyView.anchor.p);rig.rotation.y=studyView.anchor.yaw}
  requestAnimationFrame(tick);
}
async function init(){
  if(__PAGES__)installLanguage();
  camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.034,145);
  renderer=new T.WebGLRenderer({canvas:world,antialias:!mobile,powerPreference:'high-performance'});
  resize();
  await Promise.all([document.fonts.load('400 36px Display'),document.fonts.load('700 15px Nunito')]);
  // Only the card faces need small illustrations from the original prints.
  const loader=new T.TextureLoader();
  await Promise.all(bears.filter(b=>['JOKER CARD','PLAYING CARDS'].includes(b.traits?.Accessories)).map(async b=>{
    b.image=await loader.loadAsync(printImage(b.i));
    b.image.colorSpace=T.SRGBColorSpace;b.image.anisotropy=4;b.image.userData.keep=true;
  }));
  if(__PAGES__)window.paperlightBoot.phase(9,'Building the gallery');
  // Room invites keep their fragment for makeVisit. The personal file keeps its theatre entrance.
  const entry=location.hash;
  const publicSalons=__PAGES__&&entry!=='#lobby'&&entry!=='#salon'&&entry!=='#theatre';
  // On the network edition the lobby, six artist rigs and the second
  // reflection pass wait for an actual visit. Open straight into Sakura Court.
  const direct=publicSalons&&fullHouse&&art[0].startsWith('gallery-media/');
  await frame();
  if(direct){
    await buildArcade();
    ({scene,room}=arcade);
    bearMode=true;chats=bearChats;sound.tune(members.map(id=>bears[id].pitch));
  }else{
    await buildLobby();
    ({scene,room}=lobby);
  }
  if(__PAGES__)window.paperlightBoot.phase(10,'Hanging the prints');
  else $('loading').querySelector('small').textContent='MEETING THE ARTISTS';
  await frame();
  studio=makeStudio(scene,room,renderer,direct?-5.5:undefined);
  const shadow=direct?contactShadows(scene):room.shadow;
  actors=names.map((name,i)=>{
    const a=direct?makeBear(bears[members[i]],studio):makeActor(i,studio);
    a.speed=0;
    a.shadow=shadow(0,0,1.01,.64,.78);
    const b=document.createElement('button');b.className='bubble';b.hidden=true;
    b.style.setProperty('--c',colours[i]);b.setAttribute('aria-label','Talk to '+name);
    b.onclick=()=>talk(i);$('speech').append(b);a.bubble=b;
    scene.add(a.root);return a;
  });
  $('count').textContent=seen.size+' / 6';
  room.setCasters(actors);
  if(!direct)artists=actors;
  album=makeAlbum(renderer,studio,bears);
  bind();
  if(!direct)await home();
  if(fullHouse&&(entry==='#lightboxes'||publicSalons))await enterArcade();
  else if(entry==='#salon'||(personal&&entry!=='#lobby'))await enterSalon();
  if(inTribute()&&printNumbers.length){
    if(!direct){changeCompany(members);schedule(true)}
    actors[player].root.rotation.y=-.23;
  }
  if(__PAGES__&&fullHouse){
    remote=friendActors(bears,studio);
    visit=makeVisit({openPanel,exit,notify,bears,stage:{arrival:arrivalSpot,admits:i=>!!wealthTrait(bears[i]),create:()=>shared.create(),receive:(data,me,delay)=>shared.receive(data,me,delay)},print:currentPrint,viewPrint:i=>{if(guestSalon)exit();inspect(i,true,false)},canOpen:()=>!emerge&&!guestSalon?.busy,face:id=>album.take(id),current:walkState,
      update:visitUpdate,finish:soloAgain,meet:meetFriend,album:bearBook});
  }
  if(__PAGES__){
    addGuestButton(()=>enterGuest());
    if(fullHouse){
      props=makeProps({bears,hud,menu,close:closeButton,exit,face:printImage,context:propContext,
        stage:stageProp,change:equipProp,notify,music});
      invites=visitorInvites({hud,bears,face:printImage,accept:()=>{if(first)changeView();if(visit.active)shared.answer(true);else life.accept()},
        decline:()=>visit.active?shared.answer(false):life.decline(),changed:pauseVisitors});
      life=visitorPlay({bears,invites,tune:v=>music.tune(v)});
      shared=roomLife({bears,visit,invites,tune:v=>music.tune(v),weather:(kind,day)=>deck?.setWeather(kind,day)});
      mountClub(hud,command);document.body.classList.add('clubReady');
      window.addEventListener('hashchange',()=>deepLink(location.hash));
      await deepLink(entry);
    }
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
  if(__PAGES__)startPlayerStats();
}
init().catch(err=>{
  console.error(err);
  if(__PAGES__)return window.paperlightBoot.failed(!renderer);
  $('loading').querySelector('small').textContent='Please open this file in Chrome with WebGL 2 enabled.';
  $('loading').querySelector('.bar').remove();
});
