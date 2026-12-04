'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {revision}=require('../src/source-graph');
const {inspectText,planTextPatch,matchesPatch}=require('../src/patch-engine');
const fixture=(body,tag='h1')=>({text:body,anchor:{id:'hero',tag,revision:revision(body)}});
test('replaces only text range and escapes HTML metacharacters',()=>{
 const {text,anchor}=fixture('<main><h1 data-renderfacet-id="hero">A &amp; B</h1><p>Keep</p></main>');
 const patch=planTextPatch(text,anchor,'A & B','<New> & 中文😀');
 assert.equal(patch.ok,true);
 const after=text.slice(0,patch.start)+patch.replacement+text.slice(patch.end);
 assert.equal(after,'<main><h1 data-renderfacet-id="hero">&lt;New&gt; &amp; 中文😀</h1><p>Keep</p></main>');
 assert.equal(revision(after),patch.afterRevision);
 assert.equal(matchesPatch(text,patch,anchor.revision),true);
 assert.equal(matchesPatch(text+' ',patch,anchor.revision),false);
});
test('rejects nested markup and mismatched runtime text',()=>{
 const a=fixture('<h1 data-renderfacet-id="hero">A <em>B</em></h1>');
 assert.equal(inspectText(a.text,a.anchor,'A B').reason,'unsupported-text');
 const b=fixture('<h1 data-renderfacet-id="hero">Static</h1>');
 assert.equal(inspectText(b.text,b.anchor,'Dynamic').reason,'runtime-text-mismatch');
});
test('rejects stale revision, duplicate identifier, and unsafe tags',()=>{
 const a=fixture('<h1 data-renderfacet-id="hero">A</h1>');
 assert.equal(planTextPatch(a.text+' ',a.anchor,'A','B').reason,'stale-source');
 const b=fixture('<h1 data-renderfacet-id="hero">A</h1><h1 data-renderfacet-id="hero">B</h1>');
 assert.equal(inspectText(b.text,b.anchor,'A').reason,'ambiguous-anchor');
 const c=fixture('<script data-renderfacet-id="hero">alert(1)</script>','script');
 assert.equal(inspectText(c.text,c.anchor,'alert(1)').reason,'unsupported-text');
});
test('rejects blank, multiline, malformed UTF-16, unchanged and oversized input',()=>{
 const {text,anchor}=fixture('<h1 data-renderfacet-id="hero">A</h1>');
 for(const value of ['', ' ', 'line\nbreak','\uD800','x'.repeat(1001)])assert.equal(planTextPatch(text,anchor,'A',value).reason,'invalid-text');
 assert.equal(planTextPatch(text,anchor,'A','A').reason,'no-change');
});
test('rejects contenteditable and non-explicit ranges',()=>{
 const a=fixture('<div contenteditable><h1 data-renderfacet-id="hero">A</h1></div>');
 assert.equal(inspectText(a.text,a.anchor,'A').reason,'unsupported-text');
 const b=fixture('<p data-renderfacet-id="hero">A','p');
 assert.equal(inspectText(b.text,b.anchor,'A').reason,'unsupported-text');
});
