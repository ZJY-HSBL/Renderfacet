'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const P=require('../media/protocol');
const token='ab'.repeat(16);
test('validates version, channel, type and session token',()=>{
  const m=P.envelope('ready',token);
  assert.equal(P.matches(m,token,['ready']),true);
  for(const bad of [{...m,version:2},{...m,channel:'other'},{...m,token:'cd'.repeat(16)},{...m,type:'mutate'},null])assert.equal(P.matches(bad,token,['ready']),false);
  assert.equal(P.matches(m,'bad',['ready']),false);
});
test('editor origin validation rejects lookalike and opaque origins',()=>{
  for(const o of ['vscode-webview://123-ab','https://abc.vscode-webview.net','http://localhost:5173'])assert.equal(P.isEditorOrigin(o,'http://localhost:5173'),true);
  for(const o of ['null','https://abc.vscode-webview.net.evil.test','http://localhost:9999','https://evil.test'])assert.equal(P.isEditorOrigin(o,'http://localhost:5173'),false);
});
test('accepts bounded snapshots and rejects malformed or excessive values',()=>{
  const s={tag:'div',selector:'div:nth-of-type(1)',ancestors:['html','body','div'],rect:{x:0,y:0,width:50,height:30},styles:Object.fromEntries(P.STYLE_KEYS.map(k=>[k,'0px']))};
  assert.equal(P.validSnapshot(s),true);
  for(const bad of [{...s,rect:{...s.rect,width:-1}},{...s,rect:{...s.rect,x:Infinity}},{...s,selector:'x'.repeat(1025)},{...s,styles:{}},{...s,ancestors:[42]}])assert.equal(P.validSnapshot(bad),false);
});
