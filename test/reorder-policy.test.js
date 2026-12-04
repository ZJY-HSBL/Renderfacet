'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validReorder,reorderTarget}=require('../media/protocol');
const a=(id,tag='article',rev='ab'.repeat(32))=>({id,tag,revision:rev});
const group={parent:a('grid','section'),children:[a('a'),a('b'),a('c')]};
test('adjacent targets and boundaries',()=>{
 assert.equal(validReorder(group),true);
 assert.equal(reorderTarget(group,'b',-1).id,'a');
 assert.equal(reorderTarget(group,'b',1).id,'c');
 assert.equal(reorderTarget(group,'a',-1),null);
 assert.equal(reorderTarget(group,'c',1),null);
 assert.equal(reorderTarget(group,'unknown',1),null);
 assert.equal(reorderTarget(group,'a',2),null);
});
test('rejects duplicate or stale anchors and excessive groups',()=>{
 for(const children of [[a('a'),a('a')],[a('grid'),a('b')],[a('a'),a('b','article','cd'.repeat(32))],[a('a')],Array.from({length:65},(_,i)=>a('n'+i))]){
  assert.equal(validReorder({...group,children}),false);
 }
});
