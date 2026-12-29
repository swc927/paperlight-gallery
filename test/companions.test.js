import test from 'node:test';
import assert from 'node:assert/strict';
import {companions,lookup,party,assign} from '../src/companions.js';
import {bearChats,bearTalk} from '../src/bear-story.js';
import {chats,scenes} from '../src/script.js';
import {names} from '../src/world.js';

// Synthetic references are deliberately outside the default 1–90 range.
const ids=Array.from({length:90},(_,i)=>String(70000+i));
const cast=companions(ids);
const roles=[0,1,2,3,4,5];

test('All 90 companions have distinct names, garment combinations and seeds',()=>{
  assert.equal(cast.length,90);
  for(const key of [b=>b.name.toLowerCase(),b=>b.seed,b=>b.style.join('/'),b=>[b.hat,b.outfit,b.prop].join('/')]){
    assert.equal(new Set(cast.map(key)).size,90);
  }
  const defaults=companions();
  assert.equal(defaults.length,90);
  assert.deepEqual(defaults.filter(b=>lookup(b,'#1')),[defaults[0]]);
  for(const [i,bear] of cast.entries()){
    assert.equal(bear.i,i);
    assert.equal(bear.number,ids[i]);
    assert.equal(defaults[i].number,String(i+1));
    assert.deepEqual(bear,{...defaults[i],number:ids[i]});
    assert.ok(bear.name.trim()&&bear.style.length===3&&bear.style.every(s=>s.trim()));
    for(const [index,count] of [[bear.hat,8],[bear.outfit,6],[bear.prop,6]])
      assert.ok(Number.isInteger(index)&&index>=0&&index<count);
    for(const rgb of [bear.fur,bear.coat,bear.accent,bear.iris])
      assert.ok(Number.isInteger(rgb)&&rgb>=0&&rgb<=0xffffff);
    assert.ok(Number.isFinite(bear.pitch)&&bear.pitch>0);
  }
});

test('Number, name and wardrobe searches can be combined in any order',()=>{
  for(const bear of cast){
    const {name,number,style}=bear;
    assert.ok(lookup(bear,'   '));
    assert.ok(lookup(bear,style.slice().reverse().join('  ').toUpperCase()));
    assert.deepEqual(cast.filter(b=>lookup(b,'#'+number)),[bear]);
    assert.deepEqual(cast.filter(b=>lookup(b,'  '+style[2]+'\t'+name.toUpperCase()+'  '+number)),[bear]);
    assert.ok(!lookup(bear,name+' missing-garment'));
  }
});

test('Six visitor slots wrap around without losing any bear at the end of the roster',()=>{
  const seen=new Set();
  assert.deepEqual(party(cast.length),roles);
  for(const {i} of cast){
    const group=party(cast.length,i);
    assert.deepEqual(group,roles.map(k=>(i+k)%cast.length));
    assert.equal(new Set(group).size,6);
    if(i%6===0)for(const id of group)seen.add(id);
  }
  assert.equal(seen.size,90);
  assert.deepEqual(party(6,5),[5,0,1,2,3,4]);
});

test('Taking control reuses a present bear or replaces just the player slot',()=>{
  const initial=Object.freeze(party(cast.length,88));
  for(const current of roles){
    for(const {i} of cast){
      const next=assign(initial,current,i);
      const slot=initial.includes(i)?initial.indexOf(i):current;
      assert.equal(next.player,slot);
      assert.equal(next.slot,slot);
      assert.deepEqual(next.members,initial.map((id,j)=>j===slot?i:id));
      assert.notEqual(next.members,initial);
    }
  }
});

test('Each player can invite any other bear without changing their own speaking role',()=>{
  for(const {i} of cast){
    const current=i%6;
    const group=Object.freeze(party(cast.length,i-current));
    for(const {i:guest} of cast){
      if(guest===i)continue;
      const next=assign(group,current,guest,true);
      const slot=group.includes(guest)?group.indexOf(guest):guest%6===current?
        (current+1+Math.floor(guest/6)%5)%6:guest%6;
      assert.equal(next.player,current);
      assert.equal(next.members[current],i);
      assert.equal(next.slot,slot);
      assert.notEqual(next.slot,next.player);
      assert.deepEqual(next.members,group.map((id,j)=>j===slot?guest:id));
      assert.equal(new Set(next.members).size,6);
    }
  }
});

const strayNames=new RegExp('\\b(?:'+names.join('|')+')\\b|[{}]','i');
function caption(line){
  assert.ok(typeof line==='string'&&line.trim().length>0);
  assert.doesNotMatch(line,strayNames);
}

test('25 voiced duets retain the source captions, speakers and clip order for all 15 pairs',()=>{
  assert.equal(bearChats.length,25);
  const clips=new Set(),pairs=new Set();
  for(const [index,row] of bearChats.entries()){
    assert.equal(row.length,10);
    const [a,b]=row;
    assert.ok(roles.includes(a)&&roles.includes(b)&&a!==b);
    pairs.add([a,b].sort().join('/'));
    if(index===14)assert.equal(pairs.size,15);
    const start=row[6];
    assert.ok(Number.isInteger(start)&&start%4===0&&start>=0&&start<4*chats.length);
    const source=chats[start/4];
    for(let k=0;k<4;k++){
      assert.equal(row[k%2],source[k%2]);
      caption(row[k+2]);
      assert.equal(row[k+2],source[k+2]);
      assert.equal(row[k+6],start+k);
      clips.add(row[k+6]);
    }
  }
  assert.equal(pairs.size,15);
  assert.equal(clips.size,100);
});

test('Six hosts use their own opening, reply and ending clips for all 18 choices',()=>{
  const clips=new Set();
  function check([line,clip],expected,id){
    caption(line);
    assert.equal(line,expected);
    assert.equal(clip,id);
    clips.add(clip);
  }
  for(const i of roles){
    const story=bearTalk(i),original=scenes[i],base=4*chats.length+i*13;
    const opening=original.open.replace(/^(?:\{name\}, )|, \{name\}/,'').replace(/^[a-z]/,c=>c.toUpperCase());
    check(story.open,opening,base);
    assert.equal(story.choices.length,3);
    assert.equal(new Set(story.choices.map(c=>c.label)).size,3);
    for(const [k,choice] of story.choices.entries()){
      caption(choice.label);
      check(choice.reply,original.choices[k].reply,base+1+2*k);
      check(choice.end,original.choices[k].end,base+2+2*k);
    }
  }
  assert.equal(clips.size,42);
});
