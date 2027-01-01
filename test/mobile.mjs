// Exercise the public build locally with real touch events and no wallet.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const safari=process.argv.includes('--webkit');
const browser=await (safari?webkit:chromium).launch({headless:true,
  executablePath:safari?undefined:process.env.CHROME||undefined});
try{
  const errors=[];
  const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  const cdp=safari?null:await page.context().newCDPSession(page);
  const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  const tap=s=>page.locator(s).first().tap();
  const size=async (width,height,insets={})=>{
    await page.setViewportSize({width,height});
    await cdp?.send('Emulation.setSafeAreaInsetsOverride',{insets});
    await frame();
  };
  const sizes=[[320,568],[360,640],[390,844,{top:47,bottom:34}],[428,926],[568,320],
    [640,360],[812,375,{left:48,right:48,bottom:21}],[844,390],[915,412],[768,1024],[1024,768]];
  async function check(screen,selector){
    for(const [width,height,insets] of sizes){
      await size(width,height,insets);
      const issues=await page.evaluate(selector=>{
        const problems=[];
        const controls=[...document.querySelectorAll(selector)].filter(node=>node.offsetWidth&&node.offsetHeight);
        const key=node=>node.id||node.dataset.sky||node.dataset.cmd||node.dataset.trip||node.tagName;
        controls.forEach((node,i)=>{
          const a=node.getBoundingClientRect();
          if(a.top<-.5||a.left<-.5||a.right>innerWidth+.5||a.bottom>innerHeight+.5)
            problems.push('clipped '+key(node));
          for(const peer of controls.slice(0,i)){
            const b=peer.getBoundingClientRect();
            const overlap=Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&
              Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
            if(overlap)problems.push('overlap '+key(node)+' / '+key(peer));
          }
        });
        for(const button of document.querySelectorAll('#wealthGate [data-wealth]:not([hidden])')){
          const r=button.getBoundingClientRect(),img=button.querySelector('img').getBoundingClientRect();
          if(r.width<44||r.height<44||img.top<r.top-.5||button.scrollHeight>button.clientHeight+2)
            problems.push('collapsed VVIP portrait '+button.dataset.wealth);
        }
        for(const panel of document.querySelectorAll('.panel,.gCurtain,#gCard,.bearCards,.shelves,#overlay,#wealthChoices')){
          if(panel.scrollWidth>panel.clientWidth+1)problems.push('overflow '+key(panel));
        }
        return problems;
      },selector);
      assert.deepEqual(issues,[],screen+' '+width+'×'+height+' '+issues.join(', '));
    }
    console.log('PASS',screen,sizes.length,'phone and tablet sizes');
  }
  const activePanel=()=>page.locator('#overlay').evaluate(el=>el.hidden?'gallery':el.className);
  const viewport=()=>page.locator('meta[name=viewport]').getAttribute('content');
  // CDP can pinch with two actual touch points and pan the visual viewport.
  // WebKit is covered by layout and tap checks only.
  async function pinch(fallback=false){
    const original=await viewport();
    const modal=await activePanel();
    if(fallback)await page.evaluate(()=>{
      // Simulate a browser retaining its own page scale after a viewport edit.
      const meta=document.querySelector('meta[name=viewport]');
      Object.defineProperty(meta,'content',{configurable:true,get:()=>meta.getAttribute('content'),set(){}});
    });
    const {width,height}=page.viewportSize();
    await cdp.send('Input.synthesizePinchGesture',{x:Math.round(width*.48),y:Math.round(height*.45),
      scaleFactor:2.65,relativeSpeed:2000,gestureSourceType:'touch'});
    await page.waitForFunction(()=>visualViewport.scale>2&&document.querySelector('#fitView[data-floating]'));
    await frame();
    const point=await page.locator('#fitView').evaluate(button=>{
      const v=visualViewport,r=button.getBoundingClientRect();
      const x=r.left+r.width/2,y=r.top+r.height/2;
      return {x:x-v.offsetLeft,y:y-v.offsetTop,hit:document.elementFromPoint(x,y)?.closest('button')===button,
        panned:v.offsetLeft>0&&v.offsetTop>0,size:r.height*v.scale};
    });
    assert.ok(point.panned&&point.hit&&point.size>40,'Fit remains accessible after a pan and pinch');
    await page.touchscreen.tap(point.x,point.y);
    await page.waitForFunction(fallback=>{
      const v=visualViewport,r=document.getElementById('world').getBoundingClientRect();
      return !document.querySelector('#fitView[data-floating]')&&(fallback?v.scale>2:v.scale===1)&&
        Math.abs(r.width-v.width)<1&&Math.abs(r.height-v.height)<1&&
        Math.abs(r.left-v.offsetLeft)<1&&Math.abs(r.top-v.offsetTop)<1;
    },fallback);
    assert.equal(await viewport(),original);
    assert.equal(await activePanel(),modal);
    if(fallback){
      await page.evaluate(()=>{delete document.querySelector('meta[name=viewport]').content});
      await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
      await page.waitForFunction(()=>!document.body.style.getPropertyValue('--fit-layout'));
    }
    console.log('PASS one tap after touch pinch',modal,fallback?'browser retained scale':'native scale restored');
  }
  await page.goto(new URL('../dist/pages/index.html#lightboxes',import.meta.url).href);
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:90000});
  await page.evaluate(()=>document.fonts.ready);
  const hud='#hud header,#hud button,#pad';
  const sky=key=>tap('#skyBar [data-sky="'+key+'"]');
  const place=where=>page.waitForFunction(where=>document.getElementById('location').textContent.trim().toUpperCase()===where,where);
  assert.deepEqual(await page.locator('#skyBar button:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.sky)),
    ['menu','map','bears','props','friends','camera']);
  await check('gallery · compact controls',hud);
  await tap('#skyTag [data-sky=vvip]');
  await page.locator('#wealthGate [data-wealth]').first().waitFor();
  await tap('#wealthGate .x');
  assert.equal(await activePanel(),'gallery');
  await size(390,844);
  if(cdp)await pinch();
  await sky('map');
  await tap('#overlay [data-sky=roof]');
  await place('MARINA BAY ROOFTOP');
  await check('rooftop',hud);
  await size(390,844);
  await page.locator('#interact').filter({hasText:'Swim'}).tap();
  await page.locator('body[data-pool=swim]').waitFor({state:'attached'});
  await check('swimming',hud);
  await size(390,844);
  await tap('#skyHint [data-sky=splash]');
  if(cdp)await pinch();
  await page.locator('#interact').filter({hasText:'Climb out'}).tap();
  await page.locator('body[data-pool=deck]').waitFor({state:'attached'});
  console.log('PASS swim, splash and climb out');
  await size(390,844);
  await sky('map');
  await tap('[data-cmd=salon-0]');
  await place('SAKURA COURT');
  await sky('bears');
  await page.locator('#overlay.bears').waitFor();
  await tap('button.x');
  await sky('camera');
  await page.locator('#overlay h2').filter({hasText:'Photo studio'}).waitFor();
  await tap('button.x');
  console.log('PASS compact controls, rooftop round trip, bear album and photo studio');
  // Keep exercising all previous direct controls through Full controls.
  await sky('menu');
  await tap('button[data-sky=extras]');
  await page.locator('body.classic #hud').waitFor();
  await check('gallery · full controls',hud);
  await size(390,844);
  // Reach VVIP from the floor plan without opening the exhibit checkout.
  await tap('[data-trip=map]');
  await tap('[data-cmd=door]');
  await page.getByRole('button',{name:/Enter VVIP/}).waitFor();
  await page.touchscreen.tap(195,422);
  await page.locator('#wealthGate').waitFor();
  assert.equal(await page.locator('#gExit,#gApply').count(),0);
  assert.equal(await page.locator('#wealthGate [data-wealth="0"]').count(),0);
  await check('VVIP character admission','#wealthGate .x');
  await size(390,844);
  await tap('#wealthGate [data-wealth="23"]');
  await page.locator('#gExit').waitFor();
  assert.equal(await page.locator('#wealthGate').count(),0);
  assert.equal(await page.locator('#gCard form').count(),0);
  await tap('#gExit');
  await page.keyboard.down('w');
  try{await page.locator('#gExit').waitFor({timeout:25000})}
  finally{await page.keyboard.up('w')}
  await tap('#gExit');
  await tap('[data-trip=map]');
  await tap('[data-cmd=salon-0]');
  console.log('PASS map, tap, walk through VVIP and return');
  await tap('#view');
  assert.equal(await page.locator('#view span').textContent(),'Third person');
  if(cdp)await pinch();else await tap('#fitView');
  assert.equal(await page.locator('#view span').textContent(),'First person');
  await tap('[data-team=choose]');
  if(cdp)await pinch();
  await check('album','.bearTitle a,.bearTitle button,.bearFilter select,.bearFilter input,.bearBook .x');
  await tap('button.x');
  await tap('[data-trip=theatre]');
  await page.locator('[data-trip=arcade]').waitFor();
  await check('theatre',hud);
  await tap('[data-trip=list]');
  await check('prints','.folio .x,.findPrint input');
  await tap('.mini');
  await check('label','.collector .x');
  await tap('[data-cmd=previewBear]');
  await check('preview','.portrait .x,.strip button,#lens');
  await tap('button.x');
  await tap('button.x');
  await tap('#vvip');
  await page.locator('#gExit').waitFor();
  assert.equal(await page.locator('#wealthGate').count(),0);
  await check('VVIP','.gTools button,#gStick');
  await size(844,390,{left:44,right:44,bottom:21});
  if(cdp)await pinch();
  await tap('#gApply');
  await check('guest panel','#gClose');
  await tap('#gClose');
  await tap('#gExit');
  if(cdp){
    await size(390,844);
    await pinch(true);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
