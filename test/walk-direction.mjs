// Local player only. Compare the visible torso's +Z normal with the actual
// world-space step, separately from the animation of the feet.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const url=process.env.PLAYER_URL;
assert.ok(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname));
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);

function observe(){
  const dev=window.__THREE_DEVTOOLS__=new EventTarget();
  window.samples=[];
  window.command='idle';
  dev.addEventListener('observe',({detail:scene})=>{
    if(!scene.isScene)return;
    const render=scene.onAfterRender;
    scene.onAfterRender=function(renderer,room,camera,...args){
      render.call(this,renderer,room,camera,...args);
      if(renderer.getRenderTarget()||document.body.dataset.level!=='salons')return;
      const rigs={};
      for(const o of room.children){
        const {patrol,collection,spectator,bearNumber}=o.userData;
        if(!o.visible||!(patrol||collection))continue;
        const id=patrol?'guard-'+patrol:spectator?'reader-'+bearNumber:'player';
        const m=o.matrixWorld.elements;
        const torso=patrol?o.getObjectByName('Guard coat'):o.children[0];
        const face=torso.matrixWorld.elements;
        // The collection rig's direct children are body, legs and shoes.
        const feet=patrol?['Guard left boot','Guard right boot'].map(name=>o.getObjectByName(name)):o.children.slice(3,5);
        const lift=patrol?.155:.114;
        rigs[id]={instance:o.id,x:m[12],z:m[14],fx:face[8],fz:face[10],
          feet:feet.map(({position:p})=>[p.y-lift,p.z])};
      }
      window.samples.push({time:performance.now(),cmd:window.command,rigs});
      // Pick an exposed patch of floor. A passing visitor's clothing gets
      // the click first if it crosses the sightline to the destination.
      window.floorPoint=()=>{
        const eye=camera.position;
        let best=-Infinity,target;
        for(const z of [-7.1,-6.35])for(let x=-24;x<=-18;x+=.4){
          if(Math.hypot(x-rigs.player.x,z-rigs.player.z)<1.3)continue;
          const p=eye.clone().set(x,0,z).project(camera);
          if(Math.abs(p.x)>.8||p.y<-.76||p.y>0)continue;
          const dx=x-eye.x,dz=z-eye.z;
          let clearance=3;
          for(const [id,q] of Object.entries(rigs)){
            if(!id.startsWith('reader'))continue;
            const u=q.x-eye.x,v=q.z-eye.z;
            const t=Math.max(0,Math.min(1,(dx*u+dz*v)/(dx*dx+dz*dz)));
            clearance=Math.min(clearance,Math.hypot(u-t*dx,v-t*dz));
          }
          const score=clearance-.35*Math.abs(p.x);
          if(score>best){best=score;target={x,z,sx:(1+p.x)*innerWidth/2,sy:(1-p.y)*innerHeight/2}}
        }
        return target;
      };
    };
  });
}

async function walk(phone){
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,locale:phone?'zh-CN':'en-US'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(observe);
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:60000});
  await page.waitForFunction(()=>window.samples.at(-1)?.rigs.player);
  const set=cmd=>page.evaluate(cmd=>{window.command=cmd},cmd);
  // Let readers start interacting, then reverse directly and cross a patrol.
  await page.waitForTimeout(1400);
  const touch=phone&&engine===chromium?await page.context().newCDPSession(page):null;
  const pad=touch&&await page.locator('#pad').boundingBox();
  for(const [key,dx,dz] of [['d',1,0],['a',-1,0],['w',0,-1],['s',0,1]]){
    await set(key);
    if(touch){
      const x=pad.x+pad.width/2,y=pad.y+pad.height/2;
      const send=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',[{x,y}]);
      await send('touchMove',[{x:x+dx*pad.width*.4,y:y+dz*pad.height*.4}]);
      await page.waitForTimeout(970);
      await send('touchEnd',[]);
    }else{
      await page.keyboard.down(key);
      await page.waitForTimeout(970);
      await page.keyboard.up(key);
    }
  }
  await set('tap');
  const target=await page.evaluate(()=>window.floorPoint());
  assert.ok(target,'no open floor in the camera view');
  if(phone)await page.touchscreen.tap(target.sx,target.sy);
  else await page.mouse.click(target.sx,target.sy);
  await page.waitForTimeout(1800);
  await set('idle');
  await page.waitForTimeout(1800);
  const samples=await page.evaluate(()=>window.samples);
  await page.close();
  assert.deepEqual(errors,[]);
  return {samples,target};
}

