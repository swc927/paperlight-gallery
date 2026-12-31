import test from 'node:test';
import assert from 'node:assert/strict';
import {visitorPlay} from '../src/visitor-play.js';

function gallery(mode='lively',tools=['JOKER CARD','HAMBURGER','BOOMBOX']){
  const bears=tools.map((Accessories,i)=>({number:String(100+i),traits:{Accessories}}));
  const root=(x,z,i)=>({position:{x,z},rotation:{y:0},visible:true,
    userData:{collection:true,bearNumber:bears[i]?.number}});
  const a={rig:{root:root(-4,-2,0)}},b={root:root(-1,0,1)},c={root:root(2.8,-1,2)};
  const player=root(0,0),tunes=[],offers=[];
  const invites={mode,show(o){this.current=o;offers.push(o)},hide(){this.current=null},tick(){}};
  const play=visitorPlay({bears,invites,tune:i=>tunes.push(i)});
  const state={dt:.05,area:'gallery',player,guests:[a],cast:[b,c],yaw:0,aspect:1.6,canInvite:true,moving:false};
  function step(){
    play.step(state);
    // Follow only destinations issued by the controller, preserving live positions.
    for(const g of [a,b,c]){
      const goal=g.encounter;
      if(!Number.isFinite(goal?.x))continue;
      const p=(g.rig??g).root.position,dx=goal.x-p.x,dz=goal.z-p.z;
      const t=Math.min(1,1.3*state.dt/Math.hypot(dx,dz));
      p.x+=dx*t;p.z+=dz*t;
    }
  }
  function until(done){
    for(let i=0;i<300;i++){step();if(done())return}
    assert.fail('Timed out waiting for '+done);
  }
  return {a,b,c,player,tunes,offers,invites,play,state,step,until};
}

test('Watch mode pairs a guest and a cast member, takes turns with their own tools and releases both',()=>{
  const {a,b,play,offers,until}=gallery('watch');
  until(()=>play.actions.length);
  const [first]=play.actions;
  assert.equal(first.kind,'cards');assert.equal(first.source,a.rig.root);assert.equal(first.target,b.root);
  assert.equal(a.encounter.look,b.root.position);assert.equal(b.encounter.look,a.rig.root.position);
  until(()=>play.actions[0]?.source===b.root);
  const [reply]=play.actions;
  assert.equal(reply.kind,'burger');assert.equal(reply.target,a.rig.root);
  until(()=>!a.encounter);
  assert.ok(!b.encounter);assert.deepEqual(play.actions,[]);assert.deepEqual(offers,[]);
});

test('Radio is silent for ambient play and during offers, and starts once on acceptance',()=>{
  const {state,step,play,player,c,invites,tunes,offers,until}=gallery('lively',['BOOMBOX','TEAPOT','BOOMBOX']);
  state.moving=true;
  until(()=>play.actions[0]?.kind==='radio');
  for(let i=0;i<90;i++)step();
  assert.deepEqual(offers,[]);assert.deepEqual(tunes,[]);
  state.moving=false;
  until(()=>invites.current);
  const {kind,variant}=invites.current;
  assert.equal(kind,'radio');assert.equal(c.encounter.pose,'wave');
  assert.deepEqual(tunes,[]);assert.equal(player.rotation.y,0);
  assert.ok(play.actions.every(a=>a.target!==player));
  play.accept();play.accept();step();
  assert.deepEqual(tunes,[variant]);
  assert.ok(play.actions.some(a=>a.kind===kind&&a.source===c.root&&a.target===player));
  state.moving=true;step();
  assert.ok(!c.encounter&&!invites.current&&play.actions.every(a=>a.target!==player));
});

test('Declining, walking away or letting an invitation lapse never grants consent',()=>{
  for(const reason of ['decline','walk','timeout']){
    const {state,step,play,invites,c,player,tunes,until}=gallery();
    until(()=>invites.current);
    if(reason==='decline')play.decline();
    else if(reason==='walk'){state.moving=true;step()}
    else until(()=>!invites.current);
    play.accept();step();
    assert.ok(!c.encounter&&!invites.current&&play.actions.every(a=>a.target!==player));
    assert.deepEqual(tunes,[]);
  }
});

test('Recasting either rig cancels the pair without transferring the action to its replacement',()=>{
  for(const role of ['guest','cast']){
    const {a,b,play,step,until}=gallery();
    until(()=>play.actions.length);
    const actor=role==='guest'?a.rig:b;
    actor.root=structuredClone(actor.root);
    step();
    assert.ok(!a.encounter&&!b.encounter);assert.deepEqual(play.actions,[]);
  }
});

test('Quiet mode cleanup and room changes revoke all reservations and outstanding offers',()=>{
  for(const reason of ['quiet','room']){
    const {a,b,c,invites,play,state,step,until,tunes}=gallery();
    until(()=>invites.current&&play.actions.length);
    if(reason==='quiet'){
      // main.js stops stepping the controller and clears it on entering Quiet.
      invites.mode='quiet';play.clear();
    }else{state.area='deck';step()}
    play.accept();
    assert.ok(!invites.current&&[a,b,c].every(g=>!g.encounter));
    assert.deepEqual(play.actions,[]);assert.deepEqual(tunes,[]);
  }
});

test('A seated visitor gets the tea offer while the nearby pair uses other equipment',()=>{
  const {state,invites,play,c,player,step,until}=gallery('lively',['PAINTBRUSH','MICROPHONE','TEAPOT']);
  state.center={x:0,z:-5.6};
  state.seated={x:0,z:-3.5};
  until(()=>invites.current);
  assert.equal(invites.current.kind,'tea');
  assert.equal(invites.current.i,2);
  assert.ok(play.actions.every(a=>a.source!==c.root&&a.target!==c.root));
  play.accept();step();
  assert.ok(play.actions.some(a=>a.kind==='tea'&&a.source===c.root&&a.target===player));
  assert.equal(player.rotation.y,0);
});
