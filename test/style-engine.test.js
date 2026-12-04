'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {revision}=require('../src/source-graph');
const {planStylePatch,declarations}=require('../src/style-engine');
const fixture=text=>({text,anchor:{id:'hero',tag:'h1',revision:revision(text)}});
const apply=(text,p)=>text.slice(0,p.start)+p.replacement+text.slice(p.end);
test('inserts an inline style without modifying other attributes',()=>{
 const {text,anchor}=fixture('<h1 class="hero" data-renderfacet-id="hero">A</h1>');
 const p=planStylePatch(text,anchor,null,'color','#abc');
 assert.equal(p.ok,true);assert.equal(apply(text,p),'<h1 class="hero" data-renderfacet-id="hero" style="color: #abc;">A</h1>');
});
test('updates only the existing value and preserves original spacing and quotation',()=>{
 const {text,anchor}=fixture("<h1 data-renderfacet-id='hero' style='color : #fff ; width: 80%;'>A</h1>");
 const p=planStylePatch(text,anchor,'color : #fff ; width: 80%;','color','#123456');
 assert.equal(p.ok,true);assert.equal(p.before,'#fff');assert.equal(apply(text,p),text.replace('#fff','#123456'));
});
test('appends a declaration to a simple style without trailing semicolon',()=>{
 const {text,anchor}=fixture('<h1 data-renderfacet-id="hero" style="color: #fff">A</h1>');
 const p=planStylePatch(text,anchor,'color: #fff','font-size','32px');
 assert.equal(p.ok,true);assert.equal(apply(text,p),text.replace('color: #fff','color: #fff; font-size: 32px;'));
});
test('rejects stale, mismatched and ambiguous data',()=>{
 const {text,anchor}=fixture('<h1 data-renderfacet-id="hero" style="color:#fff">A</h1>');
 assert.equal(planStylePatch(text+' ',anchor,'color:#fff','color','#000').reason,'stale-source');
 assert.equal(planStylePatch(text,anchor,null,'color','#000').reason,'runtime-style-mismatch');
 const duplicate=fixture('<h1 data-renderfacet-id="hero">A</h1><h1 data-renderfacet-id="hero">B</h1>');
 assert.equal(planStylePatch(duplicate.text,duplicate.anchor,null,'color','#000').reason,'ambiguous-anchor');
});
test('rejects shorthand conflicts, duplicate declarations and complex syntax',()=>{
 for(const [raw,property,reason] of [['margin: 2px','margin-left','style-conflict'],['color:#fff;color:#000','color','style-conflict'],['width:calc(100% - 2px)','width','unsupported-style'],['color:#fff !important','color','unsupported-style'],['all:unset','color','style-conflict']]){
   const {text,anchor}=fixture('<h1 data-renderfacet-id="hero" style="'+raw+'">A</h1>');
   assert.equal(planStylePatch(text,anchor,raw,property,property==='margin-left'||property==='width'?'10px':'#abc').reason,reason);
 }
});
test('declaration scanner rejects comments and malformed declarations',()=>{
 for(const raw of ['color:/*x*/#fff','width:','color:#fff;broken','color:&#35;fff'])assert.equal(declarations(raw),null);
 assert.equal(declarations('color: #fff; width: 80%;').length,2);
});
