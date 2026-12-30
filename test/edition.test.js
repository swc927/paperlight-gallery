import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedSelection,selectEdition} from '../src/edition.js';
import {companions} from '../src/companions.js';
const ids=['258','316','331'],items=ids.map(number=>({number}));
const good={revision:'sample',checked:1000,block:15,visible:ids.slice(1)};
const verify=data=>checkedSelection(data,'sample',ids,1000);
test('Only an ordered subset of approved prints may be visible',()=>{
  assert.deepEqual(verify(good),good);
  for(const bad of [{revision:'old'},{block:0},{checked:2000},{visible:['1234']},
    {visible:['316','316']},{visible:[316]},{visible:['331','316']},{visible:null}]){
    assert.equal(verify({...good,...bad}),null);
  }
  assert.equal(verify(null),null);
  assert.deepEqual(verify({...good,visible:[]}).visible,[]);
});
test('Sales preserve companion names and isolate different same-size rooms',()=>{
  const a=selectEdition(items,'sample',verify(good));
  const b=selectEdition(items,'sample',verify({...good,visible:ids.slice(0,2)}));
  assert.notEqual(a.key,b.key);
  assert.deepEqual(a.active,items.slice(1));
  assert.deepEqual(a.slots,[1,2]);
  const retained=companions(a.active.map(r=>r.number),[],a.slots);
  assert.deepEqual(retained.map(r=>r.name),companions(ids).slice(1).map(r=>r.name));
  assert.deepEqual(selectEdition(items,'sample',null).active,items);
});
