// Real canvas input in a private solo session. Quiet mode isolates the tap
// response from other visitors' independent tricks.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const url=new URL(process.env.PLAYER_URL||'../dist/pages/index.html',import.meta.url);
assert(url.protocol==='file:'||['localhost','127.0.0.1'].includes(url.hostname),'Use a local PLAYER_URL.');
const browser=process.argv.includes('--webkit')?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME||undefined});
async function check(touch){
  const viewport=touch?{width:390,height:844}:{width:1366,height:820};
  const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,locale:touch?'zh-TW':'en-US',
    offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const after=scene.onAfterRender;
      scene.onAfterRender=function(renderer,s,camera,...rest){
        after.call(this,renderer,s,camera,...rest);
        if(renderer.getRenderTarget()||document.body.dataset.level!=='salons')return;
        const roots=s.children.filter(r=>r.visible&&r.userData.collection);
        const self=roots.find(r=>!r.userData.spectator);
        if(!self)return;
        const sparkle=s.children.find(o=>o.name==='Social · glint'&&o.visible&&o.count);
        window.drawn={position:self.position.toArray(),sparkles:sparkle?.count||0};
        window.aim=()=>{
          const projected=r=>{
            const head=r.children[0].children[0];
            const p=head.localToWorld(r.position.clone().set(0,.44,0));
            const d=p.distanceTo(camera.position);
            p.project(camera);
            return {bear:r.userData.bearNumber,x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2,d,z:p.z};
          };
          // Only tap a fully visible crown. Exclude anyone behind our own
          // silhouette or hidden by a navigation control.
          const me=projected(self);
          return roots.filter(r=>r.userData.spectator).map(projected)
            .filter(p=>p.z>0&&p.z<1&&p.d<10&&p.x>78&&p.x<innerWidth-78&&p.y>100&&
              (p.d<me.d||Math.abs(p.x-me.x)>innerHeight*.16)&&
              document.elementFromPoint(p.x,p.y)?.id==='world')
            .sort((a,b)=>a.d-b.d)[0];
        };
      };
    });
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:75000});
  const hit=await (await page.waitForFunction(()=>window.aim?.(),null,{timeout:12000})).jsonValue();
  const start=await page.evaluate(()=>window.drawn);
  assert.equal(start.sparkles,0);
  if(touch)await page.touchscreen.tap(hit.x,hit.y);
  else await page.mouse.click(hit.x,hit.y);
  await page.waitForFunction(()=>document.body.dataset.visitorShow&&window.drawn.sparkles>2,null,{timeout:4800});
  assert.equal(await page.locator('body').getAttribute('data-visitor-show'),hit.bear+'-hat');
  await page.waitForFunction(()=>!document.body.dataset.visitorShow&&!window.drawn.sparkles,null,{timeout:8500});
  assert.deepEqual(await page.evaluate(()=>window.drawn.position),start.position);
  assert.ok(await page.locator('#overlay').isHidden());
  assert.deepEqual(errors,[]);
  console.log('PASS',touch?'Phone tap':'Desktop click','shows the projected visitor’s hat and sparkles, then clears without opening a panel or moving the player.');
  await page.close();
}
try{await check(false);await check(true)}finally{await browser.close()}
