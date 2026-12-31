import test from 'node:test';
import assert from 'node:assert/strict';
import {activate,checkedSelection,selectEdition} from '../src/edition.js';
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

test('An expanded edition keeps the original slots and includes new players, visitors and lightboxes',async()=>{
  const catalogue=Array.from({length:93},(_,i)=>({number:String(i+1)}));
  const all=selectEdition(catalogue,'expanded',null);
  activate(all);
  const {placements,salons}=await import('../src/arcade-plan.js');
  const {visitState,snapshot}=await import('../src/visit-state.js');
  const {salonReaders}=await import('../src/guest-visitors.js');
  const cast=companions(all.active.map(row=>row.number),[],all.slots);
  assert.deepEqual(cast.slice(0,90),companions());
  assert.equal(new Set(cast.map(b=>b.name)).size,93);
  assert.equal(placements.length,93);
  assert.deepEqual(salons.map(s=>s.count),[10,10,10,10,10,10,11,11,11]);
  assert.ok(placements.slice(-3).every(p=>salons[p.room].name==='Moon Garden'));
  const room=visitState();
  const pos={x:0,z:-2,yaw:0,speed:0,wing:7};
  for(const index of [90,91,92])assert.equal(room.add('guest'+index,index,pos).bear,index);
  assert.equal(room.add('again',92,pos).bear,0);
  assert.equal(room.take('again',93),false);
  assert.equal(room.take('again',90),false);
  assert.deepEqual(snapshot(room.list()),room.list());
  const visitors=cast.map(b=>({...b,traits:{Accessories:'PLAYING CARDS',Necklace:'MONEY NECKLACE'}}));
  assert.deepEqual(salonReaders(visitors,cast.slice(0,90).map(b=>b.i)).map(b=>b.i),[90,91,92]);
  const after=selectEdition(catalogue,'expanded',{visible:catalogue.slice(3).map(r=>r.number)});
  const retained=companions(after.active.map(r=>r.number),[],after.slots);
  assert.deepEqual(retained.slice(-3).map(b=>b.name),cast.slice(-3).map(b=>b.name));
  assert.notEqual(after.key,all.key);
});
