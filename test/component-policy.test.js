'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {COMPONENTS,componentById,validInsertion}=require('../media/protocol');
const a=(id,tag='div',rev='ab'.repeat(32))=>({id,tag,revision:rev});
test('catalog has ten distinct trusted component keys',()=>{
 assert.equal(COMPONENTS.length,10);
 assert.equal(new Set(COMPONENTS.map(x=>x.id)).size,10);
 assert.equal(componentById('grid').tag,'section');
 for(const id of ['__proto__','constructor','<script>',null,42])assert.equal(componentById(id),null);
});
test('insertion permits empty and bounded unique anchored groups',()=>{
 const parent=a('root','section');
 assert.equal(validInsertion({parent,children:[]}),true);
 assert.equal(validInsertion({parent,children:Array.from({length:63},(_,i)=>a('c'+i))}),true);
 for(const children of [[a('root')],[a('x'),a('x')],[a('x','div','cd'.repeat(32))],Array.from({length:64},(_,i)=>a('c'+i))])assert.equal(validInsertion({parent,children}),false);
 assert.equal(validInsertion({parent:a('root','p'),children:[]}),false);
});
