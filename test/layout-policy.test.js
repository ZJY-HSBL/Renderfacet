'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {layoutProposal,validLayoutAxes,normalizeStyle}=require('../media/protocol');
test('directional offsets preserve positioning and sign',()=>{
 assert.deepEqual(layoutProposal('left',0,-8,1),{property:'left',value:'-8px'});
 assert.deepEqual(layoutProposal('top',12,-4,4),{property:'top',value:'8px'});
 assert.equal(normalizeStyle('top','-10px'),'-10px');
 assert.equal(normalizeStyle('position','absolute'),null);
});
test('resize uses pixel dimensions and snaps delta',()=>{
 assert.deepEqual(layoutProposal('width',100,13,8),{property:'width',value:'116px'});
 assert.deepEqual(layoutProposal('height',10,-24,8),{property:'height',value:'1px'});
 assert.equal(layoutProposal('width',100,1,8),null);
});
test('rejects invalid axes, deltas, snap and nonnumeric baseline',()=>{
 for(const args of [['position',0,8,1],['left','0',8,1],['top',0,Infinity,1],['width',20,4,3],['width',20,10001,1],['left',0,0,1]])assert.equal(layoutProposal(...args),null);
 assert.equal(validLayoutAxes(['left','width']),true);
 assert.equal(validLayoutAxes(['left','left']),false);
 assert.equal(validLayoutAxes(['transform']),false);
 assert.equal(validLayoutAxes(null),false);
});
