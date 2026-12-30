import test from 'node:test';
import assert from 'node:assert/strict';
import {pagesCollection,pagesTemplate} from '../pages-edition.mjs';
import {readFileSync} from 'node:fs';

test('Pages refuses fallback art or a different collection of the same size',()=>{
  assert.throws(()=>pagesCollection(null),/93-print/);
  assert.throws(()=>pagesCollection({series:'PhantaBear',items:[]}),/93-print/);
  const items=Array.from({length:93},(_,i)=>({number:String(i),image:'example'}));
  assert.throws(()=>pagesCollection({label:'Sample',series:'PhantaBear',items}),/differ/);
});
test('Pages gives the shared link a title and embedded icon',()=>{
  const page=pagesTemplate(readFileSync(new URL('../src/index.html',import.meta.url),'utf8'));
  assert.match(page,/<title>Jay Chou Fan Gallery · 93 PhantaBears/);
  assert.match(page,/href="data:image\/svg\+xml,/);
  assert.match(page,/OPENING THE PHANTABEAR GALLERY/);
});
