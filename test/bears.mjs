// Offline integration test for the companion roster, voices and movement.
// Run after npm run build. CHROME can point to a local Chromium executable.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {halls} from '../src/plan.js';

const game=new URL(process.env.PLAYER_URL||'../dist/Paperlight.html',import.meta.url);
assert.equal(game.protocol,'file:');
game.hash='salon';
const browser=await chromium.launch({
  headless:true,
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
});

// Observe actual Web Audio sources without replacing the output, clock or
// decoded audio. Silent buffers and one-shot UI clicks do not count as lines.
function observeAudio(){
  const start=AudioBufferSourceNode.prototype.start;
  window.audioStarts=[];
  AudioBufferSourceNode.prototype.start=function(...args){
    const result=start.apply(this,args);
    const buffer=this.buffer;
    // Each speaker has one long track. Only sample the part scheduled by
    // start(when, offset, duration), otherwise another line could mask silence.
    const offset=args[1]??0;
    const duration=Math.min(args[2]??Infinity,(buffer?.duration??0)-offset);
    if(duration>.25){
      const samples=buffer.getChannelData(0);
      let peak=0;
      const from=Math.floor(offset*buffer.sampleRate);
      const end=Math.min(samples.length,Math.floor((offset+duration)*buffer.sampleRate));
      for(let j=from;j<end;j+=32)peak=Math.max(peak,Math.abs(samples[j]));
      if(peak>.001)window.audioStarts.push({duration,peak,context:this.context,at:this.context.currentTime,buffer});
    }
    return result;
  };
}

