import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {worksMeta} from '../src/catalog.js';
import {
  halls,stops,stride,length,halfWidth,throat,islands,
  bayAt,workSpot,hallConstrain,hallBoom
} from '../src/plan.js';

// Clearances in metres, including the frames and projecting portal bases.
const wall=11.685, pier=.44, player=.32, camera=.15, eps=1e-8;

test('Six map stops face along the continuous central aisle',()=>{
  assert.equal(halls.length,6);
  assert.equal(new Set(halls).size,halls.length);
  assert.equal(stops.length,halls.length);
  assert.equal(length,halls.length*stride);
  assert.equal(bayAt({z:10}),0);
  assert.equal(bayAt({z:-length-10}),5);
  for(const [i,stop] of stops.entries()){
    assert.equal(bayAt(stop),i);
    assert.deepEqual(hallConstrain({...stop}),stop);
    assert.equal(stop.yaw,0);
    assert.equal(stop.x,0);
    assert.equal(bayAt({z:-i*stride}),i);
    if(i)assert.equal(bayAt({z:-i*stride+eps}),i-1);
  }
  for(let z=-1;z>=1-length;z-=.25){
    for(const x of [0,throat-player,-throat+player]){
      assert.deepEqual(hallConstrain({x,z}),{x,z});
    }
  }
});

test('Each bay has four framed works on each side with walkable viewing positions',()=>{
  assert.equal(worksMeta.length,48);
  const titles=new Set();
  for(const [i,{title,caption}] of worksMeta.entries()){
    assert.ok(title.trim()&&caption.trim(),'Missing label at index '+i);
    assert.ok(!titles.has(title),title);
    titles.add(title);
    const p=workSpot(i);
    assert.equal(p.bay,Math.floor(i/8));
    assert.equal(p.bay,bayAt(p));
    assert.equal(p.slot,i%4);
    assert.equal(p.side,i%8<4?-1:1);
    assert.ok(p.side*p.x>wall&&p.side*p.x<halfWidth);
    const offset=-p.z-p.bay*stride;
    const radius=3.28/2;
    assert.ok(offset>=pier+radius&&offset<=stride-pier-radius&&p.y>radius);
    if(p.slot)assert.ok(workSpot(i-1).z-p.z>2*radius);
    if(p.side===1)assert.equal(p.z,workSpot(i-4).z);
    const view={x:p.x-2.5*p.side,z:p.z};
    assert.deepEqual(hallConstrain({...view}),view);
  }
});

// Independently check the *whole* segment. A camera endpoint can be clear
// even when the boom has passed through a sculpture or the side of an arch.
function clear(p,dx,dz,r){
  const x=p.x+dx,z=p.z+dz;
  if(!(Math.abs(x)<=wall-r+eps&&z<=-pier-r+eps&&z>=-length+pier+r-eps))return false;
  for(let i=1;i<halls.length;i++){
    const center=-i*stride, half=pier+r-eps;
    if(Math.min(z,p.z)>center+half||Math.max(z,p.z)<center-half)continue;
    // On the portion of the segment inside this portal, the extrema of
    // lateral position are at the two ends, including for a horizontal ray.
    const t0=dz?(center-p.z-Math.sign(dz)*half)/dz:0;
    const t1=dz?(center-p.z+Math.sign(dz)*half)/dz:1;
    if(Math.abs(p.x+dx*Math.max(0,t0))>throat-r+eps||
       Math.abs(p.x+dx*Math.min(1,t1))>throat-r+eps)return false;
  }
  const d2=dx*dx+dz*dz;
  for(const q of islands){
    const u=q.x-p.x,v=q.z-p.z;
    const t=d2?Math.max(0,Math.min(1,(u*dx+v*dz)/d2)):0;
    if((u-t*dx)**2+(v-t*dz)**2<(q.r+r-eps)**2)return false;
  }
  return true;
}

test('Walkers clear every plinth, even when starting exactly at its centre',()=>{
  assert.equal(islands.length,halls.length*4);
  for(let bay=0;bay<halls.length;bay++){
    const positions=islands.filter(q=>q.bay===bay).map(q=>[q.side,q.far].join());
    assert.deepEqual(positions.sort(),['-1,false','-1,true','1,false','1,true']);
  }
  for(const q of islands)for(const r of [.21,player,.38]){
    const p={x:q.x,y:1.2,z:q.z};
    assert.equal(hallConstrain(p,r),p);
    assert.equal(p.y,1.2);
    assert.ok(clear(p,0,0,r));
    assert.ok(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-q.r-r)<eps);
  }
});

test('100,800 camera rays stop at the first obstruction or the requested distance',()=>{
  const offsets=[0,.44,.76,1,1.9,2.4,3,4,5,6,8,10,11,12,13,13.6,14.1,15,15.24,15.56,16];
  const orbit=Array.from({length:32},(_,k)=>[Math.sin(k*Math.PI/16),Math.cos(k*Math.PI/16)]);
  for(let bay=0;bay<halls.length;bay++)for(const offset of offsets)for(let x=-12;x<=12;x++){
    const p=hallConstrain({x,z:-stride*bay-offset});
    assert.ok(clear(p,0,0,player));
    for(const [u,v] of orbit){
      const target=5.5,d=hallBoom(p,u,v,target);
      if(!(d>=.1&&d<=target&&clear(p,u*d,v*d,camera))){
        assert.fail('Blocked camera path '+JSON.stringify({p,u,v,d}));
      }
      if(d<target-eps&&clear(p,u*(d+.0001),v*(d+.0001),camera)){
        assert.fail('Camera stopped early '+JSON.stringify({p,u,v,d}));
      }
    }
  }
});

test('The catalogue has one distinct square WebP for each index from 00 to 47',()=>{
  const directory=new URL('../art/wing/',import.meta.url);
  const names=worksMeta.map((_,i)=>String(i).padStart(2,'0')+'.webp');
  const found=readdirSync(directory).filter(n=>n.endsWith('.webp')).sort();
  const images=[];
  for(const name of found){
    const data=readFileSync(new URL(name,directory));
    assert.ok(data.length>30,name+' lacks a complete WebP image header');
    assert.equal(data.toString('ascii',0,4),'RIFF',name);
    assert.equal(data.readUInt32LE(4)+8,data.length,name);
    assert.equal(data.toString('ascii',8,12),'WEBP',name);
    assert.ok(data.readUInt32LE(16)+20<=data.length,name+' has a truncated chunk');
    const format=data.toString('ascii',12,16);
    let width,height;
    if(format==='VP8 '){
      assert.equal(data.readUIntBE(23,3),0x9d012a,name);
      width=data.readUInt16LE(26)&0x3fff;
      height=data.readUInt16LE(28)&0x3fff;
    }else if(format==='VP8L'){
      assert.equal(data[20],0x2f,name);
      const size=data.readUInt32LE(21);
      width=(size&0x3fff)+1;
      height=((size>>>14)&0x3fff)+1;
    }else{
      assert.equal(format,'VP8X',name);
      width=data.readUIntLE(24,3)+1;
      height=data.readUIntLE(27,3)+1;
    }
    assert.equal(width,height,name);
    assert.ok(width>=384,name+' is too small for a square gallery panel');
    const duplicate=images.findIndex(previous=>data.equals(previous));
    if(duplicate!==-1)assert.fail(name+' duplicates '+found[duplicate]);
    images.push(data);
  }
  assert.deepEqual(found,names);
});
