// Local HTTP preview only. Exercise direct sofa and tea service taps plus
// the nearby café action in both the desktop and handheld layouts.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const url=process.env.PLAYER_URL;
assert.ok(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname));
const engine=process.env.WEBKIT?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
try{
  for(const phone of [true,false]){
    const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
      isMobile:phone,hasTouch:phone,locale:phone?'zh-CN':'en-US'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(14000);
    await page.addInitScript(()=>{
      window.uses=0;
      document.addEventListener('gallery:engage',e=>{if(e.detail==='lounge')window.uses++});
      const dev=window.__THREE_DEVTOOLS__=new EventTarget();
      dev.addEventListener('observe',({detail:scene})=>{
        if(!scene.isScene)return;
        const render=scene.onAfterRender;
        scene.onAfterRender=function(renderer,room,camera,...args){
          render.call(this,renderer,room,camera,...args);
          if(renderer.getRenderTarget()||document.body.dataset.level!=='salons')return;
          const me=room.children.find(o=>o.visible&&o.userData.collection&&!o.userData.spectator);
          if(!me)return;
          window.seatCheck={
            x:me.position.x,z:me.position.z,pose:me.userData.pose,
            cup:['Tea bowl','Coffee cup'].find(k=>me.getObjectByName(k)?.visible)
          };
          // A passing reader has priority over a table behind it. Aim only
          // when the path to the tabletop is clear of the reader's body.
          window.clearSeat=xyz=>{
            const origin=camera.position,to=origin.clone().set(...xyz).sub(origin);
            return !room.children.some(o=>{
              if(!o.visible||!o.userData.spectator)return false;
              const d=o.position.clone().sub(origin);
              const k=(to.x*d.x+to.z*d.z)/(to.x*to.x+to.z*to.z);
              return k>0&&k<1&&Math.hypot(d.x-k*to.x,d.z-k*to.z)<.9;
            });
          };
          window.projectSeat=xyz=>{
            const p=me.position.clone().set(...xyz).project(camera);
            return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];
          };
        };
      });
    });
    const click=selector=>phone?page.tap(selector):page.click(selector);
    const tap=async xyz=>{
      const [x,y]=await page.evaluate(xyz=>window.projectSeat(xyz),xyz);
      assert.ok([x,y].every(n=>n>0));
      if(phone)await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
    };
    const look=async (pose,cup)=>page.waitForFunction(([a,b])=>
      window.seatCheck?.pose===a&&window.seatCheck?.cup===b,[pose,cup]);
    const capture=async tag=>{
      if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+(phone?'phone-':'desk-')+tag+'.jpg',quality:93});
    };
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
    await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:90000});
    await page.waitForFunction(()=>window.projectSeat!==undefined);
    await tap([-22,.55,-8.64]);
    await look('sit');
    await click('[data-sky=sipTea]');
    await look('sitTea','Tea bowl');
    await page.waitForTimeout(1050);
    await capture('tea');
    const before=await page.evaluate(()=>window.seatCheck);
    await click('[data-sky=nextSeat]');
    await page.waitForFunction(x=>window.seatCheck.x!==x,before.x);
    await look('sitTea','Tea bowl');
    await click('[data-sky=sipCoffee]');
    await look('sitCoffee','Coffee cup');
    await page.waitForTimeout(950);
    await capture('coffee');
    await click('[data-sky=cupDown]');
    await look('sit');
    await click('#interact');
    await look('');
    assert.equal(await page.evaluate(()=>window.uses),4);
    console.log('PASS',phone?'mobile':'desktop','sofa, tea, next seat, coffee, standing, engagement events');
    for(const [bay,point,drink,cup] of [[2,[20.544,.79,-10.03],'sitTea','Tea bowl'],[6,[-23.2,1.22,-54.05],'sitCoffee','Coffee cup']]){
      await click('[data-sky=map]');
      await click('[data-cmd=salon-'+bay+']');
      await page.waitForFunction(z=>Math.abs(window.seatCheck.z-z)<.3,point[2]-.95+5.65);
      await page.waitForTimeout(650);
      await capture('bay-'+bay);
      if(bay===6)await click('#interact');
      else{
        await page.waitForFunction(xyz=>window.clearSeat(xyz),point);
        await tap(point);
      }
      await look(drink,cup);
      await capture('served-'+bay);
      await page.keyboard.down('w');
      try{await look('')}finally{await page.keyboard.up('w')}
      console.log('PASS','service in bay',bay,'and walking away');
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close()}
