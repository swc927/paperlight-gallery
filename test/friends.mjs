// Set PLAYER_URL to the local HTTP preview to test a candidate before deploying.
// Only report test stages. Playwright errors can contain private invitation links.
import {chromium} from 'playwright';
import {readersFor} from '../src/arcade-plan.js';

const url=process.env.PLAYER_URL||'https://swc927.github.io/paperlight-gallery/';
const wear='[data-cmd="wear-10"]';
let stage='start browser',failed=false;
function check(ok){if(!ok||failed)throw Error()}
function pass(){check(true);console.log('PASS',stage)}

async function visitor(browser,touch){
  const context=await browser.newContext({
    viewport:touch?{width:390,height:844}:{width:1280,height:800},isMobile:touch,hasTouch:touch
  });
  const page=await context.newPage();
  await page.addInitScript(()=>{
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const draw=scene.onAfterRender;
      scene.onAfterRender=function(renderer,world,...rest){
        draw.call(this,renderer,world,...rest);
        if(renderer.getRenderTarget())return;
        const roots=world.children.filter(o=>o.visible&&o.userData.collection);
        const ids=roots.map(o=>o.userData.bearNumber);
        if(ids.length!==new Set(ids).size)window.duplicateBear=true;
        window.moonReaders=roots.filter(o=>o.userData.spectator&&
          Math.hypot(o.position.x-22,o.position.z+55)<9).map(o=>o.userData.bearNumber).sort();
      };
    });
  });
  page.setDefaultTimeout(30000);
  page.on('pageerror',()=>{failed=true});
  const el=s=>page.locator(s),press=s=>touch?el(s).first().tap():el(s).first().click();
  let total;
  async function open(link){
    const response=await page.goto(link,{waitUntil:'domcontentloaded',timeout:150000});
    check(!response||response.ok());
    await el('body[data-ready]').waitFor({state:'attached',timeout:120000});
    total=await el('#prints').evaluate(node=>JSON.parse(node.textContent).items.length);
  }
  async function friends(){
    if(!await el('#closeFriends').isVisible())await press('#friends');
    await el('#closeFriends').waitFor();
  }
  async function back(){
    if(await el('#closeFriends').isVisible()){
      if(touch)await press('#closeFriends');else await page.keyboard.press('Escape');
    }
    await el('#hud').waitFor();
  }
  async function roster(count,expected){
    const result=await page.waitForFunction(({count,expected,total})=>{
      const rows=[...document.querySelectorAll('#visitRoster [data-guest]')];
      const bears=rows.map(n=>n.dataset.bear).sort();
      if(rows.length!==count||new Set(bears).size!==count||
         !bears.every(n=>/^\d+$/.test(n)&&Number(n)<total))return false;
      return !expected||bears.every((n,i)=>n===expected[i])?bears:false;
    },{count,expected,total});
    return result.jsonValue();
  }
  async function album(){
    await page.keyboard.press('k');
    await el('#overlay.bears').waitFor();
    await el(wear).first().waitFor({state:'attached'});
  }
  return {page,open,el,press,friends,back,roster,album,get total(){return total}};
}

// Use real touch input on the guest. Observe only the rendered label in the
// stationary host's viewport, not the guest's local state or network packets.
async function walk(host,guest){
  const remote=host.el('[data-friend]:visible');
  await remote.waitFor();
  const x=await remote.evaluate(n=>{
    const r=n.getBoundingClientRect();
    return r.left+r.width/2;
  });
  const width=host.page.viewportSize().width;
  check(x>0&&x<width);
  const dir=x<width/2?1:-1;
  const pad=await guest.el('#pad').boundingBox();
  const input=await guest.page.context().newCDPSession(guest.page);
  const finger=(type,dx=0)=>input.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{x:pad.x+pad.width*(.5+dx),y:pad.y+pad.height*.5}]
  });
  try{
    await finger('touchStart');await finger('touchMove',dir*.32);
    await host.page.waitForFunction(({x,dir})=>{
      const tag=document.querySelector('[data-friend]');
      const r=tag?.getBoundingClientRect();
      return r?.width&&r.height&&getComputedStyle(tag).visibility==='visible'&&
        (r.left+r.width/2-x)*dir>18;
    },{x,dir},{timeout:12000});
  }finally{
    await finger('touchEnd');await input.detach();
  }
}

async function checkEntrance(viewer){
  check(await viewer.el('#location').textContent()==='SAKURA COURT');
  check(await viewer.el('#pageLabel').textContent()==='1 / 9');
}

