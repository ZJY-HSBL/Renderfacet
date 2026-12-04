'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {revision,validAnchor,isWithin,resolveHtml}=require('../src/source-graph');
const anchor=(text,id='hero',tag='h1')=>({id,tag,revision:revision(text)});
test('maps explicit HTML marker to precise UTF-16 start-tag range',()=>{
  const text='<!doctype html><p>中文😀</p>\n<h1 class="title" data-renderfacet-id="hero">Title</h1>';
  const result=resolveHtml(text,anchor(text));
  assert.equal(result.ok,true);
  assert.equal(text.slice(result.start,result.end),'<h1 class="title" data-renderfacet-id="hero">');
});
test('rejects stale source and invalid anchors',()=>{
  const text='<h1 data-renderfacet-id="hero">A</h1>';
  assert.equal(resolveHtml(text+' ',anchor(text)).reason,'stale-source');
  assert.equal(resolveHtml(text,{...anchor(text),id:'../secret'}).reason,'invalid-anchor');
  assert.equal(validAnchor({...anchor(text),revision:'not-a-hash'}),false);
});
test('rejects duplicate source identifiers including template contents',()=>{
  const text='<h1 data-renderfacet-id="hero">A</h1><template><h1 data-renderfacet-id="hero">B</h1></template>';
  assert.equal(resolveHtml(text,anchor(text)).reason,'ambiguous-anchor');
});
test('does not treat comments or raw script text as source elements',()=>{
  const text='<!-- <h1 data-renderfacet-id="hero"> --> <script>const s=\'<h1 data-renderfacet-id="hero">\';</script>';
  assert.equal(resolveHtml(text,anchor(text)).reason,'missing-anchor');
});
test('rejects wrong tag and non-HTML namespace',()=>{
  const text='<div data-renderfacet-id="hero"></div>';
  assert.equal(resolveHtml(text,anchor(text)).reason,'tag-mismatch');
  const svg='<svg><circle data-renderfacet-id="hero"/></svg>';
  assert.equal(resolveHtml(svg,anchor(svg,'hero','circle')).reason,'tag-mismatch');
});
test('workspace containment rejects parent and sibling paths',()=>{
  const root=path.resolve('workspace');
  assert.equal(isWithin(root,path.join(root,'src','index.html')),true);
  assert.equal(isWithin(root,path.resolve(root,'..','outside.html')),false);
  assert.equal(isWithin(root,root+'-other/index.html'),false);
  assert.equal(isWithin(root,root),false);
});
