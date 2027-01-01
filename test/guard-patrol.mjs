// Run against the local player. CAPTURE is an optional filename prefix.
// Observe rendered rigs via Three.js. All movement uses player controls.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const url=process.env.PLAYER_URL;
assert.ok(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname));
const engine=process.env.WEBKIT||process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inSalon=(g,x)=>Math.abs(g.x-x)<11&&Math.abs(g.z+11)<11;

async function run(phone){
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const page=await browser.newPage({viewport,isMobile:phone,hasTouch:phone,locale:phone?'zh-CN':'en-US'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.addInitScript(()=>{
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const render=scene.onAfterRender;
      scene.onAfterRender=function(renderer,room,camera,...args){
        render.call(this,renderer,room,camera,...args);
        if(renderer.getRenderTarget()||document.body.dataset.level!=='salons')return;
        const me=room.children.find(o=>o.visible&&o.userData.collection&&!o.userData.spectator);
        const guards=[];
        room.traverseVisible(o=>{
          const {patrol,collection,spectator}=o.userData;
          if(patrol===undefined)return;
          const {x,z}=o.position.clone().setFromMatrixPosition(o.matrixWorld);
          const look=o.getObjectByName('Guard head')?.rotation.y;
          const boot=o.getObjectByName('Guard left boot')?.position.z;
          guards.push({id:patrol,x,z,look,boot,assigned:!!(collection||spectator)});
        });
        const {x,y,z}=camera.position;
        window.patrolFrame={guards,camera:{x,y,z,yaw:camera.rotation.y,pitch:-camera.rotation.x},
          pose:me?.userData.pose};
      };
    });
  });

  const click=selector=>phone?page.tap(selector):page.click(selector);
  const snapshot=()=>page.evaluate(()=>window.patrolFrame);
  const capture=async label=>{
    if(process.env.CAPTURE)await page.screenshot({
      path:process.env.CAPTURE+(phone?'phone-':'desk-')+label+'.jpg',quality:93});
  };
  const sample=async x=>{
    const {guards}=await snapshot();
    assert.equal(new Set(guards.map(g=>g.id)).size,guards.length,'duplicate on-duty ID');
    for(const g of guards){
      assert.ok(Number.isInteger(g.id)&&g.id>=1&&g.id<=10,'invalid patrol ID');
      assert.ok(!g.assigned,'guard occupies a bear slot');
      assert.ok(Number.isFinite(g.look)&&Number.isFinite(g.boot),'missing articulated head or boot');
    }
    return guards.filter(g=>inSalon(g,x));
  };
  const arrive=async x=>{
    await page.waitForFunction(x=>window.patrolFrame?.guards.some(g=>
      Math.abs(g.x-x)<11&&Math.abs(g.z+11)<11),x);
    const local=await sample(x);
    assert.ok(local.length>=1&&local.length<=2,'expected one or two patrols');
    assert.equal(await page.locator('#cast [data-friend-id]').count(),0);
    return local;
  };

  await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:90000});
  const entry=await arrive(-22);
  await page.waitForTimeout(900);
  await capture('entry');
  if(process.env.CAPTURE){
    // Sidestep into the officer's line of sight before the first round.
    await page.keyboard.down('d');
    await page.waitForTimeout(650);
    await page.keyboard.up('d');
    await page.keyboard.press('v');
    await page.waitForTimeout(160);
    await portrait(page,snapshot,viewport,-22,2);
    await capture('welcome');
    await page.keyboard.press('v');
  }
  // Follow the same identity through a walk and a head turn. A guard
  // can hold a post for several seconds before resuming its round.
  let moved=false;
  for(let i=0;i<100&&!moved;i++){
    await page.waitForTimeout(180);
    for(const g of await sample(-22)){
      const start=entry.find(a=>a.id===g.id);
      if(start&&distance(start,g)>.35&&Math.abs(start.look-g.look)>.08&&Math.abs(start.boot-g.boot)>.04)moved=true;
    }
  }
  assert.ok(moved,'no guard both walked and looked around');
  // Use the seat action since visitors can cross in front of the sofa.
  await click('[data-sky=props]');
  await click('[data-sky=rest]');
  await page.waitForFunction(()=>window.patrolFrame.pose==='sit');
  await click('#interact');
  await page.waitForFunction(()=>window.patrolFrame.pose==='');

  await click('[data-sky=map]');
  await click('[data-cmd=salon-2]');
  const sunroom=await arrive(22);
  assert.ok(sunroom.every(g=>entry.every(a=>a.id!==g.id)),'reused guard across salons');
  if(process.env.CAPTURE){
    await page.waitForTimeout(850);
    await capture('sunroom');
    await page.keyboard.press('v');
    await page.waitForTimeout(400);
    await portrait(page,snapshot,viewport,22,6);
    await capture('patrol');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',engine.name(),phone?'mobile':'desktop','walk, scan, seating, Sakura Court',
    entry.map(g=>g.id),'Sunroom',sunroom.map(g=>g.id));
  await page.close();
}

// Drag the first-person view toward the nearest patrol for an optional close-up.
async function portrait(page,snapshot,{width,height},salonX,steps){
  for(let i=0;i<steps;i++){
    const {guards,camera:c}=await snapshot();
    const g=guards.filter(g=>inSalon(g,salonX)).sort((a,b)=>distance(c,a)-distance(c,b))[0];
    if(!g)break;
    const delta=c.yaw-Math.atan2(c.x-g.x,c.z-g.z);
    const dx=Math.max(-width*.6,Math.min(width*.6,Math.atan2(Math.sin(delta),Math.cos(delta))/.0055));
    const dy=(Math.atan2(c.y-1.05,distance(c,g))-c.pitch)/.004;
    if(Math.hypot(dx,dy)>6){
      const x=(width-dx)/2,y=height*.43;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:4});
      await page.mouse.up();
    }else if(distance(c,g)>3.3){
      await page.keyboard.down('w');
      await page.waitForTimeout(Math.min(650,(distance(c,g)-2.7)*220));
      await page.keyboard.up('w');
    }
    await page.waitForTimeout(250);
  }
}

try{
  for(const phone of [true,false])await run(phone);
}finally{await browser.close()}
