'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {revision}=require('../src/source-graph');
const {planReorder}=require('../src/reorder-engine');
const one='<article data-renderfacet-id="a"><p>中文😀</p></article>';
const two="<article class='card' data-renderfacet-id='b'>B</article>";
const three='<article data-renderfacet-id="c">C</article>';
const html=(middle=one+'\n  '+two+'\n  '+three,opt=true)=>'<section data-renderfacet-id="grid"'+(opt?' data-renderfacet-reorder="true"':'')+'>\n  '+middle+'\n</section>';
function args(text,ids=['a','b','c']){
 const a=(id,tag='article')=>({id,tag,revision:revision(text)});
 return {anchor:a('b'),group:{parent:a('grid','section'),children:ids.map(id=>a(id))}};
}
function plan(text,direction= -1,ids){const {anchor,group}=args(text,ids);return planReorder(text,anchor,group,direction);}
test('swaps adjacent complete subtrees preserving source bytes and separators',()=>{
 const text=html(),p=plan(text);
 assert.equal(p.ok,true);
 assert.equal(text.slice(0,p.start)+p.replacement+text.slice(p.end),html(two+'\n  '+one+'\n  '+three));
});
test('moves later without changing unrelated sibling bytes',()=>{
 const text=html(),p=plan(text,1);
 assert.equal(p.ok,true);
 assert.equal(text.slice(0,p.start)+p.replacement+text.slice(p.end),html(one+'\n  '+three+'\n  '+two));
});
test('rejects source mismatch, stale revision and missing opt-in',()=>{
 const text=html(),{anchor,group}=args(text);
 assert.equal(planReorder(text+' ',anchor,group,-1).reason,'stale-source');
 assert.equal(plan(text,1,['b','a','c']).reason,'reorder-mismatch');
 assert.equal(plan(text,-1,['b','a','c']).reason,'invalid-reorder');
 assert.equal(plan(html(undefined,false)).reason,'unsupported-reorder');
});
test('rejects comments, significant text, unmarked and unsafe children',()=>{
 for(const middle of [one+'<!-- preserve -->'+two+three,one+' visible '+two+three,one+two+'<article>C</article>',one+two.replace('B','<script>x()</script>')+three]){
  assert.equal(plan(html(middle)).ok,false);
 }
});
test('rejects duplicate anchors outside the source group',()=>{
 const text=html()+'<article data-renderfacet-id="a">duplicate</article>';
 assert.equal(plan(text).reason,'ambiguous-anchor');
});
