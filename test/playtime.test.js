import test from 'node:test';
import assert from 'node:assert/strict';
import {makePlaytime,spots} from '../src/playtime.js';

test('Solo stops must be taken in order, once each',()=>{
  const game=makePlaytime();
  assert(game.start('race'));
  assert(!game.snap(null,spots[1]));
  for(const spot of spots)assert(game.snap(null,spot));
  assert.equal(game.state().score,3);
  assert(!game.snap(null,undefined));
  game.end();
  assert.equal(game.state(),null);
});
function room(){
  const a={id:'host',wing:7,x:0,z:0,bear:0},b={id:'p1',wing:7,x:1,z:0,bear:1};
  const join=(you,other)=>({active:true,mine:()=>you,others:()=>[other],rows:[a,b]});
  return [join(a,b),join(b,a)];
}
test('Seek waits for the countdown and respects height and room',()=>{
  const [host,guest]=room(),game=makePlaytime(),player=makePlaytime();
  assert(!player.start('seek',guest));
  game.start('seek',host);
  const a=host.mine(),b=guest.mine();
  Object.assign(a,game.packet(host));
  game.step(host,a);
  assert.deepEqual(a.round.caught,[]);
  a.round.start-=21000;
  b.y=3.3;game.step(host,a);assert.deepEqual(a.round.caught,[]);
  b.y=0;b.wing=8;game.step(host,a);assert.deepEqual(a.round.caught,[]);
  b.wing=7;game.step(host,a);game.step(host,a);
  assert.deepEqual(player.state(guest).caught,['p1']);
  game.end();Object.assign(a,game.packet(host));
  assert.equal(player.state(guest),null);
});
test('Winner stays fixed when a second player also finishes',()=>{
  const [host,guest]=room(),game=makePlaytime(),player=makePlaytime();
  game.start('race',host);
  const a=host.mine(),b=guest.mine();
  Object.assign(a,game.packet(host));
  for(const spot of spots)assert(player.snap(guest,spot));
  Object.assign(b,player.packet(guest));
  game.step(host,a);
  for(const spot of spots)assert(game.snap(host,spot));
  Object.assign(a,game.packet(host));
  game.step(host,a);player.step(guest,b);
  assert.equal(game.state(host).win,'First finish · #1');
  assert.equal(player.state(guest).win,'You finished first');
});

test('Eleven guests can be found. Reconnecting guests keep their finds and leavers free seats',()=>{
  const game=makePlaytime();
  const host={id:'host',wing:8,x:1,z:0};
  const rows=Array.from({length:11},(_,i)=>({...host,id:'g'+i}));
  const held=new Set();
  const visit={active:true,others:()=>rows,mine:()=>host,get rows(){return [host,...rows]},holding:id=>held.has(id)};
  assert(game.start('seek',visit));
  game.packet(visit).round.start-=21000;
  game.step(visit,host);
  assert.equal(game.state(visit).caught.length,11);
  const last=rows.pop();
  held.add(last.id);game.step(visit,host);
  assert.equal(game.state(visit).caught.length,10);
  rows.push(last);held.clear();
  assert.equal(game.state(visit).caught.length,11);
  rows.pop();game.step(visit,host);
  assert.equal(game.packet(visit).round.caught.length,10);
});

test('A promoted guest inherits the race clock and keeps points while taking over',()=>{
  const [host,guest]=room(),a=makePlaytime(),b=makePlaytime();
  a.start('race',host);
  Object.assign(host.mine(),a.packet(host));
  const clock=host.mine().round.start;
  assert(b.snap(guest,spots[0]));
  const promoted={...guest.mine(),id:'host',round:host.mine().round};
  const visit={active:true,mine:()=>promoted,rows:[promoted],others:()=>[]};
  assert(b.snap(visit,spots[1]));
  assert.equal(b.packet(visit).round.start,clock);
  assert.equal(b.packet(visit).points,2);
  b.end();
  assert.equal(b.state(visit),null);
});
