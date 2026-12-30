import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Group} from 'three';
import {compose} from '../src/portrait.js';
import {companions,lookup,party,assign} from '../src/companions.js';

// Synthetic references only. Several companions may share the same apparel.
const numbers=Array.from({length:90},(_,i)=>String(9000000+i));
const hats=['CAP','BEANIE','BUCKET','FESTIVAL','TOP HAT','WESTERN'];
const coats=['MA-1','ZIP THROUGH','M65','DENIM','JERSEY','UNIFORM'];
const bags=['DUFFEL BAG','SHOULDER BAG','GIG BAG','BACKPACK','TOTE BAG','BAG'];

test('Six clothing families map independently to model parts and searchable labels',()=>{
  // Offset each column so the fallback outfit and swapped columns cannot pass.
  const wardrobe=hats.map((_,i)=>({
    Head:hats[(i+1)%6],Clothes:coats[(i+2)%6],Bag:bags[(i+3)%6]
  }));
  const roster=companions(numbers.slice(0,6),wardrobe);
  assert.deepEqual(roster.map(b=>[b.hat,b.outfit,b.prop]),
    [[1,2,3],[2,3,4],[3,4,5],[4,5,0],[5,0,1],[0,1,2]]);
  assert.deepEqual(roster.map(b=>b.style),[
    ['Ribbed beanie','Field jacket','Backpack'],['Bucket hat','Denim','Tote'],
    ['Trail hat','Sweater','Sling'],['Top hat','Suit','Duffel'],
    ['Western hat','Varsity jacket','Satchel'],['Panel cap','Hoodie','Music case']
  ]);
  assert.deepEqual(roster.filter(b=>lookup(b,'music case hoodie cap')),[roster[5]]);
});

test('Synthetic colour descriptions select fur, headwear and eye lighting independently',()=>{
  const wardrobe=[
    {Skin:'DEEP PURPLE',Head:'WHITE BEANIE',Glasses:'NAVY'},
    {Skin:'DARK GREEN',Head:'BROWN CAP',Glasses:'GOLD'},
    {Skin:'LIGHT BLUE',Head:'BUCKET BK',Glasses:'MAGENTA'},
    {Skin:'BONE',Head:'BOONIE KH',Glasses:'COPPER'},
    {Skin:'PINK',Head:'BLACK TOP HAT',Glasses:'WHITE'},
    {Skin:'YELLOW',Head:'WESTERN',Glasses:'GREEN'}
  ];
  const roster=companions(numbers.slice(0,6),wardrobe);
  assert.deepEqual(roster.map(b=>[b.fur,b.cap,b.iris]),[
    [0x583a97,0xf6f2df,0x63caff],[0x12705a,0x915234,0xffcf42],
    [0x87d8fe,0x202035,0xff608e],[0xe8deca,0xc8af81,0xff9044],
    [0xff83ac,0x202035,0xd4f8ff],[0xffc733,roster[5].coat,0x72ffba]
  ]);
});

test('Missing and unknown fields fall back by slot without carrying source data into the rig',()=>{
  const defaults=companions(numbers);
  const unknown={Skin:'__proto__',Head:'UNKNOWN',Clothes:'UNKNOWN',Bag:'UNKNOWN',Glasses:'UNKNOWN'};
  assert.deepEqual(companions(numbers,[null,{},unknown,undefined]),defaults);
  const clean={Skin:'ORANGE',Clothes:'HOODIE'};
  const extra=Object.freeze({...clean,texture:'ignored',image:'ignored',geometry:{},title:'ignored',
    number:'ignored',name:'ignored',seed:-1,style:['ignored'],pitch:0});
  const [mapped]=companions([numbers[0]],Object.freeze([extra]));
  assert.deepEqual(mapped,companions([numbers[0]],[clean])[0]);
  assert.deepEqual(mapped,{...defaults[0],fur:0xf67b25,outfit:1,
    style:[defaults[0].style[0],'Hoodie',defaults[0].style[2]]});
  assert.deepEqual(Object.keys(mapped).sort(),
    ['accent','cap','coat','fur','hat','i','iris','name','number','outfit','pitch','prop','seed','style']);
});

test('All 90 companions remain distinct and selectable even in identical outfits',()=>{
  const shared=Object.freeze({Skin:'FOREST',Head:'CAP',Clothes:'SWEATER',Bag:'TOTE',Glasses:'BLUE'});
  const roster=companions(numbers,numbers.map(()=>shared));
  assert.equal(roster.length,90);
  assert.equal(new Set(roster.map(b=>b.style.join('/'))).size,1);
  for(const field of ['name','number','i','seed'])assert.equal(new Set(roster.map(b=>b[field])).size,90);
  let group=party(roster.length);
  for(const [i,b] of roster.entries()){
    assert.equal(b.i,i);
    assert.equal(b.number,numbers[i]);
    assert.deepEqual(roster.filter(row=>lookup(row,'#'+numbers[i])),[b]);
    const selection=assign(group,0,b.i);
    group=selection.members;
    assert.equal(new Set(group).size,6);
    assert.equal(roster[group[selection.player]],b);
  }
});

test('Turn around reveals the rear of the bear while the camera stays in place',()=>{
  const camera=new PerspectiveCamera(),actor={root:new Group()};
  const pose={theta:0,tilt:.05,bears:['Test'],zoom:12,lit:true};
  const fov=compose(camera,actor,pose),eye=camera.position.clone(),angle=actor.root.rotation.y;
  pose.lit=false;
  assert.equal(compose(camera,actor,pose),fov);
  assert.ok(eye.equals(camera.position));
  assert.ok(Math.abs(actor.root.rotation.y-angle-Math.PI)<1e-6);
});
