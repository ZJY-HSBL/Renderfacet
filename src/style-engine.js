'use strict';
const {resolveHtmlNode,revision}=require('./source-graph');
const {normalizeStyle}=require('../media/protocol');
const supported=new Set(['main','section','article','header','footer','nav','aside','div','span','p','h1','h2','h3','h4','h5','h6','a','button','label','li','ul','ol','strong','em','small','img','figure','figcaption']);
const blocked=new Set(['template','script','style','noscript','textarea','select','option']);
const shorthand={
  'background-color':['background'], 'font-size':['font'], 'font-weight':['font'],
  'border-radius':['border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius','border-start-start-radius','border-start-end-radius','border-end-start-radius','border-end-end-radius'],
  'gap':['row-gap','column-gap'],
  'width':['inline-size','block-size'], 'height':['inline-size','block-size'],
  'left':['inset','inset-inline','inset-block','inset-inline-start','inset-inline-end','inset-block-start','inset-block-end','right'],
  'top':['inset','inset-inline','inset-block','inset-inline-start','inset-inline-end','inset-block-start','inset-block-end','bottom']
};
function conflicting(property,name){
  if(name==='all'||(shorthand[property]||[]).includes(name))return true;
  if(property.startsWith('margin-'))return name==='margin'||name.startsWith('margin-inline')||name.startsWith('margin-block');
  if(property.startsWith('padding-'))return name==='padding'||name.startsWith('padding-inline')||name.startsWith('padding-block');
  return false;
}
// Deliberately conservative declaration grammar: no comments, functions, escapes,
// HTML entities, custom properties or important declarations. Unknown/complex
// syntax is read-only rather than reserialized or guessed.
function declarations(raw){
  if(typeof raw!=='string'||raw.length>8192||/[&<>"'\\{}()!]/.test(raw)||raw.includes('/*')||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw))return null;
  const items=[];let offset=0;
  for(const segment of raw.split(';')){
    if(segment.trim()){
      const m=/^(\s*)([a-zA-Z][a-zA-Z0-9-]*)(\s*:\s*)([a-zA-Z0-9#.,%+/\-\s]+?)(\s*)$/.exec(segment);
      if(!m||!m[4].trim())return null;
      const start=offset+m[1].length+m[2].length+m[3].length;
      items.push({name:m[2].toLowerCase(),value:m[4],start,end:start+m[4].length});
    }
    offset+=segment.length+1;
  }
  return items;
}
function inspectStyle(text,anchor,runtimeInline,property){
  const r=resolveHtmlNode(text,anchor);
  if(!r.ok)return r;
  const node=r.node,loc=node.sourceCodeLocation;
  // Physical offsets require an explicitly relative source element, not a guessed cascade.
  if(['left','top'].includes(property)&&!/(?:^|;)\s*position\s*:\s*relative\s*(?:;|$)/i.test(node.attrs.find(a=>a.name==='style')?.value||''))return {ok:false,reason:'unsupported-style'};
  if(!supported.has(node.tagName))return {ok:false,reason:'unsupported-style'};
  for(let n=node;n;n=n.parentNode){
    if(blocked.has(n.tagName)||n.nodeName==='#document-fragment'||n.attrs?.some(a=>a.name==='contenteditable'))return {ok:false,reason:'unsupported-style'};
  }
  const attr=node.attrs.find(a=>a.name==='style');
  if((attr?attr.value:null)!==runtimeInline)return {ok:false,reason:'runtime-style-mismatch'};
  if(!attr){
    // The insertion point is before the closing delimiter of the parsed start tag.
    const tag=text.slice(r.start,r.end);
    const closing=/\/?>$/.exec(tag);
    if(!closing)return {ok:false,reason:'unsupported-style'};
    return {ok:true,raw:null,start:r.start+closing.index,end:r.start+closing.index,items:[]};
  }
  const a=loc.attrs?.style;
  if(!a)return {ok:false,reason:'unsupported-style'};
  const rawAttr=text.slice(a.startOffset,a.endOffset);
  const match=/^style\s*=\s*(["'])([\s\S]*)\1$/i.exec(rawAttr);
  if(!match||match[2]!==attr.value)return {ok:false,reason:'unsupported-style'};
  const items=declarations(match[2]);
  if(!items)return {ok:false,reason:'unsupported-style'};
  if(['left','top'].includes(property)){
    const positions=items.filter(i=>i.name==='position');
    if(positions.length!==1||positions[0].value.trim().toLowerCase()!=='relative')return {ok:false,reason:'style-conflict'};
  }
  const found=items.filter(i=>i.name===property);
  if(found.length>1||items.some(i=>conflicting(property,i.name)))return {ok:false,reason:'style-conflict'};
  const start=a.startOffset+rawAttr.indexOf(match[1])+1;
  return {ok:true,raw:match[2],start,end:start+match[2].length,items};
}
function planStylePatch(text,anchor,runtimeInline,property,value){
  const next=normalizeStyle(property,value);
  if(next===null)return {ok:false,reason:'invalid-style'};
  const current=inspectStyle(text,anchor,runtimeInline,property);
  if(!current.ok)return current;
  let start,end,replacement,expected;
  const existing=current.items.find(i=>i.name===property);
  if(current.raw===null){
    start=end=current.start;expected=property+': '+next+';';
    replacement=' style="'+expected+'"';
  }else if(existing){
    if(existing.value.trim().toLowerCase()===next)return {ok:false,reason:'no-change'};
    start=current.start+existing.start;end=current.start+existing.end;replacement=next;
    expected=current.raw.slice(0,existing.start)+next+current.raw.slice(existing.end);
  }else{
    start=end=current.end;
    replacement=(current.raw.trim()&&!current.raw.trimEnd().endsWith(';')?';':'')+(current.raw?' ':'')+property+': '+next+';';
    expected=current.raw+replacement;
  }
  const after=text.slice(0,start)+replacement+text.slice(end);
  const checked=inspectStyle(after,{...anchor,revision:revision(after)},expected,property);
  if(!checked.ok||checked.items.filter(i=>i.name===property).length!==1||
     checked.items.find(i=>i.name===property).value.trim()!==next)return {ok:false,reason:'roundtrip-failed'};
  return {ok:true,start,end,replacement,before:text.slice(start,end),afterRevision:revision(after),property,value:next};
}
module.exports={declarations,inspectStyle,planStylePatch};
