'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {revision}=require('../src/source-graph');
const {COMPONENTS}=require('../media/protocol');
const {planInsertion}=require('../src/component-atlas');
function group(text,children=[],tag='section'){
 const a=(id,tag)=>({id,tag,revision:revision(text)});
 return {parent:a('root',tag),children:children.map(([id,tag])=>a(id,tag))};
}
const base='<section data-renderfacet-id="root" data-renderfacet-insert="true"></section>';
const apply=(text,p)=>text.slice(0,p.start)+p.replacement+text.slice(p.end);
test('all ten fixed templates round-trip and preserve original source bytes',()=>{
 for(const c of COMPONENTS){
  const patch=planInsertion(base,group(base),c.id);
  assert.equal(patch.ok,true,c.id+': '+patch.reason);
  assert.equal(patch.start,patch.end);assert.equal(patch.before,'');
  assert.equal(apply(base,patch).replace(patch.replacement,''),base);
  assert.equal(revision(apply(base,patch)),patch.afterRevision);
 }
});
test('appends with existing indentation and CRLF preserved',()=>{
 const text='<section data-renderfacet-id="root" data-renderfacet-insert="true">\r\n  <p data-renderfacet-id="old">Original 中文😀</p>\r\n</section>';
 const p=planInsertion(text,group(text,[['old','p']]),'button');
 assert.equal(p.ok,true,p.reason);
 assert.equal(p.replacement,'\r\n  <button data-renderfacet-id="rf-button-1" type="button">Button</button>');
 assert.equal(apply(text,p),text.replace('\r\n</section>',p.replacement+'\r\n</section>'));
});
test('allocates collision-free root and nested component IDs',()=>{
 const text='<div data-renderfacet-id="rf-card-1-title"></div>'+base;
 const p=planInsertion(text,group(text),'card');
 assert.equal(p.ok,true);assert.equal(p.id,'rf-card-2');
 assert.ok(p.markup.includes('rf-card-2-title'));
});
test('accepts existing void elements and rejects stale or mismatched groups',()=>{
 const text=base.replace('</section>','<hr data-renderfacet-id="old"></section>');
 const g=group(text,[['old','hr']]);
 assert.equal(planInsertion(text,g,'paragraph').ok,true);
 assert.equal(planInsertion(text+' ',g,'paragraph').reason,'stale-source');
 assert.equal(planInsertion(text,group(text),'paragraph').reason,'insertion-mismatch');
 assert.equal(planInsertion(text,group(text,[['wrong','hr']]),'paragraph').reason,'insertion-mismatch');
});
test('rejects missing opt-in, comments, unsafe children and unknown templates',()=>{
 for(const text of [base.replace(' data-renderfacet-insert="true"',''),base.replace('</section>','<!--keep--></section>'),base.replace('</section>','text</section>'),base.replace('</section>','<script>x()</script></section>')]){
  assert.equal(planInsertion(text,group(text),'heading').ok,false);
 }
 for(const c of ['__proto__','constructor','<script>'])assert.equal(planInsertion(base,group(base),c).reason,'unknown-component');
});
test('rejects duplicate anchors and interactive ancestor containers',()=>{
 const duplicate='<div data-renderfacet-id="root"></div>'+base;
 assert.equal(planInsertion(duplicate,group(duplicate),'card').reason,'ambiguous-anchor');
 const interactive='<form>'+base+'</form>';
 assert.equal(planInsertion(interactive,group(interactive),'input').reason,'unsupported-insertion');
});
test('allows the 64th child but rejects additional insertions beyond limit',()=>{
 const children=Array.from({length:63},(_,i)=>['item'+i,'p']);
 const text=base.replace('</section>',children.map(([id])=>'<p data-renderfacet-id="'+id+'">A</p>').join('')+'</section>');
 const p=planInsertion(text,group(text,children),'divider');
 assert.equal(p.ok,true,p.reason);
 const next=apply(text,p);
 assert.equal(planInsertion(next,group(next,[...children,[p.id,'hr']]),'divider').reason,'invalid-insertion');
});

test('distinguishes incorrect runtime child identity from globally duplicated child markers',()=>{
 const text=base.replace('</section>','<p data-renderfacet-id="old">A</p></section>')+'<div data-renderfacet-id="old"></div>';
 assert.equal(planInsertion(text,group(text,[['old','p']]),'card').reason,'ambiguous-anchor');
 assert.equal(planInsertion(text,group(text,[['wrong','p']]),'card').reason,'insertion-mismatch');
 assert.equal(planInsertion(text,group(text,[['old','div']]),'card').reason,'insertion-mismatch');
});