async function main(){
  const browser=await chromium.launch({headless:true,
    ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})});
  try{
    const host=await visitor(browser,false),guest=await visitor(browser,true);
    stage='desktop room creation';
    await host.open(url);
    await checkEntrance(host);
    check(await host.el('[data-trip=theatre]').isVisible());
    await host.friends();await host.press('#hostVisit');
    await host.page.waitForFunction(()=>document.querySelector('#inviteLink')?.value.includes('#room='));
    const invite=new URL(await host.el('#inviteLink').inputValue());
    const base=new URL(host.page.url());
    check(invite.origin===base.origin&&invite.pathname===base.pathname&&/^#room=.+/.test(invite.hash));
    const [owner]=await host.roster(1);
    pass();

    stage='mobile invitation and matching two-bear rosters';
    await guest.open(invite.href);
    await checkEntrance(guest);
    check(await guest.el('#joinVisit').isVisible());
    await guest.press('#joinVisit');
    const pair=await host.roster(2);
    check(pair.includes(owner)&&!pair.includes('10'));
    await guest.friends();await guest.roster(2,pair);
    check((await guest.el('#friendNote').textContent()).includes('joined as'));
    await guest.back();await host.back();
    await guest.el('[data-friend=host]:visible').waitFor();
    pass();

    stage='touch accessory gesture visible to host and keyboard gesture visible to guest';
    await guest.press('#gesture');
    await host.el('.friend-tag.flourish').waitFor({state:'attached'});
    await host.page.keyboard.press('x');
    await guest.el('.friend-tag.flourish').waitFor({state:'attached'});
    await host.el('.friend-tag.flourish').waitFor({state:'detached'});
    pass();

    stage='pointing at a lightbox reaches the other visitor';
    await guest.el('.friend-tag.flourish').waitFor({state:'detached'});
    await host.page.keyboard.press('z');
    await guest.el('.friend-tag.flourish').waitFor({state:'attached'});
    pass();

    stage='guest touch movement visible to host';
    await walk(host,guest);
    pass();

    stage='bear switch and occupied control lock';
    await guest.album();await guest.press(wear);
    await guest.el('#hud').waitFor();
    const changed=[owner,'10'].sort();
    await host.friends();await host.roster(2,changed);await host.back();
    await guest.friends();await guest.roster(2,changed);await guest.back();
    await host.album();
    check(await host.el(wear).evaluateAll(nodes=>nodes.length>0&&nodes.every(n=>n.disabled)));
    await host.page.keyboard.press('Escape');await host.el('#hud').waitFor();
    pass();

    stage='theatre round trip from Sakura Court';
    await host.press('[data-trip=theatre]');
    await host.el('[data-trip=arcade]').waitFor();
    pass();

    stage='meet a friend beyond the old theatre bounds at Moon Garden';
    await host.press('[data-trip=arcade]');
    await host.el('[data-trip=theatre]').waitFor();
    await host.press('[data-trip=back]');
    await host.el('#pageLabel').filter({hasText:'9 / 9'}).waitFor();
    await guest.friends();
    await guest.el('[data-guest=host]').filter({hasText:'Lightboxes · Moon Garden'}).waitFor();
    await guest.press('[data-meet=host]');
    await guest.el('#pageLabel').filter({hasText:'9 / 9'}).waitFor();
    await guest.el('[data-friend=host]:visible').waitFor();
    await host.friends();
    await host.el('#visitRoster [data-guest]').filter({hasText:'Lightboxes · Moon Garden'}).nth(1).waitFor();
    await host.back();
    pass();

    stage='matching Moon Garden viewers and distinct player bears on both screens';
    const ids=await Promise.all([host,guest].map(async viewer=>{
      await viewer.page.waitForFunction(n=>window.moonReaders?.length===n,readersFor(viewer.total));
      check(!await viewer.page.evaluate(()=>window.duplicateBear));
      return viewer.page.evaluate(()=>window.moonReaders.join(','));
    }));
    check(ids[0]===ids[1]);
    pass();

    stage='guest departure and remote actor cleanup';
    await host.friends();await guest.friends();await guest.press('#leaveVisit');
    await host.roster(1,[owner]);await host.back();
    await host.el('[data-friend]').waitFor({state:'detached'});
    pass();

    stage='rejoin by code and meet across halls';
    await guest.friends();await guest.el('#roomCode').fill(invite.hash.slice(6));
    await guest.press('#joinVisit');await guest.roster(2,changed);await guest.back();
    await host.press('#galleries');await host.press('[data-cmd=warp2]');
    await host.el('#hud').waitFor();await guest.friends();
    await guest.el('[data-guest=host]').filter({hasText:'Neon Circuit'}).waitFor();
    await guest.press('[data-meet=host]');await guest.el('#hud').waitFor();
    await guest.el('[data-friend=host]:visible').waitFor();
    await host.friends();
    await host.el('#visitRoster [data-guest]').filter({hasText:'Neon Circuit'}).nth(1).waitFor();
    pass();

    stage='host ends room, both return to solo with released bears';
    await host.press('#leaveVisit');
    await guest.el('#cast [data-i]').nth(5).waitFor({state:'attached'});
    await guest.el('[data-friend]').waitFor({state:'detached'});
    await host.el('#leaveVisit').waitFor({state:'hidden'});
    await host.friends();await host.el('#hostVisit').waitFor();await host.back();
    await host.album();
    check(await host.el(wear).first().isEnabled());
    const name=await host.el('.bearCard[data-bear="10"] b').evaluateHandle(n=>n.textContent);
    await host.press(wear);await host.el('#hud').waitFor();
    check(await host.el('#cast [aria-pressed=true]').evaluate((n,name)=>n.textContent===name,name));
    await name.dispose();
    pass();
  }finally{await browser.close()}
}
main().catch(()=>{console.error('FAIL during',stage);process.exitCode=1});
