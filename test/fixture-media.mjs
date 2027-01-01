// Only fulfill the built edition's immutable artwork and audio. No network.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export async function localMedia(url){
  const [,digest,type]=url.pathname.match(/^\/gallery-media\/([a-f0-9]{64})\.(mp3|webp)$/)??[];
  assert.ok(digest&&!url.search&&!url.hash,'Unexpected public media name');
  const body=await readFile(new URL('../dist/pages'+url.pathname,import.meta.url));
  assert.equal(createHash('sha256').update(body).digest('hex'),digest);
  return {body,contentType:type==='mp3'?'audio/mpeg':'image/webp'};
}