async function tour(touch){
  const label=touch?'touch':'desktop';
  const viewport=touch?{width:390,height:844}:{width:1366,height:820};
  const page=await browser.newPage({offline:true,viewport,isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected external request')});
  await page.addInitScript(observeAudio);
  // Count actors in the displayed scene only, excluding the room probe,
  // thumbnails and mirror. Keep no references to discarded actors.
  await page.addInitScript(()=>{
    const tools=window.__THREE_DEVTOOLS__=new EventTarget();
    tools.addEventListener('observe',({detail:scene})=>{
      if(!scene.isScene)return;
      const draw=scene.onAfterRender;
      scene.onAfterRender=function(renderer,world,...rest){
        draw.call(this,renderer,world,...rest);
        if(renderer.getRenderTarget())return;
        const roots=world.children.filter(o=>o.visible&&o.userData.collection);
        window.collectionView=[roots.length,new Set(roots.map(o=>o.name)).size,
          roots.filter(o=>o.userData.spectator).length];
      };
    });
  });
  const el=s=>page.locator(s);
  const key=k=>page.keyboard.press(k);
  const click=s=>touch?el(s).first().tap():el(s).first().click();
  const cmd=id=>click('[data-cmd="'+id+'"]');
  const team=id=>click('[data-team="'+id+'"]');
  const close=()=>cmd('close');
  const album=async()=>{
    if(touch)await team('choose');else await key('k');
    await el('#overlay.bears').waitFor();
  };
  const check=what=>{
    assert.deepEqual(errors,[]);
    console.log('PASS '+label+' '+what);
  };
  const cards=el('.bearCard'), search=el('.bearFilter input'),filter=el('.bearFilter select');
  const active=el('#cast button[aria-pressed=true]');
  const waitHall=i=>el('#location').filter({hasText:halls[i]}).waitFor({timeout:35000});
  const badge=b=>b.name+' '+b.number;
  // Keep private print numbers out of assertion diffs and Playwright fill logs.
  const findNumber=b=>search.fill(b.number).catch(()=>{throw Error('Could not enter companion number')});
  const playing=async b=>{
    assert.ok(await active.getAttribute('aria-label')==='Play as '+badge(b),'Active companion badge');
    assert.equal(await active.textContent(),b.name);
  };
  const audioCount=()=>page.evaluate(()=>window.audioStarts.length);
  const heard=before=>page.waitForFunction(n=>window.audioStarts.slice(n).some(v=>v.context.state==='running'),before);
  // Match the game's 75 ms frame cap. A slow GPU must still advance beyond
  // the old five-second delay following a player change. Check every frame
  // so a brief prompt or bubble on the way to the picture cannot be missed.
  async function quietFor(ms,lines=0){
    await page.evaluate(()=>{window.quietClock={elapsed:0}});
    await page.waitForFunction(({ms,lines})=>{
      const clock=window.quietClock,now=document.timeline.currentTime;
      if(clock.last!=null)clock.elapsed+=Math.min(now-clock.last,75);
      clock.last=now;
      if(!document.querySelector('#hud:not([hidden]) [data-trip="wall"]'))throw Error('Left salon walk mode');
      if(!document.querySelector('#voice[aria-pressed=true]'))throw Error('Voices must be enabled');
      if(window.audioStarts.length!==lines)throw Error('Unrequested speech in salon');
      if(document.querySelector('.bubble:not([hidden])'))throw Error('Speech bubble in salon');
      const prompt=document.getElementById('interact');
      if(!prompt.hidden&&/Talk to/i.test(prompt.textContent))throw Error('Nearby visitor offered chat');
      return clock.elapsed>=ms;
    },{ms,lines},{timeout:45000});
  }
  async function quietWalk(){
    // Approach the visitor by the left-hand print at z = -4.5.
    if(touch){
      const {x,y,width,height}=await el('#pad').boundingBox();
      const input=await page.context().newCDPSession(page);
      const finger=(type,dx=0,dy=0)=>input.send('Input.dispatchTouchEvent',{
        type,touchPoints:type==='touchEnd'?[]:[{x:x+width*(.5+dx),y:y+height*(.5+dy)}]
      });
      await finger('touchStart');
      try{await finger('touchMove',-.15,-.31);await quietFor(6100)}
      finally{await finger('touchEnd');await input.detach()}
      if(await el('#interact').isVisible())await click('#interact');
    }else{
      await page.keyboard.down('w');await page.keyboard.down('a');
      try{await quietFor(3900);await page.keyboard.up('a');await quietFor(2200)}
      finally{await page.keyboard.up('a');await page.keyboard.up('w')}
      await key('e');
    }
    // A nearby print can still open. The visitor must never start a chat.
    if(await el('#overlay.printView').isVisible())await close();
    await quietFor(250);
    await click('[data-trip="entry"]');
  }
  async function chat(){
    await el('#overlay.chat').waitFor();
    assert.equal(await el('.choice').count(),3);
    assert.equal(await el('#chatVoice').getAttribute('aria-pressed'),'true');
    const text=el('#overlay.chat p'),opening=await text.textContent();
    let before=await audioCount();
    await cmd('pick0');await heard(before);
    const reply=await text.textContent();
    assert.notEqual(reply,opening);
    before=await audioCount();
    await cmd('end0');await heard(before);
    assert.notEqual(await text.textContent(),reply);
    await cmd('again');
    assert.equal(await text.textContent(),opening);
    await close();
  }
  try{
    await page.goto(game.href,{timeout:90000});
    await el('body[data-ready]').waitFor({state:'attached',timeout:90000});
    if(await el('#gesture').isVisible()){
      const counts=()=>page.evaluate(()=>window.collectionView);
      assert.deepEqual(await counts(),[17,17,11]);
      await click('#gesture');
      await click('[data-trip=wall]');
      await page.waitForFunction(()=>window.collectionView[0]===0);
      await click('[data-trip=entry]');
      await page.waitForFunction(()=>window.collectionView[0]===17);
      assert.deepEqual(await counts(),[17,17,11]);
      check('17 distinct bears, accessory action and unobstructed full wall');
    }
    await click('#voice');await quietFor(250);
    await album();
    const roster=await cards.evaluateAll(nodes=>nodes.map(card=>({
      name:card.querySelector('b').textContent,
      number:card.querySelector('strong').textContent,
      outfit:card.querySelector('.accessory').textContent.split(' · ')[1]
    })));
    const embedded=await el('#prints').evaluate(n=>JSON.parse(n.textContent)?.items.length);
    const total=embedded??90;
    assert.equal(roster.length,total);
    assert.equal(new Set(roster.map(b=>b.name)).size,total);
    assert.equal(new Set(roster.map(b=>b.number)).size,total);
    const last=roster.at(-1);
    await el('.bearCard img[src]').first().evaluate(img=>img.decode());
    // Close while thumbnails are in flight. The reopened album must keep
    // rendering unseen entries, even when the old frame job was cancelled.
    await close();await album();await findNumber(last);
    await el('.bearCard img[src]').first().evaluate(img=>img.decode());
    await search.fill('');
    await filter.selectOption('here');
    assert.deepEqual(await cards.locator('b').allTextContents(),roster.slice(0,6).map(b=>b.name));
    await filter.selectOption('all');
    await search.fill(last.outfit.toLowerCase());
    assert.deepEqual(await cards.locator('b').allTextContents(),roster.filter(b=>b.outfit===last.outfit).map(b=>b.name));
    await findNumber(last);
    assert.equal(await cards.count(),1);
    assert.equal(await cards.locator('b').textContent(),last.name);
    await click('.bearCard div [data-cmd^=wear-]');
    await playing(last);
    check(total+' distinct album entries, Here now, outfit, exact number and Play');
    await quietWalk();
    check('quiet salon entry and walk past visitors with voices enabled');
    if(!touch){
      for(const b of roster){await key('n');await playing(b)}
      check('N selects all '+total+' companions in album order and wraps');
    }else{
      await team('next');await playing(roster[0]);
      await page.setViewportSize({width:844,height:390});
    }
    await album();await cmd('newTeam');
    await playing(roster[6]);
    assert.deepEqual(await el('#cast button').allTextContents(),roster.slice(6,12).map(b=>b.name));
    await album();await findNumber(last);
    const before=await audioCount();
    await cmd('meet-'+(total-1));
    await el('#overlay.duet').waitFor();
    const episode=el('#episode'),playlist=el('#chooseScene');
    const first=await episode.textContent();
    assert.ok(first.includes(badge(roster[6]))&&first.includes(badge(last)));
    assert.equal(await playlist.locator('option').count(),25);
    const speaker=await el('#quote b').textContent();
    await page.waitForFunction(({before,speaker})=>{
      const next=document.querySelector('#quote b')?.textContent;
      const lines=window.audioStarts.slice(before).filter(v=>v.context.state==='running');
      return next&&next!==speaker&&new Set(lines.map(v=>v.buffer)).size>=2;
    },{before,speaker});
    assert.deepEqual(new Set([speaker,await el('#quote b').textContent()]),new Set([last.name,roster[6].name]));
    await cmd('replay');
    assert.equal(await el('#quote b').textContent(),speaker);
    await cmd('nextScene');assert.ok(await episode.textContent()!==first,'Advance to another scene');
    await cmd('prevScene');assert.ok(await episode.textContent()===first,'Return to the original scene');
    await playlist.selectOption('24');assert.ok((await episode.textContent()).includes('25 / 25'));
    await playlist.selectOption('0');assert.ok((await episode.textContent()).includes('1 / 25'));
    await close();await playing(roster[6]);
    check('New group, invited partner, alternating audible voice tracks, replay and playlist');
    const afterScene=await audioCount();
    await quietFor(350,afterScene);
    if(touch)await click('#stories');else await key('c');
    await cmd('joinChat');await chat();
    await click('#portrait');
    assert.ok(await el('#modelName').textContent()===badge(roster[6]),'Initial portrait badge');
    assert.ok(await el('[data-cmd=outfit]').isHidden());
    await cmd('next');
    assert.ok(await el('#modelName').textContent()===badge(roster[7]),'Next portrait badge');
    await close();await playing(roster[6]);
    check('joining a conversation, voiced choices and portrait browsing');
    if(touch)await page.setViewportSize(viewport);
    const afterChat=await audioCount();
    await quietFor(350,afterChat);
    await click('#galleries');await cmd('lobby');
    await el('[data-trip="enter"]').waitFor();
    await playing(roster[6]);await heard(afterChat);
    await click('.bubble:visible');await chat();
    check('automatic voices, speech bubble and interactive replies in the lobby');
    await click('#galleries');await cmd('warp0');await waitHall(0);
    await playing(roster[6]);
    if(!touch){
      await click('.bubble:visible');await chat();
      await page.keyboard.down('Shift');await page.keyboard.down('w');
      try{await waitHall(1)}
      finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
      await playing(roster[6]);
      check('speech bubble, voiced replies and crossing the arch with Shift+W');
    }
    await team('artists');
    assert.equal(await el('body').getAttribute('data-cast'),'artists');
    assert.equal(await el('#cast button').count(),6);
    assert.notEqual(await active.textContent(),roster[6].name);
    await album();await cmd('wear-6');await playing(roster[6]);
    await click('#galleries');
    const leavingGallery=await audioCount();
    await cmd('salon');
    await el('[data-trip="wall"]').waitFor();
    await quietFor(500,leavingGallery);
    await playing(roster[6]);
    check('switching to artists and back in the gallery, returning to the salon');
    await click('[data-trip="list"]');
    const n=await el('.mini').count();
    assert.equal(n,embedded??48);
    if(embedded){
      const labels=await el('.mini span').allTextContents();
      assert.ok(labels.every((label,i)=>label===roster[i].number),'Companion order differs from print order');
    }
    await cmd('collect-'+(n-1));
    if(embedded){
      const label=async index=>{
        assert.equal(await el('#modelName').textContent(),badge(roster[index]),'3D preview number');
        if(await el('#printReference').count()){
          const match=await el('#printReference').evaluate(async(img,i)=>{
            await img.decode();
            return img.src===JSON.parse(document.getElementById('prints').textContent).items[i].image;
          },index);
          assert.ok(match,'Preview and original must share the same print');
        }
      };
      await cmd('previewBear');await label(n-1);
      if(await el('.referenceCard').count()){
        await cmd('flourish');
        assert.deepEqual(await page.evaluate(()=>window.collectionView),[1,1,0]);
        const original=el('#printReference'),shown=await original.isVisible();
        await click('.referenceCard summary');
        assert.notEqual(await original.isVisible(),shown);
        await click('.referenceCard summary');
        assert.equal(await original.isVisible(),shown);
      }
      await cmd('next');await label(0);
      await cmd('prev');await label(n-1);await cmd('light');await close();
      await el('#overlay.printView').waitFor();
      await cmd('buddy');await playing(last);
      await click('[data-trip="list"]');await cmd('collect-0');await cmd('previewBear');
      await label(0);await cmd('next');
      await page.getByRole('button',{name:'Play as '+roster[1].name,exact:true}).waitFor();
      await cmd('wearPreview');await playing(roster[1]);
      check('3D preview, wraparound, flip, return to print and play selected companion');
    }
    else{assert.equal(await el('[data-cmd=buddy]').count(),0);await close()}
    check(embedded?'catalogue order and Play companion':'standard catalogue with no companion links');
  }finally{await page.close()}
}
try{
  await tour(false);
  await tour(true);
}finally{await browser.close()}
