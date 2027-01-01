import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {protectPlayer} from '../pages-edition.mjs';

const friend=readFileSync(new URL('../src/friend-link.js',import.meta.url),'utf8');
const sri=friend.match(/\.integrity='(sha384-[A-Za-z0-9+/]{64})'/)[1];
const script='<script>window.count++</script>';
const sample='<meta charset="utf-8"><style>body{color:red}</style>'+
  '<script type="application/json" id="prints">[]</script>'+
  script.repeat(6)+'<script>window.count++;\r\nwindow.integrity="'+sri+'"</script>';
const output=protectPlayer(sample);
const policy=output.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
const scripts=[...output.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);

test('The player policy precedes resources and authorizes the exact wrapped scripts and pinned room library',()=>{
  assert.ok(output.indexOf('Content-Security-Policy')<output.indexOf('<style>'));
  assert.match(output,/<script type="application\/json" id="prints">\[\]<\/script>/);
  const hashes=scripts.map(body=>"'sha256-"+createHash('sha256').update(body.replaceAll('\r\n','\n')).digest('base64')+"'");
  assert.equal(scripts.length,7);
  assert.equal(policy.match(/script-src ([^;]+)/)[1],hashes.join(' ')+" '"+sri+"'");
  assert.match(policy,/default-src 'none'/);
  assert.match(policy,/base-uri 'none'/);
  assert.match(policy,/form-action 'none'/);
  assert.match(policy,/script-src-attr 'none'/);
  assert.doesNotMatch(policy,/unsafe-eval|frame-ancestors/);
  assert.notEqual(protectPlayer(sample.replace('count++','count+=1')).split('<style>')[0],output.split('<style>')[0]);
});

test('A framed mirror cannot boot the player or start payment scripts',()=>{
  for(const framed of [true,false]){
    const window={count:0},document={documentElement:{style:{}}};
    window.top=framed?{}:window;
    for(const js of scripts)vm.runInNewContext(js,{window,document});
    assert.equal(window.count,framed?0:7);
    assert.equal(document.documentElement.style.display,framed?'none':undefined);
  }
});

test('Changes to the expected script layout or missing integrity fail the build',()=>{
  for(const doc of [sample+script,sample.replace(script,''),sample.replace(sri,''),sample.replace('<style>','')])
    assert.throws(()=>protectPlayer(doc),/Review/);
});

test('The server sends anti-framing headers while retaining per-page policies',()=>{
  const conf=readFileSync(new URL('../deploy/gallery-headers.htaccess',import.meta.url),'utf8');
  assert.match(conf,/Header always set X-Frame-Options "DENY"/);
  assert.match(conf,/Header always set X-Content-Type-Options "nosniff"/);
  const value=conf.match(/<Files "index\.html">\s+Header always set Content-Security-Policy "([^"]+)"/)?.[1];
  assert.ok(value);
  const directives=value.split(';').map(v=>v.trim()).sort();
  assert.deepEqual(directives,["base-uri 'none'","frame-ancestors 'none'","object-src 'none'","upgrade-insecure-requests"]);
  assert.match(conf,/Header always set Referrer-Policy "no-referrer"/);
  assert.doesNotMatch(conf,/Header\s+unset|unsafe-inline|unsafe-eval/);
});

test('The early loading screen and the later controls each have an exact style hash',()=>{
  const css='button{min-width:42px}';
  const split=protectPlayer(sample+'<style>'+css+'</style>');
  const hashes=split.match(/style-src-elem ([^;]+)/)[1];
  assert.equal(hashes,['body{color:red}',css].map(s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'").join(' '));
  assert.throws(()=>protectPlayer(sample+'<style></style>'.repeat(2)),/Review/);
});
