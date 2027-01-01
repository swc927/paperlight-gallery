import {test} from 'node:test';
import assert from 'node:assert/strict';
import {languageFor,t,traitLabels} from '../src/language.js';
import {lookup} from '../src/companions.js';
import {matches} from '../src/print-plan.js';

test('Chinese defaults follow the visitor locale. A saved choice overrides the device.',()=>{
  for(const code of ['zh','zh-CN','zh-Hans','zh-SG','zh-Hans-TW','zh-Hans-HK'])assert.equal(languageFor(code),'zh-Hans');
  for(const code of ['zh-TW','zh-HK','zh-MO','zh-Hant','zh-Hant-TW'])assert.equal(languageFor(code),'zh-Hant');
  assert.equal(languageFor('zh-TW','en'),'en');
  assert.equal(languageFor('fr','zh-Hans'),'zh-Hans');
  assert.equal(languageFor('en','bogus'),'en');
});

test('Bear menus, multiplayer notices and VVIP use the chosen script',()=>{
  for(const [source,hans,hant] of [
    ['Golden bears · 1/9','金熊寻宝 · 1/9','金熊尋寶 · 1/9'],
    ['Make an offer on OpenSea','在 OpenSea 出价','在 OpenSea 出價'],
    ['Make an offer on OpenSea, PhantaBear #8734 (opens in a new tab)',
      '在 OpenSea 为 PhantaBear #8734 出价（新标签页）','在 OpenSea 為 PhantaBear #8734 出價（新分頁）'],
    ['Bear actions','小熊动作','小熊動作'],
    ['A friend is already playing as that bear.','这只熊已被好友选用。','這隻熊已被好友選用。'],
    ['This bear already has a place in the salon.','这只熊已有展位。','這隻熊已有展位。']
  ]){
    assert.equal(t(source,'zh-Hans'),hans);
    assert.equal(t(source,'zh-Hant'),hant);
  }
});

test('Room counts, hosts, challenge scores and chat shares retain identifiers',()=>{
  assert.equal(t('Share #0321 in chat','zh-Hant'),'在聊天中分享 #0321');
  assert.equal(t('12 here','zh-Hans'),'12 人在场');
  assert.equal(t('Room chat, 3 unread','zh-Hant'),'房間聊天，3 則未讀');
  assert.equal(t('#102 Seeker · #014 Found','zh-Hans'),'#102 找人中 · #014 已找到');
  assert.equal(t('Tour · 2/9   Next →','zh-Hans'),'导览 · 2/9 下一站 →');
  assert.equal(t('Host, Copper #454','zh-Hant'),'房主，Copper #454');
  assert.equal(t('  Unknown   text  ','zh-Hans'),'  Unknown   text  ');
});

test('Exhibition payment terms retain exact amounts, chain and the no-repeat warning',()=>{
  for(const lang of ['zh-Hant','zh-Hans']){
    assert.match(t('Pay 0.01 ETH in MetaMask',lang),/MetaMask .+ 0\.01 ETH/);
    assert.match(t('+ gas · Ethereum Mainnet',lang),/以太坊主[网網]/);
    assert.match(t('Checking your saved transfer. Checking never sends funds. If you already sent ETH, do not pay again.',lang),/勿重[复複]付款/);
    assert.equal(t('0x'+'a'.repeat(40),lang),'0x'+'a'.repeat(40));
    assert.match(t('One calendar month · No renewal',lang),/月 · 不[续續]期/);
  }
});

test('Album and collection search accept both Chinese scripts and English',()=>{
  const bear={name:'Pip',number:'0023',title:'Pip',traits:{Accessories:'TEAPOT',Bag:'PHANTACi DUFFEL BAG'},style:[]};
  assert.match(traitLabels(bear.traits),/PHANTACi 旅行袋/);
  for(const q of ['茶壶','茶壺','teapot','0023','旅行袋']){
    assert.ok(lookup(bear,q));assert.ok(matches(bear,q));
  }
  assert.equal(t('Travel Bagpack · School Uniform','zh-Hant'),'旅行背包 · 校服');
  assert.equal(t('TEAPOT','en'),'TEAPOT');
});
