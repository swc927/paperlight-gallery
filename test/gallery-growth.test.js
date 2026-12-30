import test from 'node:test';
import assert from 'node:assert/strict';
import {activate,arrivalVolume,editionKey,exhibitCount,findPhoto,volume} from '../src/edition.js';
import {arrivalPlate} from '../src/arrival-plate.js';

// Load the same modules in the same order as a public visit. Exercise a real
// expanded plan, beyond the reach of the original three rows.
const originals=Array.from({length:93},(_,i)=>({number:String(2*i+1)}));
const arrivals=Array.from({length:52},(_,i)=>String(2*i));
activate({active:originals,slots:originals.map((_,i)=>i),key:'test'},arrivals);
const {planSalons,arcadeLength,bays,salons,placements,bayFor,bayEntry,mapOrder,
  arcadeBoom,arcadeConstrain,arcadeSight,arcadePath}=await import('../src/arcade-plan.js');
const {pose,snapshot}=await import('../src/visit-state.js');
const {makeAudience}=await import('../src/gallery-guests.js');
const {makeArcadeRoutes}=await import('../src/arcade-routes.js');

test('Growth adds complete rows of salons with one contiguous lightbox per entry',()=>{
  for(const [size,rooms] of [[93,9],[108,9],[109,12],[120,12],[144,12],[145,15],[180,15],[181,18],[216,18]]){
    const plan=planSalons(size,Math.min(size,180));
    assert.equal(plan.salons.length,rooms);
    assert.equal(plan.placements.length,size);
    assert.equal(new Set(plan.salons.map(s=>s.name)).size,rooms);
    assert.equal(new Set(plan.placements.map(({point})=>point.x+','+point.z)).size,size);
    let next=0;
    for(const room of plan.salons){
      assert.equal(room.first,next);
      assert.ok(room.count>=8&&room.count<=12);
      const slice=plan.placements.slice(next,next+room.count);
      assert.ok(slice.every((frame,i)=>frame.i===next+i&&frame.room===room.i));
      if(room.i<rooms-1)assert.ok(room.walls.some(w=>w.neighbor===room.i+1));
      next+=room.count;
    }
    assert.equal(next,size);
  }
});

test('Map, camera, walks and remote players can cross every new row',()=>{
  assert.equal(arcadeLength,110);
  assert.equal(bays,15);
  assert.deepEqual(mapOrder,[12,13,14,11,10,9,6,7,8,5,4,3,0,1,2]);
  for(const room of salons){
    assert.equal(bayFor(bayEntry(room.i)),room.i);
    for(const w of room.walls){
      if(!w.door)continue;
      assert.ok(salons[w.neighbor].walls.some(back=>back.neighbor===room.i));
      const p={x:w.x+w.nx*2,z:w.z+w.nz*2};
      assert.ok(arcadeSight(p,{x:w.x-w.nx*2,z:w.z-w.nz*2},true));
      for(let j=0;j<40;j++){
        p.x-=w.nx*.1;p.z-=w.nz*.1;arcadeConstrain(p);
      }
      assert.equal(bayFor(p),w.neighbor);
    }
  }
  for(const {point,normal,room} of placements){
    for(const distance of [4.15,7.3]){
      const p={x:point.x+normal.x*distance,z:point.z+normal.z*distance};
      assert.equal(bayFor(p),room);
      assert.deepEqual(arcadeConstrain({...p}),p);
      assert.ok(arcadeSight(p,point));
    }
  }
  const end=bayEntry(14);
  assert.equal(arcadeBoom(end,0,1,3.75),3.75);
  assert.deepEqual(arcadePath(bayEntry(0),end).at(-1),end);
  const remote={...end,wing:7,yaw:0,speed:0};
  assert.deepEqual(pose(remote),remote);
  assert.equal(pose({...remote,z:-500}).z,-110);
  assert.ok(snapshot([{...remote,id:'guest',bear:92}]));
  assert.equal(snapshot([{...remote,id:'guest',bear:93}]),null);
});

test('Number plates never allocate extra actors or duplicate readers',()=>{
  assert.equal(exhibitCount,93);
  assert.equal(placements.length,145);
  assert.equal(editionKey,'test-v1p52');
  const routes=makeArcadeRoutes(placements,exhibitCount);
  const roster=makeAudience(exhibitCount,placements.length);
  const players=[0,1,2,3,4,92];
  const hall=roster(players,[],true),theatre=roster(players,[],false);
  assert.equal(hall.length,75);
  assert.equal(hall.length,routes.count);
  assert.equal(new Set([...hall,...theatre,...players]).size,92);
  assert.ok([...hall,...theatre].every(i=>i>=0&&i<93));
  const actors=Array.from({length:routes.count+1},()=>({
    height:1.7,speed:0,root:{position:bayEntry(0),rotation:{y:0}}
  }));
  routes.place(actors,0);
  const seen=new Set();
  for(let tick=0;tick<650;tick++){
    routes.step(.1,actors,0);
    for(const guest of actors.slice(1)){
      const frame=guest.visit.frame;
      assert.equal(bayFor(guest.root.position),placements[frame].room);
      seen.add(frame);
    }
  }
  assert.equal(seen.size,145);
});

test('Every arrival has an original, inert numbered design and a matching photo link',()=>{
  assert.deepEqual(volume.ids,arrivals);
  assert.equal(findPhoto('#26').href,'https://phantabear.com/prints.php?page=2#bear-26');
  assert.equal(new Set(arrivals.map(arrivalPlate)).size,arrivals.length);
  for(const id of arrivals){
    const svg=decodeURIComponent(arrivalPlate(id).split(',')[1]);
    assert.ok(svg.includes('>#'+id+'</text>'));
    assert.doesNotMatch(svg,/<image|href=|<script|onload=/i);
  }
  for(const bad of ['<script>','10001','0123',92,null,'10\n'])assert.throws(()=>arrivalPlate(bad));
});

test('Over-capacity collections open distinct, bounded volumes without gaps',()=>{
  for(const supplied of [72,93,145,180]){
    const ids=Array.from({length:10000-supplied},(_,i)=>String(i+supplied));
    const {pages}=arrivalVolume(supplied,ids);
    const all=[];
    for(let i=1;i<=pages;i++){
      const page=arrivalVolume(supplied,ids,i);
      assert.equal(page.start,all.length);
      assert.ok(page.ids.length&&page.ids.length+supplied<=216);
      all.push(...page.ids);
    }
    assert.deepEqual(all,ids);
    assert.equal(arrivalVolume(supplied,ids,pages+1).current,1);
  }
});
