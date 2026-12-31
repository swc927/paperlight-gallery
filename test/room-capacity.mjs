// Real PeerJS links in independent lightweight Chromium tabs. Optionally
// set PLAYER_URL to include a touch WebGL guest in the full room.
// No public gallery, invitation links or connection diagnostics in the log.
import {chromium} from 'playwright';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {capacity} from '../src/visit-state.js';
import {expected} from '../pages-edition.mjs';
const preview=process.env.PLAYER_URL;
if(preview)assert(['localhost','127.0.0.1'].includes(new URL(preview).hostname),'Local preview only');
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {activate,selectEdition} from './src/edition.js';
  export {linkRoom} from './src/friend-link.js';
  activate(selectEdition(Array.from({length:93}),'${expected.slice(0,16)}',null));
`},bundle:true,
  format:'iife',globalName:'room',write:false,platform:'browser'});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined});
let stage='opening room',faults=0;
const pass=()=>{assert.equal(faults,0);console.log('PASS',stage)};
async function player(code,bear){
  const p=await browser.newPage();
  p.on('pageerror',()=>faults++);
  p.setDefaultTimeout(50000);
  await p.addScriptTag({content:outputFiles[0].text});
  await p.evaluate(({code,bear})=>{
    const start={x:(bear%4-1.5)*2,z:2-Math.floor(bear/4)*2,yaw:0,speed:0,wing:8};
    window.messages=[];window.spawnPose=start;
    window.link=room.linkRoom({joinCode:code,preferred:bear,start,
      changed(rows,id){window.roster=rows;window.selfId=id},
      receive(packet){messages.push(packet.text)},
      stopped(reason){window.reason=reason},denied(){window.denied=true}});
  },{code,bear});
  await p.waitForFunction(()=>window.roster||window.reason);
  await p.evaluate(()=>{if(window.roster)link.applyPose(spawnPose)});
  return p;
}
async function settled(players){
  await Promise.all(players.map(p=>p.waitForFunction(count=>window.roster?.length===count,players.length)));
  const rosters=await Promise.all(players.map(p=>p.evaluate(()=>roster.map(r=>r.bear))));
  for(const row of rosters){
    assert.deepEqual(row,rosters[0]);assert.equal(new Set(row).size,players.length);
  }
  assert.equal((await Promise.all(players.map(p=>p.evaluate(()=>link.hosting)))).filter(Boolean).length,1);
}
try{
  const host=await player('',0);
  const code=await host.evaluate(()=>link.code);
  const players=[host];
  stage='twelve unique players with eleven independent guest links';
  for(let i=1;i<capacity;i++)players.push(await player(code,i));
  await settled(players);pass();
  stage='thirteenth player refused, existing players stay connected';
  const extra=await player(code,capacity);
  assert.match(await extra.evaluate(()=>window.reason),/12 players/);
  await extra.close();
  await settled(players);pass();
  stage='movement and text broadcast across the full room';
  await players.at(-1).evaluate(()=>{
    link.applyPose({wing:8,x:4,z:-4,yaw:.5,speed:1});
    link.say({text:'泳池见！'});
  });
  await Promise.all(players.map(p=>p.waitForFunction(()=>messages[0]==='泳池见！'&&roster.at(-1).x===4)));
  pass();
  stage='original host leaves and all remaining players reconnect in place';
  await players.shift().evaluate(()=>link.stop());
  await settled(players);
  for(const p of players)assert(await p.evaluate(()=>roster.some(r=>r.bear===11&&r.x===4&&r.z===-4)));
  pass();
  stage='same invite refills the room and chat reaches all twelve';
  players.push(await player(code,0));await settled(players);
  assert.equal(await players.at(-1).evaluate(()=>messages.length),0);
  await players.at(-1).evaluate(()=>link.say({text:'Hello, everyone!'}));
  await Promise.all(players.map(p=>p.waitForFunction(()=>messages.at(-1)==='Hello, everyone!')));
  pass();
  if(preview){
    stage='touch WebGL guest sees 12 distinct players, eleven remote actors and Chinese chat';
    await players.pop().evaluate(()=>link.stop());
    await settled(players);
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
    p.on('pageerror',()=>faults++);
    p.setDefaultTimeout(45000);
    await p.addInitScript(()=>{
      const dev=window.__THREE_DEVTOOLS__=new EventTarget();
      dev.addEventListener('observe',({detail:scene})=>{
        if(!scene.isScene)return;
        const draw=scene.onAfterRender;
        scene.onAfterRender=function(renderer,world,...rest){
          draw.call(this,renderer,world,...rest);
          if(renderer.getRenderTarget())return;
          const roots=world.children.filter(o=>o.visible&&o.userData.collection);
          const ids=roots.map(o=>o.userData.bearNumber);
          if(ids.length!==new Set(ids).size)window.duplicate=true;
          window.visibleBears=ids.length;
        };
      });
    });
    await p.goto(new URL('#room='+code,preview).href,{waitUntil:'domcontentloaded'});
    await p.locator('#joinVisit').tap();
    // Joining a rooftop host travels upstairs and closes the invite panel.
    // Read the persistent cast controls once that journey completes.
    await p.locator('#skyTag [data-sky=lift]').waitFor();
    assert.equal(await p.locator('#cast [data-friend-id]').evaluateAll(ns=>new Set(ns.map(n=>n.getAttribute('aria-label').split('#').pop())).size),12);
    await p.waitForFunction(()=>document.querySelectorAll('[data-friend]').length===11&&window.visibleBears>=12);
    await p.locator('#chatToggle').tap();
    await p.locator('#chatText').fill('十二只小熊！');
    await p.locator('#chatSend').tap();
    await Promise.all(players.map(p=>p.waitForFunction(()=>messages.at(-1)==='十二只小熊！')));
    assert(!await p.evaluate(()=>window.duplicate));
    pass();
  }
}catch{console.error('FAIL',stage);process.exitCode=1}
finally{await browser.close()}
