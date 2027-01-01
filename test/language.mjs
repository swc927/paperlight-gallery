// Use against the local public edition. No room connections or wallet calls.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=process.env.PLAYER_URL;
assert(url&&['localhost','127.0.0.1'].includes(new URL(url).hostname),'Set PLAYER_URL to a local HTTP preview.');
const browser=process.argv.includes('--webkit')?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME||undefined});
let errors=0;
try{
  for(const [locale,expected,width] of [['zh-CN','zh-Hans',390],['zh-TW','zh-Hant',320]]){
    const p=await browser.newPage({locale,viewport:{width,height:740},hasTouch:true,isMobile:true});
    p.on('pageerror',()=>errors++);
    p.setDefaultTimeout(30000);
    const ready=()=>p.waitForSelector('body[data-ready=yes]',{state:'attached',timeout:80000});
    const at=s=>p.locator(s).first();
    const tap=s=>at(s).tap();
    const open=panel=>tap('#skyBar [data-sky='+panel+']');
    async function checkMenu(lang){
      const tw=lang==='zh-Hant';
      assert.match(await at('.skyPanel [data-sky=treasure]').textContent(),tw?/金熊尋寶/:/金熊寻宝/);
      assert.equal(await at('.skyPanel [data-sky=action]').textContent(),tw?'小熊動作':'小熊动作');
      const selected=await p.locator('#climate [aria-pressed=true]').evaluateAll(buttons=>buttons.map(b=>{
        const css=getComputedStyle(b);
        return [css.transitionProperty,css.color,css.backgroundColor];
      }));
      assert.equal(selected.length,2);
      for(const [transition,ink,fill] of selected){
        assert.doesNotMatch(transition,/all|background/,'Colour and fill must switch together on first paint');
        assert.equal(ink,'rgb(66, 34, 57)');
        assert.equal(fill,'rgb(255, 218, 160)');
      }
    }
    const check=async s=>{
      const overflow=await at(s).evaluate(e=>e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1);
      assert(!overflow,s+' overflow');
    };
    const output=process.env.LANGUAGE_CAPTURE;
    const capture=async key=>{
      if(output)await p.screenshot({path:output+locale+'-'+key+'.jpg'});
    };
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await ready();
    assert.equal(await p.locator('html').getAttribute('lang'),expected);
    const titles=await p.locator('#skyBar button span').allTextContents();
    assert.equal(titles.length,6);
    assert(titles.every(t=>/[\u3400-\u9fff]/.test(t)));
    await check('#skyBar');
    await capture('toolbar');
    await open('menu');
    await checkMenu(expected);
    await check('#languageMenu');
    await check('.skyPanel');
    assert.equal(await at('#languageMenu [aria-pressed=true]').getAttribute('lang'),expected);
    await capture('menu');
    await tap('#languageMenu [lang=en]');
    assert.equal(await at('.skyPanel h2').textContent(),'Your visit');
    assert.equal(await at('#skyBar span').textContent(),'Menu');
    const other=expected==='zh-Hans'?'zh-Hant':'zh-Hans';
    await tap('#languageMenu [lang='+other+']');
    await checkMenu(other);
    assert.equal(await at('.skyPanel h2').textContent(),other==='zh-Hans'?'畅游画廊':'暢遊畫廊');
    await tap('#overlay .x');
    await open('friends');
    await check('.friendsPanel');
    assert.match(await at('#roomCode').getAttribute('placeholder'),/房[间間]/);
    await at('#roomCode').fill('Menu');
    assert.equal(await at('#roomCode').inputValue(),'Menu');
    await capture('friends');
    await tap('#closeFriends');
    await open('bears');
    await at('.bearFilter input').fill('滑板');
    await p.waitForSelector('.bearCard');
    assert.match(await at('.bearCard').textContent(),/选用|選用|继续|繼續/);
    await capture('bears');
    await tap('#overlay .x');
    await open('map');
    assert.match(await at('.roomPlan').textContent(),/花庭院/);
    await capture('map');
    await tap('#overlay .x');
    await open('menu');
    await tap('.skyPanel [data-sky=catalogue]');
    await at('.findPrint input').fill('茶壺');
    await tap('.mini');
    await check('.collector');
    assert.match(await at('.collector').textContent(),/茶[壶壺]/);
    await capture('print');
    await tap('#overlay .x');
    await p.reload({waitUntil:'domcontentloaded'});
    await ready();
    assert.equal(await p.locator('html').getAttribute('lang'),other);
    assert.equal(errors,0);
    await p.close();
    console.log('PASS',locale,width,'touch menu, rooms, album, map, artwork and persistence');
  }
}finally{await browser.close()}
