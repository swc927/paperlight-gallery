import test from 'node:test';
import assert from 'node:assert/strict';
import {propMenu} from '../src/social-menu.js';

test('Art gestures keep their order across both rooms and all languages, independent of prop partners',t=>{
  const previous=globalThis.document;
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous});
  const bear={i:0,name:'Bear',number:1,traits:{Accessories:'PAINTBRUSH'}};
  const menu=options=>propMenu({close:'',bear,bears:[bear],face:()=>'',targets:[],claimed:()=>false,...options});
  for(const [lang,...labels] of [
    ['en','Bravo','Look closer','Trace a star','Show a detail'],
    ['zh-Hans','真棒','凑近看','画星星','指给你看'],
    ['zh-Hant','真棒','湊近看','畫星星','指給你看']
  ]){
    globalThis.document={documentElement:{lang}};
    for(const wardrobe of [true,false]){
      const html=menu({art:true,wardrobe});
      assert.match(html,/data-use="paint" disabled/);
      const buttons=html.match(/<button [^>]*data-art-gesture=.*?<\/button>/g);
      assert.equal(buttons.length,4);
      buttons.forEach((button,i)=>{
        assert.ok(button.includes('data-art-gesture="'+i+'"'));
        assert.ok(button.includes(labels[i]));
        assert.doesNotMatch(button,/disabled|data-use|data-variant/);
      });
    }
    assert.doesNotMatch(menu({art:false}),/data-art-gesture/);
    assert.doesNotMatch(menu({art:true,wet:true}),/data-art-gesture/);
  }
});
