// A private portrait set uses the existing WebGL context. Only the artwork
// rigs enter this scene. Players keep their places in the shared gallery.
import * as T from 'three';
import {makeBear} from './bear-rig.js';
import {setBearLight} from './collection-kit.js';
import {buildBoothSet} from './booth-set.js';
import {words as w} from './social-menu.js';
import {t} from './language.js';
import {glyph} from './club.js';

const poses=['wave','glasses','cheer','coffee','highfive'];
const labels=['Wave','Shades','Cheer','Coffee','High five'];
const sets=['Sakura','Marina Bay','Velvet'];
const width=1050,height=840,margin=42;
function sheet(){
  const c=document.createElement('canvas');
  c.width=width+margin*2;c.height=height*3+382;
  return c;
}
function paper(c,theme,ids){
  const g=c.getContext('2d'),center=c.width/2;
  g.fillStyle=['#fff1e5','#142345','#56142d'][theme];g.fillRect(0,0,c.width,c.height);
  g.strokeStyle=['#b85b67','#6fc5e1','#f7c588'][theme];
  g.lineWidth=3;g.strokeRect(21,21,c.width-42,c.height-42);
  g.fillStyle=['#65182e','#ffffee','#fff3de'][theme];
  g.textAlign='center';g.font='75px Display';g.fillText('PhantaBear',center,108);
  g.font='900 22px Nunito';g.fillText('✦    M A R I N A    B A Y     /     P H O T O    C L U B    ✦',center,151);
  g.font='900 32px Nunito';g.fillText(sets[theme].toUpperCase()+'    ✦    '+ids.map(n=>'#'+n).join('    '),center,c.height-87);
  g.font='bold 24px Nunito';g.fillText('phantabear.com',center,c.height-49);
}
export function photoBooth({overlay,renderer,studio,bears,owner,company,online,shutter}){
  const host=overlay.firstElementChild,canvas=renderer.domElement;
  const before=canvas.nextSibling,parent=canvas.parentNode;
  const models=[],scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1.25,.035,65);
  cam.position.set(0,1.24,5);cam.lookAt(0,1.12,0);
  const companions=[...new Set(company)].filter(i=>bears[i]&&i!==owner);
  const groupLabel=online?w('Friends','好友'):w('Bear trio','三只熊','三隻熊');
  const names=[w('Sakura','樱花','櫻花'),t('Marina Bay'),w('Velvet','红丝绒','紅絲絨')];
  const group=[w('Just me','单人','單人'),groupLabel];
  const buttons=(key,opts)=>opts.map((text,i)=>'<button type="button" data-'+key+'="'+i+'" aria-pressed="'+(!i)+'">'+text+'</button>').join('');
  const save=w('Save strip','保存大头贴','儲存大頭貼'),again=w('Retake','重拍');
  const start=w('Take 3 photos','连拍三张','連拍三張'),stop=w('Cancel','取消');
  const shutterLabel=t('Save photo');
  const pick=s=>host.querySelector(s);
  host.innerHTML='<div class="pbHeading"><div><small>PHANTABEAR &nbsp;✦&nbsp; MARINA BAY</small><h2>'+t('Photo booth')+'</h2></div>'+
    '<button class="pbExit" data-cmd="close">'+t('Done')+' &nbsp;×</button></div>'+
    '<div class="pbBody"><div class="pbStage"><div class="pbFrame"><span role="status" aria-live="polite"></span></div>'+
    '<div class="pbProgress"><b></b><b></b><b></b></div></div>'+
    '<div class="pbControls"><div class="pbSettings">'+
    '<div class="pbSet">'+buttons('set',names)+'</div>'+
    '<div class="pbGroup">'+buttons('group',companions.length?group:group.slice(0,1))+
    '<button data-shuffle hidden>'+w('Next pair','换一组','換一組')+' ↻</button></div>'+
    '<div class="pbPose"><button data-step="-1" aria-label="'+w('Previous pose','上个姿势','上個姿勢')+'">‹</button>'+
    '<span></span><button data-step="1" aria-label="'+w('Next pose','下个姿势','下個姿勢')+'">›</button></div></div>'+
    '<p class="pbCaption"></p><button class="pbShoot"></button><button class="pbSingle">'+shutterLabel+'</button></div>'+
    '<div class="pbReview" hidden><h3>'+w('Your photo strip','大头贴完成','大頭貼完成')+'</h3>'+
    '<button class="pbSave">'+glyph('camera')+save+'</button><button class="pbAgain">↻ '+again+'</button></div></div>';
  const stage=pick('.pbStage'),frame=pick('.pbFrame'),strip=sheet();
  const settings=pick('.pbSettings'),capture=pick('.pbShoot'),countdown=pick('[role=status]');
  const caption=pick('.pbCaption'),single=pick('.pbSingle'),review=pick('.pbReview');
  const marks=[...host.querySelectorAll('.pbProgress b')];
  let theme=0,pose=0,grouped=false,offset=0,set,time=0,left=0,index=0,ready=false,disposed=false;
  frame.prepend(canvas);canvas.style.filter='';
  const contact=document.createElement('canvas');contact.width=contact.height=80;
  const ctx=contact.getContext('2d'),gradient=ctx.createRadialGradient(40,40,1,40,40,40);
  gradient.addColorStop(0,'#351329ef');gradient.addColorStop(1,'#35132900');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,80,80);
  const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false});
  const plane=new T.PlaneGeometry(1.42,.84).rotateX(-Math.PI/2);
  function mark(key,value){
    for(const b of host.querySelectorAll('[data-'+key+']'))b.setAttribute('aria-pressed',+b.dataset[key]===value);
  }
  function resize(){
    if(disposed)return;
    renderer.setPixelRatio(1);renderer.setSize(width,height,false);
  }
  function changeTheme(i){
    set?.dispose();theme=i;set=buildBoothSet(scene,i);
    mark('set',i);
  }
  function changePose(i){
    pose=(i+poses.length)%poses.length;
    pick('.pbPose span').textContent=t('Pose')+'  ·  '+t(labels[pose]);
    models.forEach(({rig},i)=>{rig.root.userData.pose=poses[(pose+i)%poses.length]});
  }
  function release(){
    for(const {rig,foot} of models){rig.dispose();foot.removeFromParent()}
    models.length=0;
  }
  function arrange(){
    release();
    const ids=[owner];
    if(grouped)for(let i=0;i<Math.min(2,companions.length);i++)ids.push(companions[(offset+i)%companions.length]);
    const span=[0,3.5,4.74,5.85][ids.length];
    cam.fov=2*Math.atan(span/(10*cam.aspect))*180/Math.PI;cam.updateProjectionMatrix();
    for(const [i,id] of ids.entries()){
      const x=ids.length===2?(i-.5)*1.99:[0,-1.67,1.67][i];
      const z=ids.length===3&&!i?.26:0;
      const rig=makeBear(bears[id],studio),foot=new T.Mesh(plane,shadow);
      rig.root.position.set(x,0,z);rig.root.rotation.y=-x*.114;
      foot.position.set(x,.008,z);
      scene.add(rig.root,foot);
      models.push({id,rig,foot});
    }
    mark('group',Number(grouped));
    pick('[data-shuffle]').hidden=!grouped||companions.length<=2;
    changePose(pose);status();
  }
  function status(){
    settings.inert=!!left;
    single.disabled=!!left;
    capture.innerHTML=left?stop:glyph('camera')+start;
    countdown.textContent=left?Math.ceil(left):'';
    caption.textContent=left?w('Shot','第','第')+' '+(index+1)+' / 3':
      models.map(m=>'#'+bears[m.id].number).join('  ·  ')+'   /   '+w('3 poses','三种姿势','三種姿勢');
    marks.forEach((el,i)=>el.classList.toggle('taken',i<index));
  }
  function render(){
    setBearLight([0,3,1][theme],time);set.step(time);
    for(const {rig} of models)rig.update(time,0,false,true,true);
    renderer.render(scene,cam);
  }
  function savePhoto(image,kind){
    const link=document.createElement('a');
    link.download='PhantaBear-'+sets[theme].replace(' ','-')+'-'+kind+'-'+Date.now()+'.png';
    link.href=image.toDataURL('image/png');link.click();
  }
  function finish(value){
    ready=value;pick('.pbControls').hidden=stage.hidden=value;review.hidden=!value;
    host.classList.toggle('pbReady',value);
    if(value){
      strip.className='pbStrip';strip.setAttribute('aria-label',save);stage.after(strip);
      pick('.pbSave').focus({preventScroll:true});
    }else{
      strip.remove();index=0;left=0;status();capture.focus({preventScroll:true});
    }
  }
  function click(e){
    const b=e.target.closest('button');
    if(!b||b.dataset.cmd)return;
    const d=b.dataset;
    if(b===capture){
      if(left){left=0;index=0;status();return}
      paper(strip,theme,models.map(m=>bears[m.id].number));left=3;status();return;
    }
    if(left)return;
    if(b===single){render();savePhoto(canvas,'photo');shutter()}
    else if(b.matches('.pbSave'))savePhoto(strip,'strip');
    else if(b.matches('.pbAgain'))finish(false);
    else if('set' in d&&theme!==+d.set)changeTheme(+d.set);
    else if('group' in d&&grouped!==!!+d.group){grouped=!!+d.group;arrange()}
    else if('shuffle' in d){offset=(offset+1)%companions.length;arrange()}
    else if('step' in d)changePose(pose+Number(d.step));
  }
  host.addEventListener('click',click);
  function step(dt){
    if(document.hidden||ready||disposed)return;
    time+=dt;render();
    if(!left)return;
    const n=Math.ceil(left);left=Math.max(0,left-dt);
    if(!left){
      strip.getContext('2d').drawImage(canvas,margin,178+index*(height+22),width,height);
      shutter();
      if(++index===3){finish(true);return}
      changePose(pose+1);left=2;status();
    }else if(Math.ceil(left)!==n)countdown.textContent=Math.ceil(left);
  }
  function dispose(){
    disposed=true;host.removeEventListener('click',click);
    parent.insertBefore(canvas,before);
    release();set?.dispose();plane.dispose();shadow.map.dispose();shadow.dispose();
    strip.width=strip.height=0;
  }
  try{resize();changeTheme(0);arrange();render()}
  catch(error){dispose();throw error}
  return {step,resize,dispose};
}
