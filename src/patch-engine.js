'use strict';
const {resolveHtmlNode,revision}=require('./source-graph');
const TEXT_TAGS=new Set(['h1','h2','h3','h4','h5','h6','p','span','div','a','button','label','li','strong','em','small','b','i','td','th','article','header','footer']);
const blockedAncestors=new Set(['template','script','style','textarea','title','noscript','select','option','pre','code']);
function inspectText(text,anchor,runtimeText){
  const result=resolveHtmlNode(text,anchor);
  if(!result.ok)return result;
  const node=result.node, loc=node.sourceCodeLocation;
  if(!TEXT_TAGS.has(node.tagName)||!loc?.endTag)return {ok:false,reason:'unsupported-text'};
  for(let n=node;n;n=n.parentNode){
    if(blockedAncestors.has(n.tagName)||n.attrs?.some(a=>a.name==='contenteditable'))return {ok:false,reason:'unsupported-text'};
  }
  const children=node.childNodes||[];
  if(children.length!==1||children[0].nodeName!=='#text')return {ok:false,reason:'unsupported-text'};
  const child=children[0], value=child.value, range=child.sourceCodeLocation;
  if(!range||range.startOffset!==loc.startTag.endOffset||range.endOffset!==loc.endTag.startOffset||
     typeof value!=='string'||value.length>1000||/[\r\n\u0000-\u001f\u007f]/.test(value))return {ok:false,reason:'unsupported-text'};
  if(typeof runtimeText!=='string'||runtimeText!==value)return {ok:false,reason:'runtime-text-mismatch'};
  return {ok:true,start:range.startOffset,end:range.endOffset,value,revision:anchor.revision};
}
function planTextPatch(text,anchor,runtimeText,next){
  const current=inspectText(text,anchor,runtimeText);
  if(!current.ok)return current;
  if(typeof next!=='string'||next.length>1000||!next.trim()||/[\u0000-\u001f\u007f]/.test(next)||
     /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(next))return {ok:false,reason:'invalid-text'};
  if(next===current.value)return {ok:false,reason:'no-change'};
  const replacement=next.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const after=text.slice(0,current.start)+replacement+text.slice(current.end);
  // Verify exact HTML text round-trip and unchanged anchor before writing.
  const verified=inspectText(after,{...anchor,revision:revision(after)},next);
  if(!verified.ok||verified.start!==current.start||verified.end!==current.start+replacement.length)
    return {ok:false,reason:'roundtrip-failed'};
  return {ok:true,start:current.start,end:current.end,replacement,before:text.slice(current.start,current.end),afterRevision:revision(after)};
}
function matchesPatch(text,patch,expectedRevision){
  return !!patch?.ok&&revision(text)===expectedRevision&&text.slice(patch.start,patch.end)===patch.before;
}
module.exports={inspectText,planTextPatch,matchesPatch};
