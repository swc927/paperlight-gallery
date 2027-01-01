import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readTrack,separateTrack} from '../src/gallery-audio.js';

test('Hosted audio accepts only content-addressed same-site MP3 paths',async t=>{
  const sample=Buffer.from('test bytes');
  const hash=createHash('sha256').update(sample).digest();
  const path='gallery-media/'+hash.toString('hex')+'.mp3';
  const signal=new AbortController().signal;
  const stub=t.mock.method(globalThis,'fetch',async()=>new Response(sample));
  for(const bad of ['https://example.com/'+path,'/'+path,path+'?v=1',path.replace('.mp3','.js'),'../'+path]){
    assert.equal(separateTrack(bad),false);
    await assert.rejects(readTrack(bad),/Unknown/);
  }
  assert.equal(stub.mock.callCount(),0);
  assert.equal(separateTrack(path),true);
  assert.deepEqual(Buffer.from(await readTrack(path,signal)),sample);
  assert.deepEqual(stub.mock.calls[0].arguments,[path,{
    signal,integrity:'sha256-'+hash.toString('base64'),credentials:'omit',redirect:'error',mode:'same-origin'
  }]);
  stub.mock.mockImplementation(async()=>new Response('',{status:404}));
  await assert.rejects(readTrack(path),/unavailable/);
});
