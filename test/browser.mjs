// Exercise the bundled game through its visible controls, without an HTTP server.
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const output=join(root,'test-results');
const game=pathToFileURL(join(root,'dist','Paperlight.html')).href;
const names=['Rin','Kai','Yuna','Haru','Sora','Rei'];
await mkdir(output,{recursive:true});
const browser=await chromium.launch({
  headless:true,
  ...(process.env.CHROME ? {executablePath:process.env.CHROME} : {channel:'chrome'}),
});
const errors=[];
async function load(mobile=false){
  const page=await browser.newPage({
    offline:true,acceptDownloads:true,hasTouch:mobile,isMobile:mobile,
    viewport:mobile?{width:390,height:844}:{width:1280,height:720},
  });
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External request '+r.url())});
  await page.goto(game);
  await page.locator('body[data-ready]').waitFor({state:'attached',timeout:60000});
  assert.equal(await page.locator('#voice').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#cast button').count(),6);
  assert.equal(await page.locator('#count').textContent(),'0 / 6');
  assert.deepEqual(errors,[]);
  return page;
}
async function active(page,i){
  assert.equal(await page.locator('#cast [aria-pressed=true]').textContent(),names[i]);
}
const cmd=(page,id)=>page.locator('[data-cmd="'+id+'"]');
async function checkStudy(page){
  const drawing=await page.locator('.print .study').boundingBox();
  const holder=await page.locator('.print').boundingBox();
  assert.ok(drawing&&holder);
  assert.ok(drawing.x>=holder.x-1&&drawing.x+drawing.width<=holder.x+holder.width+1);
  assert.ok(drawing.y>=holder.y-1&&drawing.y+drawing.height<=holder.y+holder.height+1);
}
async function desktop(){
  const page=await load();
  const key=k=>page.keyboard.press(k);
  const click=id=>cmd(page,id).click();
  const bubble=page.locator('.bubble:visible').first();
  await bubble.waitFor();
  await page.screenshot({path:join(output,'gallery.png')});
  await bubble.click();
  await page.locator('#overlay.chat').waitFor();
  assert.equal(await page.locator('.choice').count(),3);
  assert.match(await page.locator('.chat p').textContent(),/Rin/);
  await click('pick1');
  await click('end1');
  await page.getByText('See you around',{exact:true}).click();
  await page.locator('#hud').waitFor();
  console.log('PASS offline start and branching conversation');
  for(const i of [1,2,3,4,5,0]){
    await key(String(i+1));
    await active(page,i);
  }
  for(const i of [5,4,3,2,1,0]){
    await page.getByRole('button',{name:'Play as '+names[i]}).click();
    await active(page,i);
  }
  const view=page.locator('#view span');
  await key('v');
  assert.equal(await view.textContent(),'Third person');
  await page.locator('#view').click();
  assert.equal(await view.textContent(),'First person');
  await key('Home');
  const interact=page.locator('#interact');
  await interact.waitFor({state:'hidden'});
  await page.keyboard.down('w');
  try { await interact.waitFor() } finally { await page.keyboard.up('w') }
  assert.match(await interact.textContent(),/Talk to/);
  await key('e');
  await page.locator('#overlay.chat').waitFor();
  await key('Escape');
  console.log('PASS all six hotkeys, six portrait buttons, both views and movement into interaction range');

  const titles=new Set();
  for(let i=0;i<6;i++){
    await key('b');
    await page.locator('#overlay.book').waitFor();
    assert.equal(await page.locator('.grid button').count(),6);
    assert.equal(await cmd(page,'photo').count(),0);
    const card=cmd(page,'work'+i);
    const title=await card.locator('small').textContent();
    await card.click();
    assert.equal(await page.locator('.arttext h2').textContent(),title);
    titles.add(title);
    await page.locator('.print img').waitFor();
    assert.equal(await page.locator('#count').textContent(),(i+1)+' / 6');
    if(i===1){
      await click('flip');
      await page.locator('.print .study').waitFor();
      await checkStudy(page);
      await page.locator('.print').click();
      await page.locator('.zoom .study').waitFor();
      await key('Escape');
      await page.locator('.print .study').waitFor();
      await checkStudy(page);
      await click('flip');
      await page.locator('.print img').waitFor();
      await page.locator('.arttext [data-cmd=zoom]').click();
      await page.locator('.zoom img').click();
      await click('emerge');
      await active(page,i);
      // The interaction prompt returns after the landing animation.
      await interact.waitFor();
      await key('e');
      await page.locator('#overlay.art').waitFor();
      assert.equal(await page.locator('.quote b').textContent(),names[i]);
    }
    await key('Escape');
  }
  assert.equal(titles.size,6);
  await page.locator('#journal').click();
  assert.deepEqual(await page.locator('.mark').allTextContents(),Array(6).fill('✓'));
  await click('photo');
  await page.locator('#overlay.photo').waitFor();
  const download=page.waitForEvent('download');
  await click('save');
  const path=join(output,'group.png');
  await (await download).saveAs(path);
  const png=await readFile(path);
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.ok(png.length>50000 && png.readUInt32BE(16)>=1280 && png.readUInt32BE(20)>=720);
  await cmd(page,'close').click();
  await page.locator('#hud').waitFor();
  console.log('PASS all six artworks and stamps, pencil and colour zoom, emergence, and PNG download');
  await page.close();
}
async function mobile(){
  const page=await load(true);
  const pad=page.locator('#pad');
  await pad.waitFor();
  for(const button of await page.locator('#cast button,#journal,#view,#voice,#help').all()){
    const box=await button.boundingBox();
    assert.ok(box && box.x>=0 && box.y>=0 && box.x+box.width<=390 && box.y+box.height<=844,
      'Mobile control should be reachable: '+await button.getAttribute('title'));
  }
  await page.screenshot({path:join(output,'mobile.png')});
  const {x,y,width,height}=await pad.boundingBox();
  const input=await page.context().newCDPSession(page);
  // Send touch events to the on-screen stick, with no calls into game logic.
  const touch=(type,dy)=>input.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{x:x+width/2,y:y+height/2+dy}],
  });
  const interact=page.locator('#interact');
  await interact.waitFor({state:'hidden'});
  await touch('touchStart',0);
  try {
    await touch('touchMove',-height*.4);
    await interact.waitFor();
  } finally { await touch('touchEnd',0) }
  await interact.tap();
  await page.locator('#overlay.chat').waitFor();
  await cmd(page,'close').tap();
  await page.locator('#cast button').last().tap();
  await active(page,5);
  await page.locator('#view').tap();
  assert.equal(await page.locator('#view span').textContent(),'Third person');
  await page.locator('#journal').tap();
  await cmd(page,'work3').tap();
  await cmd(page,'flip').tap();
  await page.locator('.study').waitFor();
  await checkStudy(page);
  await page.locator('.print').tap();
  await page.locator('.zoom .study').tap();
  await page.locator('.print .study').waitFor();
      await checkStudy(page);
  await cmd(page,'close').tap();
  await page.locator('#help').tap();
  await cmd(page,'home').tap();
  await pad.waitFor();
  console.log('PASS 390 × 844 touch stick, chat, character, view, sketchbook, study, and return to entrance');
  await page.close();
}
try {
  await desktop();
  await mobile();
  assert.deepEqual(errors,[]);
} catch(error) {
  if(errors.length)console.error(errors);
  throw error;
} finally {
  await browser.close();
}
