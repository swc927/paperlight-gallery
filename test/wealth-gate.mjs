// Local, offline Pages edition. No wallet connection or guest checkout.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const safari=process.argv.includes('--webkit');
const browser=await (safari?webkit:chromium).launch({
  executablePath:safari?undefined:process.env.CHROME||undefined
});
try{
  const page=await browser.newPage({offline:true,locale:'zh-TW',hasTouch:true,isMobile:true,
    viewport:{width:390,height:844}});
  page.setDefaultTimeout(18000);
  const faults=[];
  page.on('pageerror',e=>faults.push(e.message));
  const tap=s=>page.locator(s+':visible').first().tap();
  const door=async()=>{
    await tap('#skyBar [data-sky=menu]');
    await tap('#overlay [data-sky=vvip]');
  };
  const selected=()=>page.locator('#cast [aria-pressed=true]').getAttribute('aria-label');
  await page.goto(new URL('../dist/pages/index.html#vvip',import.meta.url).href,{timeout:90000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:90000});
  await page.locator('#wealthGate').waitFor();
  assert.equal(await page.locator('#gApply,.gSalon').count(),0);
  assert.match(await selected(),/#258\b/);
  const title=await page.locator('#wealthTitle').textContent();
  assert.match(title,/入場/);
  const ids=await page.locator('#wealthGate [data-wealth]').evaluateAll(items=>items.map(b=>+b.dataset.wealth));
  assert.equal(ids.length,28);
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(!ids.includes(0));
  // Recheck against the approved print traits, independent of display labels.
  const eligible=await page.evaluate(()=>JSON.parse(document.getElementById('prints').textContent).items
    .flatMap(({traits:t},i)=>['GOLD INGOT','CASH','MONEY GUN'].includes(t.Accessories)||
      ['MONEY NECKLACE','GOLD NECKLACE'].includes(t.Necklace)||t.Head==='GOLD CHAIN CAP'?[i]:[]));
  assert.deepEqual(ids.sort((a,b)=>a-b),eligible);
  await tap('#wealthGate .x');
  assert.equal(await page.locator('#gApply,.gSalon').count(),0);
  assert.match(await selected(),/#258\b/);
  await door();
  await tap('#wealthGate [data-wealth="8"]');
  await page.locator('#gExit').waitFor();
  assert.equal(await page.locator('#wealthGate').count(),0);
  const stick=page.locator('#gStick');
  await stick.waitFor();
  await tap('#gNext');
  await stick.waitFor({state:'hidden'});
  await tap('#gPrev');
  assert.equal(await stick.isVisible(),false);
  await tap('#gHome');
  await stick.waitFor();
  await tap('#gNext');
  await stick.waitFor({state:'hidden'});
  await page.mouse.move(188,345);
  await page.mouse.down();
  await page.mouse.move(142,345,{steps:4});
  await page.mouse.up();
  await stick.waitFor();
  console.log('PASS VVIP close-ups clear the joystick, salon and drag restore it');
  await tap('#gExit');
  assert.match(await selected(),/#1199\b/);
  await door();
  await page.locator('#gExit').waitFor();
  assert.equal(await page.locator('#wealthGate').count(),0);
  assert.deepEqual(faults,[]);
  console.log('PASS VVIP shared and menu links, all qualifying portraits, cancellation and re-entry as a money necklace bear');
}finally{await browser.close()}
