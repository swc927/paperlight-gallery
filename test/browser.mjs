// Exercise the bundled game through its visible controls, without an HTTP server.
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const output=join(root,'test-results');
const game=pathToFileURL(join(root,'dist','Paperlight.html')).href+'#lobby';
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
async function inView(page,control,label){
  const {width,height}=page.viewportSize();
  const box=await control.boundingBox();
  assert.ok(box && box.width>0 && box.height>0 && box.x>=-1 && box.y>=-1 &&
    box.x+box.width<=width+1 && box.y+box.height<=height+1,
    label+' should be reachable at '+width+' × '+height);
  return box;
}
async function portrait(page,mobile=false){
  const prefix=mobile?'portrait-mobile':'portrait-desktop';
  const activate=(el,options)=>mobile?el.tap(options):el.click(options);
  const press=id=>activate(cmd(page,id));
  const editor=page.locator('#overlay.portrait');
  const subject=async i=>{
    assert.match(await editor.innerText(),new RegExp(names[i],'i'),'Expected portrait of '+names[i]);
  };
  await inView(page,page.locator('#portrait'),'Open portrait');
  if(mobile){
    await page.locator('#cast button').nth(4).tap();
    await page.locator('#portrait').tap();
  }else{
    await page.keyboard.press('p');
  }
  await editor.waitFor();
  if(!mobile){
    for(const i of [0,1,2,3,4,5,4]){
      await page.keyboard.press(String(i+1));
      await subject(i);
    }
  }
  await subject(4);
  for(const id of ['prev','next','light','outfit','save']){
    await inView(page,cmd(page,id),'Portrait '+id);
  }
  await press('prev');
  await subject(3);
  await press('next');
  await subject(4);
  await press('outfit');
  assert.equal(await cmd(page,'outfit').getAttribute('aria-pressed'),'true');
  await press('light');
  assert.equal(await cmd(page,'light').getAttribute('aria-pressed'),'true');
  const lens=editor.locator('input[type=range]#lens');
  const box=await inView(page,lens,'Portrait lens');
  const initial=await lens.inputValue();
  const min=Number(await lens.getAttribute('min')??0);
  const max=Number(await lens.getAttribute('max')??100);
  const target=Number(initial)<(min+max)/2 ? 0.7 : 0.3;
  await activate(lens,{position:{x:box.width*target,y:box.height/2}});
  assert.notEqual(await lens.inputValue(),initial,'Lens adjustment should change the range value');

  const {width,height}=page.viewportSize();
  const x=Math.round(width*.4),y=Math.round(height*.46);
  const distance=Math.min(130,Math.round(width*.27));
  // Check that the overlay passes orbit gestures through to the scene.
  await activate(page.locator('#world'),{position:{x,y},trial:true});
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const touch=(type,dx)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x:x+dx,y}],
    });
    await touch('touchStart',0);
    try { await touch('touchMove',distance) } finally { await touch('touchEnd',0) }
    await session.detach();
  }else{
    await page.mouse.move(x,y);
    await page.mouse.down();
    try { await page.mouse.move(x+distance,y,{steps:6}) } finally { await page.mouse.up() }
  }
  await subject(4);
  await page.screenshot({path:join(output,prefix+'-controls.png')});
  const [download]=await Promise.all([page.waitForEvent('download'),press('save')]);
  assert.match(download.suggestedFilename(),/Sora.*\.png$/i);
  const path=join(output,prefix+'.png');
  await download.saveAs(path);
  const image=await readFile(path);
  assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.ok(image.length>30000 && image.readUInt32BE(16)>=300 && image.readUInt32BE(20)>=300);
  await page.keyboard.press('Escape');
  await editor.waitFor({state:'hidden'});
  await page.locator('#hud').waitFor();
  await activate(page.locator('#portrait'));
  await page.keyboard.press('5');
  await subject(4);
  assert.equal(await cmd(page,'outfit').getAttribute('aria-pressed'),'true');
  await press('outfit');
  assert.equal(await cmd(page,'outfit').getAttribute('aria-pressed'),'false');
  await press('close');
  await page.locator('#hud').waitFor();
  console.log('PASS '+prefix+' navigation, outfit and lighting controls, lens, orbit gesture, export and exit');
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
  assert.match(await page.locator('.chat .caps').textContent(),/Talking to Rin/);
  assert.ok((await page.locator('.chat p').textContent()).length>35);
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
  await portrait(page);
  await page.close();
}
async function mobile(){
  const page=await load(true);
  const pad=page.locator('#pad');
  await pad.waitFor();
  for(const button of await page.locator('#cast button,#journal,#view,#voice,#help').all()){
    await inView(page,button,await button.getAttribute('title'));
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
  await portrait(page,true);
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
