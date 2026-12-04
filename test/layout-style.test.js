'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {revision}=require('../src/source-graph');
const {planStylePatch}=require('../src/style-engine');
function plan(raw,p,v){
 const text='<div data-renderfacet-id="box" style="'+raw+'">A</div>';
 const patch=planStylePatch(text,{id:'box',tag:'div',revision:revision(text)},raw,p,v);
 return {patch,text};
}
test('offset patch preserves existing relative positioning and unrelated bytes',()=>{
 const {patch,text}=plan('position: relative; left: 0px; color: #fff;','left','-8px');
 assert.equal(patch.ok,true);
 assert.equal(text.slice(0,patch.start)+patch.replacement+text.slice(patch.end),text.replace('left: 0px','left: -8px'));
});
test('refuses offset patch without explicit relative position or with competing inset',()=>{
 for(const raw of ['color: #fff;', 'position: absolute;', 'position: relative; inset: 0;', 'position: relative; right: 0;', 'position: relative; position: static;']){
   assert.equal(plan(raw,'left','8px').patch.ok,false);
 }
});
