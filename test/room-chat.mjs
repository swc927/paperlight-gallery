// Local HTTP player and real independent browser contexts. Suppress invitation
// links, page content and Playwright diagnostics which can include room codes.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const url=process.env.PLAYER_URL;
assert(url&&['localhost','127.0.0.1'].includes(new URL(url).hostname),'Set PLAYER_URL to a local HTTP preview.');
let stage='open gallery',faults=0;
const pass=()=>{assert.equal(faults,0);console.log('PASS',stage)};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined});
async function visitor(address,touch){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:800},isMobile:touch,hasTouch:touch});
  page.on('pageerror',()=>faults++);
  page.setDefaultTimeout(32000);
  const hit=s=>touch?page.locator(s).first().tap():page.locator(s).first().click();
  const messages=page.locator('#chatThread>div');
  const wait=async n=>page.waitForFunction(n=>document.querySelectorAll('#chatThread>div').length===n,n);
  await page.goto(address,{waitUntil:'domcontentloaded',timeout:120000});
  await page.locator('body[data-ready=yes]').waitFor({state:'attached',timeout:75000});
  const friends=()=>hit('#skyBar [data-sky=friends]');
  const close=()=>hit('#closeFriends');
  const send=async text=>{
    await page.locator('#chatText').fill(text);
    if(touch)await hit('#chatSend');else await page.keyboard.press('Enter');
  };
  return {page,hit,wait,messages,friends,close,send};
}
try{
  const host=await visitor(url,false);
  await host.friends();await host.hit('#hostVisit');
  const invitation=await host.page.locator('#inviteLink').inputValue();
  const phone=await visitor(invitation,true);
  await phone.hit('#joinVisit');
  const forwarded=await phone.page.locator('#inviteLink').inputValue();
  assert.equal(forwarded,invitation);
  await phone.hit('#openRoomChat');await host.close();
  stage='mobile message reaches the host with unread notification';
  await phone.send('See you at the pool!');
  await host.wait(1);await host.page.locator('#chatToggle b:visible').waitFor();
  await host.hit('#chatToggle');
  assert.match(await host.messages.first().innerText(),/#\d+/);
  assert.equal(await host.page.locator('#chatToggle b').isVisible(),false);
  pass();
  stage='typing controls stay in the composer and text stays plain';
  await host.page.keyboard.type('WSAD, press X! ');
  assert.equal(await host.page.locator('#chatText').inputValue(),'WSAD, press X! ');
  const literal='🌊 哎哟，<strong>不错哦</strong>';
  await host.send(literal);
  await phone.wait(2);
  assert.equal(await phone.page.locator('#chatThread bdi').last().textContent(),literal);
  assert.equal(await phone.page.locator('#chatThread bdi *').count(),0);
  assert.equal(await host.page.locator('#hud').isVisible(),true);pass();
  stage='small portrait, landscape and tablet chat controls';
  for(const [width,height] of [[320,568],[667,375],[768,1024],[390,844]]){
    await phone.page.setViewportSize({width,height});
    await phone.page.waitForFunction(()=>['#chatText','#chatSend','#chatHide','#pad'].every(sel=>{
      const box=document.querySelector(sel).getBoundingClientRect();
      const element=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
      return box.top>=0&&box.bottom<=innerHeight&&box.left>=0&&box.right<=innerWidth&&!!element?.closest(sel);
    }));
  }
  pass();
  stage='a friend joins from a guest invite without seeing earlier messages';
  const third=await visitor(forwarded,false);
  await third.hit('#joinVisit');await third.hit('#openRoomChat');await third.wait(0);
  await third.send('I’m here!');
  await Promise.all([host.wait(3),phone.wait(3),third.wait(1)]);
  assert.equal(await third.messages.count(),1);pass();
  stage='sharing a lightbox lets a friend open that print and chat over it';
  await phone.hit('#chatHide');await phone.hit('#skyBar [data-sky=menu]');
  await phone.hit('[data-sky^=feature]');
  await phone.hit('#overlay #chatToggle');await phone.hit('#chatArt');
  await Promise.all([host.wait(4),phone.wait(4),third.wait(2)]);
  const title=await phone.page.locator('.labelText h2').textContent();
  await third.hit('#chatThread button');
  await third.page.locator('.labelText h2').waitFor();
  assert.equal(await third.page.locator('.labelText h2').textContent(),title);
  await third.hit('#overlay #chatToggle');await third.send('I see it too!');
  await Promise.all([host.wait(5),phone.wait(5),third.wait(3)]);
  await phone.page.keyboard.press('Escape');
  assert.equal(await phone.page.locator('#chatPanel').isVisible(),false);
  assert.equal(await phone.page.locator('.labelText h2').isVisible(),true);
  pass();
  stage='host exits while friends inspect art, keeping their history and draft';
  await third.page.locator('#chatText').fill('draft');
  await host.hit('#chatHide');await host.friends();await host.hit('#leaveVisit');
  await host.wait(0);
  assert.equal(await host.page.locator('#roomChat').isVisible(),false);
  for(const v of [phone,third]){
    await v.page.waitForFunction(()=>document.querySelectorAll('#cast [data-friend-id]').length===2);
  }
  assert.equal(await third.page.locator('#chatText').inputValue(),'draft');
  await third.send('The room is still open!');
  await Promise.all([phone.wait(6),third.wait(4)]);
  assert.equal(await phone.page.locator('#chatThread bdi').last().textContent(),'The room is still open!');
  pass();
  stage='the same link admits a returning friend without earlier chat';
  await host.friends();
  await host.page.locator('#roomCode').fill(forwarded);await host.hit('#joinVisit');
  await host.hit('#openRoomChat');await host.wait(0);
  await host.send('Back on the same link.');
  await Promise.all([host.wait(1),phone.wait(7),third.wait(5)]);
  pass();
  stage='closing the new host tab triggers a second seamless handoff';
  const [next,staying]=await phone.page.locator('#cast [data-friend-id=host][aria-pressed=true]').count()?[phone,third]:[third,phone];
  const before=await staying.messages.count();
  await next.page.close();
  await host.page.waitForFunction(()=>document.querySelectorAll('#cast [data-friend-id]').length===2);
  await host.send('Still here.');
  await staying.wait(before+1);
  await host.hit('#chatHide');await host.friends();await host.hit('#leaveVisit');
  await host.wait(0);
  assert.equal(await host.page.locator('#chatText').inputValue(),'');
  pass();
}catch{
  console.error('FAIL',stage);process.exitCode=1;
}finally{await browser.close()}
