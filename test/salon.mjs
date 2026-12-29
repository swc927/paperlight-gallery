import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {planWall,batch} from '../src/print-plan.js';

const browser=await chromium.launch({headless:true,...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})});
const url=new URL('../dist/Paperlight.html',import.meta.url).href;
async function tour(touch){
  const width=touch?390:1366,height=touch?844:820;
  const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch});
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
  const n=personal?.length??48;
  await trip('list');
  const titles=await el('.mini').evaluateAll(nodes=>nodes.map(b=>b.getAttribute('aria-label')));
  assert.equal(titles.length,n);
  if(personal)assert.deepEqual(titles,personal.map(item=>item.title));
  const columns=await el('.mini').evaluateAll(nodes=>{
    const rects=nodes.map(node=>node.getBoundingClientRect());
    const k=rects.findIndex(r=>r.top>rects[0].top+3);
    return k<0||rects[k].top>=rects[0].bottom;
  });
  assert.ok(columns,'Thumbnails overlap');
  const search=el('input[type=search]');
  await search.fill('no-match-xyz');
  assert.equal(await el('.mini').count(),0);
  if(personal){
    const trait=Object.values(personal[0].traits)[0];
    if(trait){
      await search.fill(trait.toLowerCase());
      assert.ok(await el('.mini').count()>=1);
    }
    await search.fill(personal.at(-1).number);
  }else await search.fill('');
  await cmd('collect-'+(n-1));
  assert.equal(await el('.labelText h2').textContent(),titles.at(-1));
  await click('.plaqueImage');
  await el('.fullPrint').evaluate(img=>img.decode());
  await close();await cmd('shelves');
  assert.equal(await search.inputValue(),personal?.at(-1).number??'');
  await search.fill('');await cmd('collect-0');
  if(touch)await cmd('older');else await key('ArrowLeft');
  assert.equal(await el('.labelText h2').textContent(),titles.at(-1));
  await cmd('locate');await el('#hud').waitFor();await render();
  await point(width/2,height/2);
  assert.equal(await el('.labelText h2').textContent(),titles.at(-1));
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
    for(const [i,pos] of slots.entries()){
      const y=pos.y-2.61,depth=8.6*c+y*s;
      await point(width/2-pos.x*f/depth,height/2-(y*c-8.6*s)*f/depth);
      const title=await el('.labelText h2').textContent();
      assert.equal(title,titles[i],`Wall position ${i}`);
      if(personal)assert.deepEqual(await el('dd').allTextContents(),Object.values(personal[i].traits));
      await close();
    }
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
