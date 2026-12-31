// Cross-device rehearsal. Keep invitations in memory and never log room codes.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.env.PLAYER_URL;
assert(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname),'Use a local preview');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
let faults=0;
async function open(link,touch){
  const page=await browser.newPage({locale:touch?'zh-TW':'en-US',viewport:touch?{width:390,height:844}:{width:1366,height:820},
    hasTouch:touch,isMobile:touch,reducedMotion:'no-preference'});
  page.setDefaultTimeout(27000);
  page.on('pageerror',e=>{faults++;console.error(e.name,e.message.split('#room=')[0].slice(0,86))});
  await page.addInitScript(()=>{
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:s})=>{
      if(!s.isScene)return;
      const original=s.onAfterRender;
      s.onAfterRender=function(r,w,c,...args){
        original.call(this,r,w,c,...args);
        if(r.getRenderTarget())return;
        window.shot={w,c};
      };
    });
    window.describeVisit=()=>{
      const {w,c}=window.shot||{},d=document.body.dataset;
      const actors=w?.children.filter(o=>o.visible&&o.userData.collection)||[];
      const players=actors.map(a=>{
        const p=a.position.clone();p.y+=1.37;p.project(c);
        return [a.userData.bearNumber,Math.round((1+p.x)*innerWidth/2),Math.round((1-p.y)*innerHeight/2),a.position.x,a.position.z];
      });
      const effects=w?.children.filter(o=>o.visible&&o.count&&o.name.startsWith('Social')).map(o=>o.name.slice(9));
      return {players,effects,pair:d.visitorPair,source:d.visitorSource,guest:d.visitorPlayer,
        kind:d.visitorPlay,show:d.visitorShow,invite:!!document.querySelector('#visitorInvite:not([hidden])')};
    };
  });
  await page.goto(link,{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:82000});
  const hit=s=>touch?page.locator(s+':visible').first().tap():page.locator(s+':visible').first().click();
  const capture=async tag=>{if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+tag+'.jpg',quality:91})};
  return {page,hit,capture,state:()=>page.evaluate(()=>window.describeVisit())};
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(test,tag,timeout=29500){
  const end=Date.now()+timeout;
  while(Date.now()<end){if(await test())return;await pause(105)}
  throw Error('Timed out during '+tag);
}
try{
  const a=await open(url,false);
  await a.hit('#skyBar [data-sky=friends]');await a.hit('#hostVisit');
  const b=await open(await a.page.locator('#inviteLink').inputValue(),true);
  await b.hit('#joinVisit');await b.page.locator('#inviteLink').waitFor();
  await b.hit('#closeFriends');await a.hit('#closeFriends');
  const both=()=>Promise.all([a.state(),b.state()]);
  await until(async()=>{
    const [left,right]=await both();
    if(!left.source||left.source!==right.source||left.pair!==right.pair)return false;
    const first=left.players.find(p=>p[0]===left.source),second=right.players.find(p=>p[0]===left.source);
    return first&&second&&Math.hypot(first[3]-second[3],first[4]-second[4])<.55;
  },'same visitor performing in the same position');
  console.log('PASS host and touch guest share performer, action and position');
  await Promise.all([a.capture('host'),b.capture('guest')]);
  let recipient;
  await until(async()=>{
    const [x,y]=await both();
    if(x.invite||y.invite){assert.notEqual(x.invite,y.invite);recipient=x.invite?a:b;return true}
  },'one targeted invitation');
  const kind=await recipient.page.locator('#visitorInvite').getAttribute('data-kind');
  await recipient.hit('#acceptVisitor');
  await until(async()=>{
    const [x,y]=await both();
    return x.kind===kind&&x.kind===y.kind&&x.guest&&x.guest===y.guest;
  },'accepted interaction visible to both friends');
  await pause(1080);await Promise.all([a.capture('play-host'),b.capture('play-guest')]);
  console.log('PASS one recipient accepts, both see the same act');
  let tapped;
  for(const [id,x,y] of (await a.state()).players){
    if(x<35||x>1310||y<210||y>660)continue;
    await a.page.mouse.click(x,y);await pause(500);
    const [left,right]=await both();
    if(left.show&&left.show===right.show){tapped=left.show;break}
  }
  assert.ok(tapped,'expected a shared tap reaction');
  await b.hit('#skyBar [data-sky=menu]');
  await b.hit('[data-climate=rain]');
  await a.page.waitForFunction(()=>document.body.dataset.weather==='rain');
  await b.hit('[data-climate=day]');
  await a.page.waitForFunction(()=>document.body.dataset.daytime==='day'&&document.body.dataset.weather==='rain');
  await b.hit('#overlay .x');
  console.log('PASS tap reaction and guest-selected rain and daylight reach host');
  for(const p of [a,b]){await p.hit('#skyBar [data-sky=map]');await p.hit('#overlay [data-sky=roof]')}
  await until(async()=>{
    const [x,y]=await both();
    return !!x.source&&x.source===y.source&&x.pair===y.pair;
  },'shared rooftop performers');
  await Promise.all([a.capture('roof-host'),b.capture('roof-guest')]);
  console.log('PASS dry deck actors share the same performance');
  await a.hit('#skyBar [data-sky=friends]');await a.hit('#leaveVisit');
  await b.page.waitForFunction(()=>document.querySelectorAll('#cast [data-friend-id]').length===1,null,{timeout:68000});
  await b.page.waitForFunction(()=>document.body.dataset.weather==='rain'&&document.body.dataset.daytime==='day'&&document.body.dataset.visitorPair);
  assert.equal(faults,0);console.log('PASS room host succession retains chosen sky and resumes visitor play');
}finally{await browser.close()}
