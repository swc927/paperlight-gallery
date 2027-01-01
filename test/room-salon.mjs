// Two fresh browser contexts on a loopback build, with real Friends signalling.
// Keep invite URLs, peer IDs, chat and wallet data out of logs and captures.
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright';

const url=process.env.PLAYER_URL;
assert(url&&['127.0.0.1','localhost'].includes(new URL(url).hostname),'Use a local preview');
const capture=process.env.CAPTURE;
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
let stage='join',faults=0;
const pass=()=>{assert.equal(faults,0);console.log('PASS',stage)};
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(test,limit=21000){
  const end=Date.now()+limit;
  while(Date.now()<end){if(await test())return;await pause(90)}
  throw Error('Timed out');
}
async function visitor(link,touch){
  assert.equal(new URL(link).origin,new URL(url).origin);
  const page=await browser.newPage({locale:touch?'zh-TW':'en-US',hasTouch:touch,isMobile:touch,
    viewport:touch?{width:390,height:844}:{width:1366,height:820}});
  page.setDefaultTimeout(21000);
  page.on('pageerror',()=>faults++);
  page.on('console',m=>{if(/shader error|GL_INVALID|context lost|feedback loop/i.test(m.text()))faults++});
  await page.addInitScript(()=>{
    const dev=window.__THREE_DEVTOOLS__=new EventTarget();
    dev.addEventListener('observe',({detail:s})=>{
      if(!s.isScene)return;
      const draw=s.onAfterRender;
      s.onAfterRender=function(renderer,world,...args){
        draw.call(this,renderer,world,...args);
        if(renderer.getRenderTarget())return;
        const bears=world.children.filter(o=>o.userData.salonMember||o.userData.spectator);
        if(!bears.some(o=>o.userData.salonMember==='self'))return;
        const body=o=>({number:String(o.userData.bearNumber),x:o.position.x,z:o.position.z,visible:o.visible,
          sip:!!o.getObjectByName('Champagne flute')?.visible,bite:!!o.getObjectByName('Raspberry macaron')?.visible,
          age:o.userData.serveAge});
        const players=bears.filter(o=>o.userData.salonMember);
        const me=players.find(o=>o.userData.salonMember==='self');
        const other=players.find(o=>o!==me);
        const fx=[];
        for(const o of world.children){
          if(!o.visible||!o.count||!o.name.startsWith('Social · '))continue;
          const name=o.name.slice('Social · '.length);
          if(!['heart','star','gem','coin'].includes(name))continue;
          for(let i=0;i<o.count;i++){
            const m=o.instanceMatrix.array,k=i*16;
            fx.push({name,x:m[k+12],z:m[k+14]});
          }
        }
        window.vvip={self:body(me),friend:other&&body(other),count:players.length,fx,
          visitors:bears.filter(o=>o.userData.spectator).map(body)};
      };
    });
  });
  await page.goto(link,{waitUntil:'domcontentloaded',timeout:95000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:75000});
  const hit=s=>touch?page.locator(s+':visible').first().tap():page.locator(s+':visible').first().click();
  const state=()=>page.evaluate(()=>window.vvip);
  async function snap(tag){
    if(!capture)return;
    assert.equal(await page.locator('#inviteLink:visible,#roomCode:visible,#chatPanel:visible').count(),0);
    const file='salon-'+tag+(touch?'-touch':'-desktop')+'.jpg';
    const path=statSync(capture,{throwIfNoEntry:false})?.isDirectory()?join(capture,file):capture+file;
    await page.screenshot({path,quality:91});
  }
  async function enter(bear){
    await hit('#skyBar [data-sky=menu]');
    await hit('#overlay [data-sky=vvip]');
    if(bear!=null){
      await page.locator('#wealthGate').waitFor();
      assert.equal(await page.locator('.gSalon').count(),0);
      if(touch)await page.locator('#wealthGate [data-wealth="23"]').waitFor({state:'hidden'});
      await hit('#wealthGate [data-wealth="'+bear+'"]');
    }
    await page.locator('#gExit').waitFor();
    assert.equal(await page.locator('#wealthGate').count(),0);
  }
  async function send(text){
    await page.locator('#chatText').fill(text);
    if(touch)await hit('#chatSend');else await page.keyboard.press('Enter');
  }
  return {page,hit,snap,state,enter,send};
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function unique(s){
  const ids=[s.self,s.friend,...s.visitors].filter(Boolean).map(p=>p.number);
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(ids.every(id=>/^\d+$/.test(id)));
}
try{
  const a=await visitor(url,false);
  await a.hit('#skyBar [data-sky=friends]');await a.hit('#hostVisit');
  const b=await visitor(await a.page.locator('#inviteLink').inputValue(),true);
  await b.hit('#joinVisit');await b.page.locator('#inviteLink').waitFor();
  await b.hit('#closeFriends');await a.hit('#closeFriends');
  const both=()=>Promise.all([a.state(),b.state()]);
  async function together(){
    for(const c of [a,b]){
      await c.page.locator('.gSalon[data-players="2"]').waitFor();
      assert.equal(await c.page.locator('.gSalon [data-salon-friend]').count(),1);
    }
    await until(async()=>{
      const [l,r]=await both();
      if(!l?.friend||!r?.friend||l.visitors.length<1||r.visitors.length<1)return false;
      if(distance(l.self,r.friend)>.22||distance(r.self,l.friend)>.22)return false;
      assert.equal(l.count,2);assert.equal(r.count,2);
      assert.ok(l.self.visible&&l.friend.visible&&r.self.visible&&r.friend.visible);
      assert.equal(l.self.number,'2559');assert.equal(r.self.number,'1199');
      assert.equal(l.friend.number,r.self.number);assert.equal(r.friend.number,l.self.number);
      unique(l);unique(r);
      return l.visitors.length===r.visitors.length&&l.visitors.every(v=>
        r.visitors.some(q=>q.number===v.number&&distance(v,q)<.7));
    });
  }
  stage='eligible Friends enter together, claimed roles are excluded and rendered visitors are unique';
  await a.enter(23);
  await b.page.waitForFunction(()=>document.querySelector('#cast [data-friend-id=host]')?.getAttribute('aria-label')?.includes('#2559'));
  await b.enter(8);
  await together();pass();
  stage='VVIP champagne and macaron gestures follow both players without moving their feet';
  const pos=await both();
  await a.hit('[data-serve=champagne]');
  await b.hit('[data-serve=macaron]');
  await until(async()=>{
    const [l,r]=await both();
    return l.self.sip&&r.friend?.sip&&r.self.bite&&l.friend?.bite&&
      l.self.age>.6&&r.self.age>.6&&Math.abs(l.self.age-r.friend.age)<.55&&Math.abs(r.self.age-l.friend.age)<.55;
  },4100);
  await Promise.all([a.snap('champagne'),b.snap('macaron')]);
  await until(async()=>{
    const [l,r]=await both();
    return !l.self.sip&&!r.friend.sip&&!r.self.bite&&!l.friend.bite;
  },5400);
  const after=await both();
  for(let i=0;i<2;i++)assert.ok(distance(pos[i].self,after[i].self)<.015);
  pass();
  stage='desktop walk reaches the touch view and the friend tag follows the player';
  const initial=(await b.state()).friend;
  await a.page.keyboard.down('KeyW');
  try{await a.page.waitForFunction(z=>window.vvip.self.z<z-2.5,initial.z,{timeout:5100})}
  finally{await a.page.keyboard.up('KeyW')}
  // Step across the aisle into the phone's narrower portrait field of view.
  await a.page.keyboard.down('KeyD');
  try{await a.page.waitForFunction(x=>window.vvip.self.x>x+.51,initial.x,{timeout:4200})}
  finally{await a.page.keyboard.up('KeyD')}
  await until(async()=>{
    const [l,r]=await both();
    return r.friend&&distance(initial,r.friend)>2.2&&distance(l.self,r.friend)<.15;
  });
  await b.page.locator('.gSalon [data-salon-friend]').waitFor();
  await Promise.all([a.snap('walk'),b.snap('walk')]);pass();
  stage='bag treasure appears beside the same player on both screens';
  await a.hit('#gProps');await a.hit('[data-use=bag]');
  await until(async()=>{
    const [l,r]=await both();
    return l.fx.some(f=>distance(l.self,f)<1.5&&r.fx.some(g=>f.name===g.name&&distance(g,r.friend)<1.5));
  },7300);
  await pause(720);
  await Promise.all([a.snap('props'),b.snap('props')]);pass();
  stage='two-way Chinese and English chat inside VVIP';
  await b.hit('#chatToggle');await a.hit('#chatToggle');
  const question='中间这幅画真漂亮！',reply='I see it too!';
  await b.send(question);
  await a.page.waitForFunction(text=>document.querySelector('#chatThread bdi')?.textContent===text,question);
  await a.send(reply);
  await b.page.waitForFunction(text=>document.querySelector('#chatThread>div:last-child bdi')?.textContent===text,reply);
  for(const c of [a,b]){
    assert.equal(await c.page.locator('#chatThread bdi').count(),2);
    await c.hit('#chatHide');
    await c.page.locator('.gSalon[data-players="2"]').waitFor();
  }
  pass();
  stage='the touch joystick moves the mobile bear in the desktop world';
  const before=(await a.state()).friend;
  const session=await b.page.context().newCDPSession(b.page);
  const pad=await b.page.locator('#gStick').boundingBox();
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',
    touchPoints:[{x:pad.x+pad.width/2,y:pad.y+pad.height*.19}]});
  try{await b.page.waitForFunction(z=>window.vvip.self.z<z-.85,before.z,{timeout:4400})}
  finally{await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await session.detach()}
  await until(async()=>{
    const [l,r]=await both();
    return l.friend&&distance(l.friend,before)>.75&&distance(l.friend,r.self)<.18;
  });pass();
  stage='exit removes the remote bear, return retains the eligible avatar and chat';
  await b.hit('#gExit');
  await b.page.locator('.gSalon').waitFor({state:'detached'});
  await a.page.locator('.gSalon[data-players="1"]').waitFor();
  await until(async()=>!(await a.state()).friend);
  assert.equal(await a.page.locator('[data-salon-friend]').count(),0);
  await b.enter();await together();
  assert.equal(await b.page.locator('#chatThread bdi').count(),2);pass();
  stage='host tab closes and the remaining visitor keeps the salon, chat and claimed bear';
  await a.page.close();
  await b.page.waitForFunction(()=>document.querySelectorAll('#cast [data-friend-id]').length===1&&
    document.querySelector('#cast [data-friend-id=host][aria-pressed=true]'),null,{timeout:72000});
  await b.page.locator('.gSalon[data-players="1"]').waitFor();
  await until(async()=>!(await b.state()).friend);
  const end=await b.state();
  assert.equal(end.self.number,'1199');unique(end);
  assert.equal(await b.page.locator('#chatThread bdi').count(),2);
  await b.hit('#gProps');await b.page.locator('[data-use=bag]').first().waitFor();pass();
}catch(error){
  console.error('FAIL',stage,error.name,error.stack?.match(/room-salon\.mjs:\d+/)?.[0]);
  process.exitCode=1;
}finally{await browser.close()}
