import test from 'node:test';
import assert from 'node:assert/strict';
import {wealthTrait} from '../src/wealth.js';
import {salonReaders} from '../src/guest-visitors.js';

test('VVIP reads the actual item and slot, never a colour or a similar name',()=>{
  for(const [slot,items] of Object.entries({
    Accessories:['GOLD INGOT','CASH','MONEY GUN'],
    Necklace:['MONEY NECKLACE','GOLD NECKLACE'],
    Head:['GOLD CHAIN CAP']
  })){
    for(const item of items){
      assert.equal(wealthTrait({traits:{[slot]:item}}),item);
      assert.equal(wealthTrait({traits:{Background:item}}),'');
    }
  }
  assert.equal(wealthTrait({traits:{Bag:'GOLD FONT TOTE',Necklace:'CHAIN NECKLACE',Glasses:'DOUBLE GOLD GLASSES',
    Accessories:'CASH FLOW',Background:'GOLD'}}),'');
  assert.equal(wealthTrait(null),'');
  assert.equal(wealthTrait({}),'');
});

test('Salon uses only free qualifying visitors, even with fewer than four available',()=>{
  const bears=[
    {seed:1+32*67,number:'5',traits:{Accessories:'MICROPHONE'}},
    {number:'6',traits:{Head:'GOLD CHAIN CAP'}},
    {number:'7',traits:{Necklace:'MONEY NECKLACE'}},
    {number:'8',traits:{Accessories:'GOLD INGOT'}}
  ];
  assert.deepEqual(salonReaders(bears,[1,2]),[bears[3]]);
  assert.deepEqual(salonReaders(bears,[1,2,3]),[]);
});
