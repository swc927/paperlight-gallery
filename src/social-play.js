import {isSeated} from './lounge-life.js';
import {createSocialFX} from './social-fx.js';
import {canPerform,durations,handheld,needsPartner} from './social-actions.js';
import {listen,propMenu,treasureName,words as w} from './social-menu.js';
import {bayFor} from './arcade-plan.js';

const sitting=root=>isSeated(root.userData.pose);
const now=()=>performance.now()/1000;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function makeProps({bears,hud,menu,close,exit,face,context,stage,change,notify,music}){
  const byNumber=new Map(bears.map(b=>[b.number,b.i]));
  const remote=new Map(),fxByBear=new Map();
  let local,seq=0,fx,space,offer,variant=0;
  // Audio remains on each device. A radio sends only a preset number.
  const join=document.createElement('button');
  join.id='joinRadio';join.hidden=true;join.dataset.noTranslate='';
  join.onclick=()=>{
    if(offer)music.tune(offer.variant,now()-offer.start);
    offer=null;join.hidden=true;
  };
  hud.append(join);
  function clear(){
    fx?.clear();fx=space=local=offer=null;
    remote.clear();fxByBear.clear();join.hidden=true;
    delete document.body.dataset.playingProp;
  }
  function models(c){
    // Index only actual rigs directly attached to this scene. Album models,
    // alternate casts, hidden lightbox figures and duplicate previews stay out.
    fxByBear.clear();
    for(const root of c.scene.children){
      if(!root.visible||!root.userData.collection||root.userData.swimming)continue;
      if(c.hiddenCast?.some(a=>a.root===root)&&root!==c.root)continue;
      const index=byNumber.get(root.userData.bearNumber);
      if(index!=null)fxByBear.set(index,root);
    }
    if(!c.root.userData.swimming)fxByBear.set(c.me,c.root);
  }
  function partners(c){
    models(c);
    const choices=[],people=new Set(c.visit.others().map(row=>row.bear));
    const tea=handheld(bears[c.me])==='tea';
    for(const [i,root] of fxByBear){
      const p=root.position,q=c.root.position;
      if(i===c.me||Math.abs(p.y-q.y)>1||c.wing===7&&bayFor(p)!==bayFor(q))continue;
      if(c.wing===9&&distance(p,q)>=5)continue;
      const friend=people.has(i);
      if(c.hiding&&friend)continue;
      choices.push({i,friend,sitting:sitting(root),d:distance(p,q)});
    }
    return choices.sort((a,b)=>(tea?Number(b.sitting)-Number(a.sitting):0)||Number(b.friend)-Number(a.friend)||a.d-b.d);
  }
  function open(){
    const c=context();
    if(!c.root.userData.collection)return;
    const targets=partners(c);
    menu(propMenu({bear:bears[c.me],bears,face,close,targets,tracks:music.tracks,
      wardrobe:c.wing!==9,claimed:i=>c.visit.taken(i),canSit:c.canSit,seated:c.seated,wet:!!c.root.userData.swimming,
      art:!!c.art&&!c.seated,playing:packet(c.me,c.wing)?.kind}));
    variant=0;
    const box=document.querySelector('.propPanel');
    box.onclick=event=>{
      const button=event.target.closest('button');
      if(!button||button.disabled)return;
      const {equip,use,variant:option}=button.dataset;
      if(equip!=null){exit();change(Number(equip));return}
      if(option!=null){
        variant=Number(option);
        for(const b of box.querySelectorAll('[data-variant]'))b.setAttribute('aria-pressed',String(b===button));
        return;
      }
      if(button.dataset.artGesture!=null){
        const frame=c.art?.();
        if(!c.frames?.[frame]?.point)return notify(w('Face a print to react.','请先面向一幅画。','請先面向一幅畫。'));
        exit();perform('appraise',-1,Number(button.dataset.artGesture),frame);
        return;
      }
      if(!use)return;
      const index=Number(box.querySelector('#propTarget')?.value??-1);
      exit();perform(use,index,variant);
    };
  }
  function packet(me,wing){
    if(!local)return null;
    if(local.me!==me||local.wing!==wing||now()-local.start>=durations[local.data.kind]){
      local=null;return null;
    }
    return local.data;
  }
  function perform(kind,index,v,frame){
    const c=context(),bear=bears[c.me];
    if(!canPerform(bear,kind)||c.root.userData.swimming)return;
    if(kind==='skate'&&packet(c.me,c.wing)?.kind===kind){local=null;return}
    const hasPartner=!['appraise','skate','bag','necklace','spin'].includes(kind);
    const partner=hasPartner&&partners(c).find(o=>o.i===index);
    const target=partner?fxByBear.get(index):null;
    if(!target&&needsPartner(kind))return notify(w('Pick a nearby bear in Props.','请在道具中选择附近的小熊。','請在道具中選擇附近的小熊。'));
    if(kind==='bag')v=Math.floor(Math.random()*4);
    if(kind==='radio')music.tune(v);
    const data={kind,target:target?index:-1,variant:v,seq:seq=(seq+1)&65535};
    if(kind==='appraise')data.frame=frame;
    local={data,me:c.me,wing:c.wing,start:now()};
    stage(kind,target,c.frames?.[frame]?.point,v);
    if(kind==='bag'){
      const draw=local;
      setTimeout(()=>{if(local===draw)notify(bear.name+'  ·  '+treasureName(v))},1450);
    }
  }
  function step(dt,time,ambient=[]){
    const c=context(),clock=now();
    if(local?.data.kind==='appraise'&&c.moving)local=null;
    const mine=packet(c.me,c.wing);
    if(c.root.userData.swimming)local=null;
    if(offer&&(clock-offer.start>22||!c.visit.active||c.wing!==offer.wing)){offer=null;join.hidden=true}
    if(space&&space!==c.scene){clear();return}
    if(!fx&&!local&&!c.visit.active&&!ambient.length)return;
    const others=c.visit.active?c.visit.others():[];
    const events=[];
    // Track a sequence once, independent of delivery jitter or clocks on the
    // other devices. Do not restart an action with each motion snapshot.
    for(const row of others){
      const data=row.action;
      if(!data||(c.wing===9?!row.privateSalon:row.privateSalon||row.wing!==c.wing)||!canPerform(bears[row.bear],data.kind)){
        remote.delete(row.bear);continue;
      }
      let run=remote.get(row.bear);
      if(!run||run.data.seq!==data.seq){
        if(run&&clock-run.start<.35&&data.kind!=='appraise')continue;
        run={data,me:row.bear,start:clock};remote.set(row.bear,run);
        if(data.kind==='radio'&&data.target===c.me){
          offer={variant:data.variant,start:clock,wing:c.wing};
          join.textContent='♫  '+bears[row.bear].name+' · '+listen();
          join.hidden=false;
        }
      }
      if(clock-run.start<durations[run.data.kind])events.push(run);
    }
    for(const id of remote.keys())if(!others.some(row=>row.bear===id))remote.delete(id);
    if(mine&&local)events.push(local);
    const marker=local?.data.kind;
    if(marker!==document.body.dataset.playingProp){
      if(marker)document.body.dataset.playingProp=marker;
      else delete document.body.dataset.playingProp;
    }
    if(!events.length&&!fx&&!ambient.length)return;
    if(events.length)models(c);
    const actions=ambient.slice();
    for(const run of events){
      const {kind,variant,target:id}=run.data,age=clock-run.start,duration=durations[kind];
      const source=fxByBear.get(run.me),target=fxByBear.get(id);
      if(!source||age>=duration)continue;
      if(kind==='appraise'){
        const art=c.frames?.[run.data.frame]?.point;
        if(art&&c.art)actions.push({source,kind,age,duration,variant,art});
        continue;
      }
      // Only an idle spectator should turn to watch a trick. Leave both the
      // walking path and another player's heading under their own control.
      if(target&&target!==c.root&&!others.some(r=>r.bear===id)&&!sitting(target)){
        const p=target.position;
        if(run.mark&&distance(p,run.mark)<=.035*dt){
          const weight=Math.min(1,Math.max(0,(duration-age)*2));
          const delta=Math.atan2(source.position.x-p.x,source.position.z-p.z)-target.rotation.y;
          target.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,age*3)*weight;
        }
        run.mark??=p.clone();
        run.mark.copy(p);
      }
      const near=target&&target!==source&&distance(source.position,target.position)<5&&
        Math.abs(source.position.y-target.position.y)<1;
      if(needsPartner(kind)&&!near)continue;
      actions.push({source,target:near?target:null,kind,age,duration,variant});
    }
    if(!fx){space=c.scene;fx=createSocialFX(space)}
    fx.step(actions,dt,time);
  }
  return {open,packet,step,reset:()=>fx?.reset(),clear,stop:()=>{local=null}};
}
