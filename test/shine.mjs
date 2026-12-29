// Test the offline build through the same controls used by visitors.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {planWall} from '../src/print-plan.js';

const url=new URL('../dist/Paperlight.html#salon',import.meta.url).href;
const browser=await chromium.launch({headless:true,...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})});

// Project the interior of every pane in the Full wall camera, avoiding the gold mouldings.
function wallRegions(count,width,height){
  const {slots,step}=planWall(count),aspect=width/height;
  const fov=Math.min(79,58+Math.max(0,1.45-aspect)*18);
  const f=height/2/Math.tan(fov*Math.PI/360),d=Math.min(17.58,Math.max(8.6,12.4*f/width));
  const angle=Math.atan(1.91/d),s=Math.sin(angle),c=Math.cos(angle);
  return slots.map(({x,y})=>{
    const dy=y-2.61,scale=f/(d*c+dy*s);
    return [width/2-x*scale,height/2-(dy*c-d*s)*scale,.39*step*scale];
  });
}

async function run(touch){
  const label=touch?'touch':'desktop',width=touch?390:1280,height=touch?844:800;
  const page=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(18000);
  let failed=false,step='loading';
  page.on('pageerror',()=>{failed=true});
  page.on('request',r=>{if(/^https?:/.test(r.url()))failed=true});
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error|context lost/i.test(m.text()))failed=true});
  const el=s=>page.locator(s),click=s=>touch?el(s).tap():el(s).click();
  const trip=id=>click('[data-trip='+id+']'),cmd=id=>click('[data-cmd='+id+']');
  const pressed=s=>el(s).getAttribute('aria-pressed');
  const point=([x,y])=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y);

  async function check(view,regions){
    step=view;
    // Read the WebGL canvas after rendering, excluding all DOM overlays.
    // Keep artwork in the page. Only aggregate differences leave the browser.
    const capture=()=>el('#world').evaluateHandle(async (world,areas)=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const canvas=document.createElement('canvas');
      canvas.width=innerWidth;canvas.height=innerHeight;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(world,0,0,innerWidth,innerHeight);
      return areas.map(([x,y,r])=>ctx.getImageData(x-r,y-r,2*r,2*r).data);
    },[[width/2,32,20],...regions]);
    assert.equal(await pressed('[data-trip=shine]'),'true');
    const on=await capture();
    await trip('shine');assert.equal(await pressed('[data-trip=shine]'),'false');
    const off=await capture();
    await trip('shine');assert.equal(await pressed('[data-trip=shine]'),'true');
    const restored=await capture();
    const {background,mean,minimum,drift}=await page.evaluate(([a,b,c])=>{
      function delta(x,y){
        let sum=0;
        for(let i=0;i<x.length;i++)if(i%4!==3)sum+=Math.abs(x[i]-y[i]);
        return sum*4/(3*x.length);
      }
      const [background,...changes]=a.map((pixels,i)=>delta(pixels,b[i]));
      return {background,mean:changes.reduce((x,y)=>x+y)/changes.length,minimum:Math.min(...changes),
        drift:Math.max(...a.map((pixels,i)=>delta(pixels,c[i])))};
    },[on,off,restored]);
    await Promise.all([on,off,restored].map(frame=>frame.dispose()));
    assert.ok(background<.03&&drift<.03,view+' changed background or failed to restore');
    assert.ok(minimum>.02&&mean>.45&&mean<24,view+' reflection range, mean '+mean+', minimum '+minimum);
    assert.ok(!failed,'Unexpected request, browser or shader error');
    console.log('PASS',label,view,'mean RGB change',mean.toFixed(2),'/ 255, restored',drift.toFixed(3));
  }

  try{
    await page.goto(url,{timeout:80000});
    await el('body[data-ready]').waitFor({state:'attached',timeout:80000});
    step='freeze lighting';
    await trip('show');
    if(await pressed('[data-cmd=motion]')==='false')await cmd('motion');
    assert.equal(await pressed('[data-cmd=motion]'),'true');
    await cmd('close');await trip('list');
    const thumbnails=el('.mini img'),regions=wallRegions(await thumbnails.count(),width,height);
    const i=regions.findIndex(([x,y])=>Math.abs(x-width/2)<width*.1&&Math.abs(y-height/2)<height*.1);
    assert.ok(i>=0,'Expected a central print');
    const original=await thumbnails.nth(i).evaluateHandle(img=>img.src);
    await cmd('close');await trip('wall');
    await check('full wall',regions);
    step='select wall print';
    await point(regions[i]);
    assert.ok(await el('.plaqueImage img').evaluate((img,src)=>img.src===src,original));
    await cmd('locate');await el('#hud').waitFor();
    const centre=[width/2,height/2,.18*Math.min(width,height)];
    await check('side frame',[centre]);
    step='enlarge original';
    await point(centre);await click('.plaqueImage');
    assert.ok(await el('.fullPrint').evaluate(async (img,src)=>{
      await img.decode();
      return img.src===src&&img.naturalWidth>0&&getComputedStyle(img).filter==='none';
    },original),'Enlargement must display the original artwork');
    assert.ok(!failed,'Unexpected request, browser or shader error');
    console.log('PASS',label,'wall selection, See in room and original enlargement');
  }catch(error){
    // Playwright locator errors can include private labels and image URLs.
    if(error instanceof assert.AssertionError)throw error;
    throw new Error(label+' failed during '+step+' ('+error.name+')');
  }finally{await page.close()}
}
try{await run(false);await run(true)}
finally{await browser.close()}