function measure({samples,target}){
  const stats={},runs={},keys={d:[1,0],a:[-1,0],w:[0,-1],s:[0,1]};
  for(let i=1;i<samples.length;i++){
    const {time,cmd,rigs}=samples[i],last=samples[i-1],dt=(time-last.time)/1000;
    for(const [id,p] of Object.entries(rigs)){
      const prev=last.rigs[id];
      const key=id==='player'?cmd:id.split('-')[0];
      if(key==='idle')continue;
      if(!prev||prev.instance!==p.instance||dt<=0||dt>.2){delete runs[id];continue}
      const dx=p.x-prev.x,dz=p.z-prev.z,d=Math.hypot(dx,dz);
      // Ignore camera cuts, teleports, respawns and sub-millimetre jitter.
      if(d<.0007||d>.32){delete runs[id];continue}
      const s=stats[key]??={distance:0,forward:0,intended:0,back:0,longest:0,plant:0,swing:0,planted:0,lifted:0};
      const cos=(p.fx*dx+p.fz*dz)/(d*Math.hypot(p.fx,p.fz));
      s.distance+=d;s.forward+=cos*d;
      if(id==='player'){
        const [u,v]=keys[key]||[target.x-prev.x,target.z-prev.z];
        s.intended+=(dx*u+dz*v)/Math.hypot(u,v);
      }
      // A brief pivot is normal on a reversal. Track uninterrupted travel
      // facing away from the new heading, independently for each actor.
      if(cos<-.25){
        const run=runs[id]??={time:0,d:0};
        run.d+=d;run.time+=dt;s.back+=d;
        if(run.time>.34&&run.d>s.longest){s.longest=run.d;s.actor=id}
      }else delete runs[id];
      // A planted sole travels backwards relative to the moving pelvis.
      // A raised sole should return forwards through the middle of the arc.
      for(const [j,[h,z]] of p.feet.entries()){
        const [oldH,oldZ]=prev.feet[j],step=z-oldZ;
        if(Math.abs(step)<.001)continue;
        if(Math.max(h,oldH)<.001){s.plant++;if(step<0)s.planted++}
        if(Math.min(h,oldH)>.035){s.swing++;if(step>0)s.lifted++}
      }
    }
  }
  return stats;
}

function check(stats,label){
  const failures=[];
  for(const key of ['d','a','w','s','tap','reader','guard']){
    const s=stats[key],player=key!=='reader'&&key!=='guard';
    if(!s||s.distance<.6){failures.push(key+' did not walk');continue}
    const {distance,forward,intended,longest,actor,plant,swing,planted,lifted}=s;
    const report={metres:distance,heading:forward/distance,reverse:longest,stance:planted/plant,swing:lifted/swing};
    if(player)report.intent=intended/distance;
    console.log(label,key,Object.entries(report).map(([k,v])=>k+'='+v.toFixed(2)).join(' '),actor||'');
    if(player&&intended<.78*distance)failures.push(key+' input moved in the wrong direction');
    if(!(forward/distance>(player?.77:.65))||longest>.38)failures.push((actor||key)+' walked backwards');
    if(!(plant>=4&&swing>=3&&planted/plant>.72&&lifted/swing>.72))failures.push(key+' foot cycle');
  }
  return failures;
}

try{
  const failures=[];
  for(const phone of [false,true]){
    const label=engine.name()+(phone?' mobile':' desktop');
    failures.push(...check(measure(await walk(phone)),label).map(f=>label+' '+f));
  }
  assert.deepEqual(failures,[]);
}finally{await browser.close()}
