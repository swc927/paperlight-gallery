import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {chromium} from 'playwright';
import {planWall,batch} from '../src/print-plan.js';

const browser=await chromium.launch({headless:true,...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})});
const url=new URL('../dist/Paperlight.html',import.meta.url).href;
// Strict assertion diffs could expose the collector's titles, IDs or traits.
const matches=(actual,expected,step)=>assert.ok(isDeepStrictEqual(actual,expected),step);
async function tour(touch){
  const width=touch?390:1366,height=touch?844:820;
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch});
  // Capture print requests instead of speaking 90 times during the wall sweep.
  await p.addInitScript(()=>{
    window.printLines=0;
    const start=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(this.id==='printAudio'){window.printLines++;this.muted=true}
      return start.call(this);
    };
  });
  p.setDefaultTimeout(18000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected external request')});
  const el=s=>p.locator(s),key=k=>p.keyboard.press(k);
  const click=s=>touch?el(s).tap():el(s).click();
  const trip=id=>click('[data-trip="'+id+'"]'),cmd=id=>click('[data-cmd="'+id+'"]');
  const point=(x,y)=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);
  const close=()=>touch?cmd('close'):key('Escape');
  const render=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  await p.goto(url);
  await el('body[data-ready]').waitFor({state:'attached',timeout:60000});
  const personal=await el('#prints').evaluate(node=>{
    const data=JSON.parse(node.textContent);
    return data?.items.map(({title,number,traits})=>({title,number,traits}));
  });
  if(!personal)await trip('enter');
  await el('[data-trip="wall"]').waitFor();
  await render();
  assert.equal(await el('.bubble:visible').count(),0);
  // Aim through the first stationary visitor's upper body, before they
  // move on. Use the Aisle camera and the real canvas click/tap handler.
  const tilt=-.15,d=3.75*Math.cos(tilt),dz=5.86+d+5.12,dy=1.24-1.46-d*Math.tan(tilt);
  const depth=dz*Math.cos(tilt)-dy*Math.sin(tilt);
  const fov=Math.min(79,58+Math.max(0,1.45-width/height)*18);
  const scale=height/2/Math.tan(fov*Math.PI/360)/depth;
  const x=width/2-4.85*scale,y=height/2-(dy*Math.cos(tilt)+dz*Math.sin(tilt))*scale;
  assert.ok(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id==='world',[x,y]));
  await point(x,y);await render();
  assert.ok(await el('#overlay.chat,#overlay.duet').isHidden(),'Selecting a salon visitor opened dialogue');
  if(await el('#overlay.printView,#overlay.showtime').isVisible())await close();
  await el('#hud').waitFor();
  const n=personal?.length??48;
  const phanta=await el('#prints').evaluate(node=>JSON.parse(node.textContent)?.series==='PhantaBear');
  async function checkLink(i){
    const link=el('.openSeaLink');
    if(!phanta){assert.equal(await link.count(),0);return}
    const address='https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/';
    matches(await link.getAttribute('href'),address+personal[i].number,'OpenSea item matches the actual print');
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
  }
  const countLines=()=>p.evaluate(()=>printLines);
  await trip('list');
  const titles=await el('.mini').evaluateAll(nodes=>nodes.map(b=>b.getAttribute('aria-label')));
  assert.equal(titles.length,n);
  if(personal)matches(titles,personal.map(item=>item.title),'Catalogue order');
  const columns=await el('.mini').evaluateAll(nodes=>{
    const rects=nodes.map(node=>node.getBoundingClientRect());
    const k=rects.findIndex(r=>r.top>rects[0].top+3);
    return k<0||rects[k].top>=rects[0].bottom;
  });
  assert.ok(columns,'Thumbnails overlap');
  const search=el('input[type=search]');
  const filter=value=>search.fill(value).catch(()=>{throw Error('Could not enter private search term')});
  await search.fill('no-match-xyz');
  assert.equal(await el('.mini').count(),0);
  if(personal){
    const trait=Object.values(personal[0].traits)[0];
    if(trait){
      await filter(trait.toLowerCase());
      assert.ok(await el('.mini').count()>=1);
    }
    await filter(personal.at(-1).number);
  }else await search.fill('');
  const before=await countLines();
  await cmd('collect-'+(n-1));
  assert.equal(await countLines(),before+Number(phanta));
  if(phanta){
    await cmd('printPlay');
    await cmd('printMute');
    assert.equal(await countLines(),before+2);
    await cmd('newer');
    assert.equal(await countLines(),before+2);
    await cmd('older');
    await cmd('printMute');
    assert.equal(await countLines(),before+3);
  }
  matches(await el('.labelText h2').textContent(),titles.at(-1),'Last catalogue selection');
  await checkLink(n-1);
  if(phanta){
    await el('[data-cmd=printMute]').focus();
    await key('Tab');
    assert.equal(await el('.openSeaLink:focus').count(),1);
  }
  await click('.plaqueImage');
  await el('.fullPrint').evaluate(img=>img.decode());
  await checkLink(n-1);
  await close();
  assert.equal(await countLines(),before+(phanta?3:0),'Returning from zoom must stay quiet');
  await cmd('shelves');
  matches(await search.inputValue(),personal?.at(-1).number??'','Restored search term');
  await search.fill('');await cmd('collect-0');
  if(touch)await cmd('older');else await key('ArrowLeft');
  matches(await el('.labelText h2').textContent(),titles.at(-1),'Previous print wraparound');
  await checkLink(n-1);
  await cmd('locate');await el('#hud').waitFor();await render();
  await point(width/2,height/2);
  matches(await el('.labelText h2').textContent(),titles.at(-1),'Located side print');
  await checkLink(n-1);
  await close();
  const total=Math.ceil(n/batch);
  const page=async k=>el('#pageLabel').filter({hasText:k+' / '+total}).waitFor();
  await page(total);
  for(let k=1;k<=total;k++){
    if(touch)await trip('forward');else await key(']');
    await page(k);
  }
  if(total>1){
    if(touch)await trip('back');else await key('[');
    await page(total-1);
  }
  await trip('wall');await render();
  assert.equal(await el('.bubble:visible').count(),0);
  if(!touch){
    // Project each centre independently to exercise actual ray picking.
    const {slots}=planWall(n),pitch=Math.atan(1.91/8.6);
    const s=Math.sin(pitch),c=Math.cos(pitch),f=height/2/Math.tan(29*Math.PI/180);
    const baseline=await countLines();
    for(const [i,pos] of slots.entries()){
      const y=pos.y-2.61,depth=8.6*c+y*s;
      await point(width/2-pos.x*f/depth,height/2-(y*c-8.6*s)*f/depth);
      const title=await el('.labelText h2').textContent();
      await checkLink(i);
      matches(title,titles[i],`Wall position ${i}`);
      assert.equal(await countLines(),baseline+(phanta?i+1:0),'One reaction per bear print');
      if(personal)matches(await el('dd').allTextContents(),Object.values(personal[i].traits),`Traits at position ${i}`);
      await close();
    }
    if(phanta)assert.ok(await p.evaluate(()=>Math.abs(document.getElementById('printAudio').duration-.902)<.002));
    console.log('PASS all',n,'rear wall selections, catalogue order and detail labels');
  }
  await trip('stage');await trip('entry');
  await click('#cast button[data-i="3"]');await click('#portrait');await close();
  await click('#stories');await el('#quote').waitFor();await close();
  await click('#galleries');await cmd('lobby');
  await el('[data-trip="enter"]').waitFor();
  if(touch)await trip('enter');else await key('j');
  await el('[data-trip="wall"]').waitFor();
  await click('#galleries');await cmd('warp2');await el('#hud').waitFor();
  await click('#galleries');await cmd('salon');await el('[data-trip="wall"]').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',touch?'touch':'desktop','search, focus, wraparound, all frame sets, stage, cast, scenes and room changes offline');
  await p.close();
}
try{
  await tour(false);
  await tour(true);
}finally{await browser.close()}
