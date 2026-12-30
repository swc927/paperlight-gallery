import test from 'node:test';
import assert from 'node:assert/strict';
import {batch,matches,planWall,printPage,salonBoom,salonConstrain} from '../src/print-plan.js';
import {collectorInput,packPrints} from '../collector-input.mjs';

// Synthetic labels and dummy bytes only. No network or asset decoding involved.
const print=(number='17')=>({
  title:'Moonlit Arch',number,traits:{Light:'Cool White',Texture:'Silk'},
  image:'data:image/png;base64,AA=='
});
const manifest=(items=[print()])=>({label:'Sample',series:'Study',items});
const read=data=>collectorInput(JSON.stringify(data));

test('The wall holds 90 distinct positions and centers every row, including shorter rows',()=>{
  const {slots,step}=planWall(90);
  assert.equal(slots.length,90);
  assert.equal(new Set(slots.map(p=>[p.x,p.y].join(','))).size,90);
  assert.ok(step>0);
  for(const {x,y} of slots){
    assert.ok(Math.abs(x)+step/2<=5.5);
    assert.ok(y-step/2>=.5&&y+step/2<=7.5);
  }
  for(const total of [89,90,93]){
    const wall=planWall(total);
    for(let j=0;j<wall.rows;j++){
      const row=wall.slots.filter(p=>p.row===j);
      assert.ok(row.length>0&&row.length<=wall.cols);
      assert.ok(Math.abs(row.reduce((sum,p)=>sum+p.x,0))<1e-8);
    }
  }
  for(const a of slots)for(const b of slots){
    if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=step-1e-8);
  }
});

test('Movement clamps to the stage, rear wall and sides while a full orbit remains inside',()=>{
  assert.deepEqual(salonConstrain({x:0,z:0}),{x:0,z:0});
  for(const radius of [.32,.5]){
    for(const x of [-15,0,15])for(const z of [-15,0,15]){
      const p={x,z};
      if(radius===.32)salonConstrain(p);
      else salonConstrain(p,radius);
      assert.equal(p.x,Math.sign(x)*(6.52-radius));
      assert.equal(p.z,z===0?0:z<0?-8.4+radius:9.60-radius);
      for(let i=0;i<64;i++){
        const angle=i*Math.PI/32,dx=Math.cos(angle),dz=Math.sin(angle);
        const d=salonBoom(p,dx,dz,4);
        assert.ok(d>=.1&&d<=4);
        assert.ok(Math.abs(p.x+d*dx)<=6.55+1e-8);
        assert.ok(p.z+d*dz>=-8.35-1e-8&&p.z+d*dz<=9.58+1e-8);
      }
    }
  }
  assert.equal(salonBoom({x:0,z:0},0,-1,4),4);
});

test('Forward and backward page indices cover every print, including the final partial page',()=>{
  assert.equal(batch,12);
  for(const total of [1,5,12,13,24,90,93,180]){
    const pages=Array.from({length:Math.ceil(total/batch)},(_,i)=>printPage(total,i));
    for(const page of pages){
      assert.equal(page.length,batch);
      assert.equal(new Set(page).size,Math.min(total,batch));
      assert.ok(page.every(n=>Number.isInteger(n)&&n>=0&&n<total));
    }
    assert.deepEqual([...new Set(pages.flat())],Array.from({length:total},(_,i)=>i));
    for(let i=pages.length-1;i>=0;i--)assert.deepEqual(printPage(total,i),pages[i]);
  }
  assert.deepEqual(printPage(90,7),[78,79,80,81,82,83,84,85,86,87,88,89]);
  assert.deepEqual(printPage(5,0),[0,1,2,3,4,0,1,2,3,4,0,1]);
});

test('Search combines words in the title, number and trait values across case and spacing',()=>{
  const row=print();
  for(const term of ['','   ','moon','17','  sILK   whITe\t17 ARCH  ','cool silk']){
    assert.ok(matches(row,term),term);
  }
  for(const term of ['18','warm','moon silk copper'])assert.equal(matches(row,term),false);
});

test('The optional local manifest preserves allowed fields and strips extra information',()=>{
  assert.equal(collectorInput(''),null);
  const item={...print(),title:'  Moonlit Arch ',extra:'ignored'};
  assert.deepEqual(read({...manifest([item]),extra:'ignored'}),manifest());
  assert.deepEqual(read(manifest([print('9007199254740993')])).items[0].number,'9007199254740993');
  const full=manifest(Array.from({length:180},(_,i)=>print(String(i))));
  assert.deepEqual(read(full),full);
});

test('Malformed or oversized manifests, duplicate IDs and external images are refused',()=>{
  assert.throws(()=>collectorInput('{'),SyntaxError);
  for(const data of [null,{},manifest([]),manifest(Array(181).fill(print())),manifest([print(),print()]),
    {...manifest(),label:' '},{...manifest(),series:'a'.repeat(41)}]){
    assert.throws(()=>read(data));
  }
  for(const patch of [
    {number:'one'},{number:17},{number:'1'.repeat(79)},{title:'A\nB'},
    {traits:{Texture:'  '}},{traits:Object.fromEntries(Array.from({length:21},(_,i)=>[i,'x']))},
    {image:'https://example.invalid/sample.png'},{image:'data:image/svg+xml;base64,AA=='},
    {image:'data:audio/mpeg;base64,AA=='},{image:'data:image/jpeg;base64,??'}
  ])assert.throws(()=>read(manifest([{...print(),...patch}])));
});

test('Inline JSON cannot close the script element and can be recovered from packed HTML',()=>{
  const row=print();
  row.title='</script><b>Example</b>';
  row.traits.Light='A < B & B > A';
  const data=manifest([row]),packed=packPrints(data);
  assert.equal(packed.includes('<'),false);
  assert.deepEqual(JSON.parse(packed),data);
  const html='<html><script type="application/json" id="prints">'+packed+'</script></html>';
  assert.deepEqual(collectorInput(html),data);
  assert.equal(packPrints(null),'null');
});
