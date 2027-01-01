import test from 'node:test';
import assert from 'node:assert/strict';
import {openSeaItem,offerLink} from '../src/opensea.js';

test('OpenSea links use the public Ethereum collection and the printed token number',()=>{
  const base='https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/';
  for(const id of ['258','5215','5252','9814'])assert.equal(openSeaItem('PhantaBear',id),base+id);
});
test('Other artwork and malformed identifiers never generate marketplace links',()=>{
  for(const series of ['Artist selection','Another series',null])assert.equal(openSeaItem(series,'258'),null);
  for(const id of [null,258,'','0258','258 ','-1','10001','../258','258#room','258?buy=1','258"','https://example.org'])
    assert.equal(openSeaItem('PhantaBear',id),null);
});

test('The offer action only opens a validated work in an isolated tab',()=>{
  const html=offerLink('PhantaBear','8734');
  assert.ok(html.includes('href="'+openSeaItem('PhantaBear','8734')+'"'));
  assert.match(html,/target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"/);
  assert.match(html,/Make an offer on OpenSea, PhantaBear #8734/);
  assert.equal(offerLink('Artist selection','8734'),'');
  assert.equal(offerLink('PhantaBear','8734?buy=1'),'');
  assert.equal(offerLink('PhantaBear','"><script>'),'');
});
