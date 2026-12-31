// Use independent browser contexts against a local candidate. Keep room codes
// out of reports and capture only the game view, after both dialogs close.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const url=process.env.PLAYER_URL;
assert(url&&['localhost','127.0.0.1'].includes(new URL(url).hostname),'Set PLAYER_URL to a local HTTP preview.');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined});
let stage='connecting desktop and phone',faults=0;
async function viewer(address,touch){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(24000);
  page.on('pageerror',()=>faults++);
  await page.addInitScript(()=>{
    const tools=window.__THREE_DEVTOOLS__=new EventTarget();
    tools.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const draw=scene.onAfterRender;
      scene.onAfterRender=function(renderer,world,...args){
        draw.call(this,renderer,world,...args);
        if(renderer.getRenderTarget()||document.body.dataset.level!=='roof')return;
        const roots=world.children.filter(o=>o.visible&&o.userData.collection);
        const ids=new Set(roots.map(o=>o.userData.bearNumber));
        if(ids.size!==roots.length)window.duplicate=true;
        window.poolBears=roots.map(o=>{
          const u=o.userData,paw=o.getObjectByName('Swimming paw');
          return {number:Number(u.bearNumber),npc:!!u.poolGuest,local:!!u.localSwimmer,
            swimming:!!u.swimming&&o.position.y<-.46&&!!paw?.visible,phase:paw?.quaternion.x,
            dry:!u.swimming&&o.position.y===0&&!paw?.visible};
        });
      };
    });
  });
  await page.goto(address,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:70000});
  const hit=s=>touch?page.locator(s).first().tap():page.locator(s).first().click();
  const chat=async text=>{
    await hit('#chatToggle');await page.locator('#chatText').fill(text);await hit('#chatSend');
  };
  const check=async (players,wet)=>{
    await page.waitForFunction(({players,wet})=>{
      const all=window.poolBears||[],npc=all.filter(b=>b.npc);
      return npc.length===7&&npc.filter(b=>b.swimming).length===4&&players.every((number,i)=>
        all.some(b=>!b.npc&&b.number===number&&b.local===(i===0)&&b[wet[i]?'swimming':'dry']));
    },{players,wet});
  };
  return {page,hit,chat,check};
}
try{
  const host=await viewer(url,false);
  await host.hit('#skyBar [data-sky=friends]');await host.hit('#hostVisit');
  const guest=await viewer(await host.page.locator('#inviteLink').inputValue(),true);
  await guest.hit('#joinVisit');await guest.page.locator('#inviteLink').waitFor();await guest.hit('#closeFriends');
  await host.page.locator('#visitRoster [data-guest]').nth(1).waitFor();
  const [a,b]=await host.page.locator('#visitRoster em').evaluateAll(nodes=>nodes.map(n=>Number(n.textContent.slice(1))));
  assert(a&&b&&a!==b);
  stage='guest swims and sends a message from the pool';
  await guest.hit('#skyTag [data-sky=roof]');await guest.hit('#interact');
  await guest.check([b],[true]);
  await guest.chat('Meet me in the pool!');
  await host.page.waitForFunction(()=>document.querySelector('#chatThread')?.textContent.includes('Meet me in the pool!'));
  stage='Meet takes host to swimmer with distinct animated visitors';
  await host.hit('#visitRoster [data-meet]');
  const together=(hostWet,guestWet)=>Promise.all([host.check([a,b],[hostWet,guestWet]),guest.check([b,a],[guestWet,hostWet])]);
  await together(true,true);
  const initial=await host.page.evaluate(()=>window.poolBears.find(o=>!o.local&&!o.npc).phase);
  await host.page.waitForFunction(before=>window.poolBears.some(o=>!o.local&&!o.npc&&o.swimming&&Math.abs(o.phase-before)>.01),initial);
  await host.chat('I’m here! What a view.');
  await guest.page.getByText('I’m here! What a view.',{exact:true}).waitFor();
  await host.page.waitForTimeout(1700);
  if(process.env.ROOM_CAPTURE){
    assert(await host.page.locator('#hud #chatPanel').isVisible()&&await host.page.locator('#overlay').isHidden());
    await host.page.screenshot({path:process.env.ROOM_CAPTURE,quality:94,type:'jpeg'});
  }
  console.log('PASS swimming together, moving remote paw, four swimmers, three lounging guests and two-way chat');
  stage='both players climb out and return to land on both screens';
  for(const visitor of [guest,host]){
    await visitor.hit('#chatHide');
    await visitor.page.locator('#interact').filter({hasText:'Climb out'}).waitFor();
    await visitor.hit('#interact');
    await together(visitor===guest,false);
  }
  for(const v of [host,guest])assert(!await v.page.evaluate(()=>window.duplicate));
  assert.equal(faults,0);
  await host.hit('#skyBar [data-sky=friends]');await host.hit('#leaveVisit');
  console.log('PASS both local and remote exits, unique bears and no page errors');
}catch{console.error('FAIL',stage);process.exitCode=1}
finally{await browser.close()}
