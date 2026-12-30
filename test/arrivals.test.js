import test from 'node:test';
import assert from 'node:assert/strict';
import {activate,checkedSelection,selectEdition,findPhoto,photoArrivals,photoGallery} from '../src/edition.js';

const ids=['25','12','3'],items=ids.map(number=>({number}));
const old={revision:'demo',checked:100,block:10,visible:['25','3']};
const check=data=>checkedSelection(data,'demo',ids,100);

test('Photo arrivals must be unique canonical numbers outside the whole playable catalogue',()=>{
  assert.deepEqual(check(old),old);
  for(const arrivals of [null,'24',{},[42],['042'],['12'],['25'],['26','26'],['10001'],['-1'],['4#'],['24\n']])
    assert.equal(check({...old,arrivals}),null);
  const valid={...old,arrivals:['42','0','10000']};
  assert.deepEqual(check(valid),valid);
  assert.deepEqual(check({...old,arrivals:[]}).arrivals,[]);
});

test('Album lookup uses newest-first photo pages and preserves the playable roster and room key',()=>{
  const arrivals=Array.from({length:13},(_,i)=>String(200-i));
  const next=check({...old,arrivals});
  const current=selectEdition(items,'demo',next);
  assert.deepEqual(current,selectEdition(items,'demo',check(old)));
  activate(current,next.arrivals);
  assert.deepEqual(photoArrivals,arrivals);
  assert.equal(photoGallery,'https://phantabear.com/prints.php');
  for(const [query,id,page] of [['#200','200',1],['189','189',1],[' #0188 ','188',2]])
    assert.deepEqual(findPhoto(query),{id,href:photoGallery+'?page='+page+'#bear-'+id});
  for(const query of ['25','19','190"','190 /',''])assert.equal(findPhoto(query),null);
  activate(current);
  assert.equal(findPhoto('200'),null);
});
