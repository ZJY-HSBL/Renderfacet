'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalizeStyle}=require('../media/protocol');
test('normalizes supported literal values',()=>{
 for(const [p,v,expected] of [['color',' #ABC ','#abc'],['background-color','transparent','transparent'],['width','80%','80%'],['height','auto','auto'],['font-weight','700','700'],['margin-left','-12px','-12px'],['padding-top','0','0'],['border-radius','1.5rem','1.5rem']])assert.equal(normalizeStyle(p,v),expected);
});
test('refuses unsafe or unsupported values',()=>{
 for(const [p,v] of [['background','red'],['color','url(https://example.com)'],['color','red;display:none'],['width','calc(100% - 2px)'],['width','-1px'],['padding-left','-1px'],['font-size','0'],['height','12'],['width','99999px'],['color','#12'],['color','#fff!important'],['font-weight','1000'],['__proto__','0']])assert.equal(normalizeStyle(p,v),null);
});
