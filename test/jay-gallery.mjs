// PLAYER_URL=http://127.0.0.1:PORT/ node test/jay-gallery.mjs [--webkit]
// Visit each hanging in the public build, without loading third-party sites.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';

const url=new URL(process.env.PLAYER_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
const {photos}=JSON.parse(await readFile(new URL('../src/jay-catalog.json',import.meta.url),'utf8'));
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);

async function tour(width,height,locale){
  const mobile=width<600;
  const p=await browser.newPage({locale,viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
  const failures=[];
  const hit=s=>mobile?p.tap(s):p.click(s);
  p.setDefaultTimeout(13000);
  p.on('pageerror',e=>failures.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
  await p.routeWebSocket('**/*',ws=>ws.close());
  await p.addInitScript(()=>{
    window.portraits={};
    const ready=new MutationObserver(()=>{
      if(document.body?.dataset.ready==='yes'){
        window.opened=performance.now();ready.disconnect();
      }
    });
    ready.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']});
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const draw=scene.onAfterRender;
      scene.onAfterRender=function(renderer,room,camera,...args){
        draw.call(this,renderer,room,camera,...args);
        if(renderer.getRenderTarget())return;
        for(const exhibit of room.children){
          const i=exhibit.userData.jayPhoto;
          if(i==null||!exhibit.visible)continue;
          const point=exhibit.position.clone().project(camera);
          if(point.z<1&&point.z>0&&Math.abs(point.x)<1&&Math.abs(point.y)<1)
            window.portraits[i]=[(1+point.x)*innerWidth/2,(1-point.y)*innerHeight/2];
        }
      };
    });
  });
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await p.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:90000});
  for(const [room,i] of [[0,1],[1,0],[2,4],[5,2],[6,3],[8,5]]){
    if(room){await hit('#skyBar [data-sky=map]');await hit('[data-cmd=salon-'+room+']')}
    await p.waitForFunction(i=>window.portraits[i],i);
    const [x,y]=await p.evaluate(i=>window.portraits[i],i);
    if(!room){
      const requests=await p.evaluate(()=>performance.getEntriesByType('resource')
        .filter(r=>r.name.includes('/jay-exhibit/')).map(r=>r.startTime-window.opened));
      assert.equal(requests.length,1);
      assert.ok(requests[0]>=950,'The gallery must open before concert photos load');
      if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'/jay-sakura-'+engine.name()+'-'+width+'.jpg',quality:94});
    }
    if(mobile)await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    const img=p.locator('#jayDetail img');
    await img.evaluate(e=>e.decode());
    assert.ok((await img.getAttribute('src')).endsWith('/'+photos[i].file));
    const credit=await p.locator('#jayDetail .jayCredit').innerText();
    assert.ok(credit.includes(photos[i].license)&&credit.includes(photos[i].author));
    await hit('#jayArchive .x');
  }
  assert.deepEqual(failures,[]);
  await p.close();
  console.log('PASS',engine.name(),width,'six in-room photographs, lazy loading, taps and credits');
}

try{
  await tour(390,844,'zh-CN');
  await tour(1440,900,'en-US');
}finally{await browser.close()}
