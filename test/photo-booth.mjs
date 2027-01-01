// Use a locally served fast public player. No room, checkout or analytics traffic.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {readFile,mkdir} from 'node:fs/promises';
const url=new URL(process.env.PLAYER_URL);
assert(['127.0.0.1','localhost'].includes(url.hostname));
const engine=process.argv.includes('--webkit')?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME}:undefined);
const wide=process.argv.includes('--desktop'),save=process.env.CAPTURE;
const size=wide?{width:1280,height:820}:{width:390,height:844};
const page=await browser.newPage({viewport:size,isMobile:!wide,hasTouch:!wide,
  locale:engine===webkit?'zh-TW':'en-US',serviceWorkers:'block',acceptDownloads:true});
if(save)await mkdir(save,{recursive:true});
const hit=s=>wide?page.click(s):page.tap(s),shot=async name=>{
  if(save)await page.screenshot({path:save+'/'+name+'.jpg',quality:92});
};
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message.slice(0,180))});
page.setDefaultTimeout(16000);
async function download(b,width,height,name){
  const [file]=await Promise.all([page.waitForEvent('download'),hit(b)]);
  const data=await readFile(await file.path());
  assert.equal(data.toString('ascii',1,4),'PNG');
  assert.equal(data.readUInt32BE(16),width);
  assert.equal(data.readUInt32BE(20),height);
  assert(data.length>95000);
  if(save)await file.saveAs(save+'/'+name+'.png');
}
async function layout(){
  const info=await page.evaluate(()=>{
    const rect=document.querySelector('#world').getBoundingClientRect(),host=document.querySelector('#overlay');
    return [innerWidth,innerHeight,host.scrollWidth-host.clientWidth,host.scrollHeight-host.clientHeight,rect.width,rect.height];
  });
  console.log('Layout',info);
  assert(info[2]<2 && info[3]<2);
  if(info[4])assert(Math.abs(info[4]/info[5]-1.25)<.035);
}
try{
  await page.routeWebSocket('**/*',ws=>ws.close());
  await page.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('body[data-ready=yes]',{state:'attached',timeout:70000});
  const original=await page.locator('#world').evaluate(e=>e.parentElement.tagName);
  await hit('#skyBar [data-sky=camera]');await shot('menu');await hit('[data-sky=findBooth]');
  await page.waitForTimeout(850);await shot('door');
  await page.mouse.click(size.width*.5,size.height*.49);
  await page.waitForSelector('.pbShoot');await page.waitForTimeout(620);
  await shot('solo');await layout();
  await hit('[data-set="1"]');await hit('[data-step="1"]');await hit('[data-group="1"]');
  await page.waitForTimeout(530);await shot('bay');
  await hit('[data-shuffle]');await hit('[data-set="2"]');
  await page.waitForTimeout(460);await shot('theatre');
  await download('.pbSingle',1050,840,'single');
  for(const [width,height] of [[320,568],[568,320],[844,390],[768,1024],[1024,768],[360,640]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(125);await shot('phone'+width);await layout();
  }
  await page.setViewportSize(size);
  await hit('[data-set="0"]');await hit('.pbShoot');await hit('.pbShoot');
  assert(await page.locator('.pbSingle').isEnabled());
  await hit('.pbShoot');await page.waitForTimeout(680);await shot('timer');
  await page.waitForSelector('.pbStrip',{timeout:32000});await shot('review');await layout();
  await download('.pbSave',1134,2902,'strip');
  await hit('.pbAgain');await hit('.pbShoot');await hit('.pbExit');
  assert.equal(await page.locator('#world').evaluate(e=>e.parentElement.tagName),original);
  await hit('#skyBar [data-sky=camera]');await hit('[data-sky=booth]');
  await page.waitForSelector('.pbFrame');await page.keyboard.press('Escape');
  await page.waitForSelector('#hud:not([hidden])');await page.waitForTimeout(390);await shot('exit');
  assert.deepEqual(errors,[]);
  console.log('PASS booth, sets, poses, single, strip, retake, exit',engine.name());
}catch(e){await shot('fault');throw e}finally{await browser.close()}
