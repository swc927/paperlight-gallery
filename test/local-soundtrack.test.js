import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,symlinkSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {localSoundtrack} from '../local-soundtrack.mjs';

function scratch(t){
  const dir=mkdtempSync(join(tmpdir(),'gallery-audio-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}

test('Soundtrack stays opt-in and cannot be enabled for Pages',()=>{
  assert.equal(localSoundtrack([]),null);
  assert.equal(localSoundtrack(['--pages']),null);
  assert.throws(()=>localSoundtrack(['--soundtrack']),/one MP3/);
  assert.throws(()=>localSoundtrack(['--soundtrack','a.wav']),/one MP3/);
  assert.throws(()=>localSoundtrack(['--soundtrack','a.mp3','--soundtrack','b.mp3']),/one MP3/);
  assert.throws(()=>localSoundtrack(['--soundtrack','a.mp3','--pages']),/offline/);
  assert.throws(()=>localSoundtrack(['--soundtrack-title','Evening']),/needs --soundtrack/);
  assert.throws(()=>localSoundtrack(['--pages','--soundtrack-title','Evening']),/offline/);
});

test('An offline display title can label a recording without copying its path into the player',t=>{
  const file=join(scratch(t),'private-source.mp3');
  const bytes=Buffer.alloc(835);
  bytes.set([255,251,146,0]);bytes.set([255,251,144,0],418);
  writeFileSync(file,bytes);
  const withTitle=(...values)=>localSoundtrack(['--soundtrack',file,'--soundtrack-title',...values]);
  const {markup}=withTitle('  夜曲 · "Solo"  ');
  assert.equal(markup.includes('private-source'),false);
  assert.deepEqual(JSON.parse(markup.match(/>([^<]+)</)[1]),{src:'media/soundtrack.mp3',title:'夜曲 · "Solo"'});
  for(const bad of ['','  ','--pages-x','</script>',file,'folder\\local','a\nb','x'.repeat(65)]){
    assert.throws(()=>withTitle(bad),/display title/);
  }
  assert.throws(()=>withTitle('One','--soundtrack-title','Two'),/display title/);
});

test('MP3 probe skips ID3 data, rejects broken frames and keeps local filenames private',t=>{
  // Synthetic silent payload with two Layer III headers, including a padded frame.
  const dir=scratch(t),name=join(dir,'Local-only name.MP3');
  const tag=Buffer.concat([Buffer.from([73,68,51,3,0,0,0,0,1,0]),Buffer.alloc(128)]);
  const payload=Buffer.alloc(835);
  payload.set([255,251,146,0]);payload.set([255,251,144,0],418);
  const song=Buffer.concat([tag,payload]);
  const config=()=>localSoundtrack(['--soundtrack',name]);
  for(const data of [Buffer.alloc(0),Buffer.alloc(835),tag,song.subarray(0,-1)]){
    writeFileSync(name,data);
    assert.throws(config,/valid audio frames/);
  }
  writeFileSync(name,song);
  const track=config();
  assert.equal(track.markup.trim(),'<script type="application/json" id="local-soundtrack">{"src":"media/soundtrack.mp3","title":"Song"}</script>');
  track.install(dir);
  const delivered=join(dir,'media','soundtrack.mp3');
  assert.deepEqual(readFileSync(delivered),song);
  writeFileSync(name,payload);
  config().install(dir);
  assert.deepEqual(readFileSync(delivered),payload);
  assert.deepEqual(readFileSync(name),payload);
  assert.equal(existsSync(join(dir,'pages')),false);
  const linked=scratch(t);
  symlinkSync(dir,join(linked,'media'),'dir');
  assert.throws(()=>config().install(linked),/local media/);
});
