'use strict';
const crypto=require('node:crypto');
const path=require('node:path');
const {parse}=require('parse5');

function revision(text) { return crypto.createHash('sha256').update(text,'utf8').digest('hex'); }
function validAnchor(a) {
  return !!a && typeof a==='object' && typeof a.id==='string' && /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(a.id) &&
    typeof a.tag==='string' && /^[a-z][a-z0-9-]{0,63}$/.test(a.tag) &&
    typeof a.revision==='string' && /^[a-f0-9]{64}$/.test(a.revision);
}
function isWithin(root,file) {
  const rel=path.relative(root,file);
  return !!rel && rel!=='..' && !rel.startsWith('..'+path.sep) && !path.isAbsolute(rel);
}
function resolveHtmlNode(text,anchor) {
  if(!validAnchor(anchor)) return {ok:false,reason:'invalid-anchor'};
  if(revision(text)!==anchor.revision) return {ok:false,reason:'stale-source'};
  const ast=parse(text,{sourceCodeLocationInfo:true}), hits=[];
  const stack=[ast];
  while(stack.length){
    const node=stack.pop();
    if(node.attrs?.some(a=>a.name==='data-renderfacet-id' && a.value===anchor.id)) hits.push(node);
    // Template contents may be instantiated multiple times; include them in ambiguity checks.
    if(node.content)stack.push(node.content);
    for(const child of node.childNodes||[])stack.push(child);
  }
  if(hits.length!==1)return {ok:false,reason:hits.length?'ambiguous-anchor':'missing-anchor'};
  const node=hits[0], loc=node.sourceCodeLocation;
  if(node.tagName!==anchor.tag || node.namespaceURI!=='http://www.w3.org/1999/xhtml')return {ok:false,reason:'tag-mismatch'};
  if(!loc?.startTag || !Number.isInteger(loc.startTag.startOffset) || !Number.isInteger(loc.startTag.endOffset))
    return {ok:false,reason:'no-source-range'};
  // Offsets are UTF-16 indices, compatible with VS Code TextDocument.positionAt.
  return {ok:true,start:loc.startTag.startOffset,end:loc.startTag.endOffset,
    marker:anchor.id,revision:anchor.revision,tag:anchor.tag,node};
}
function resolveHtml(text,anchor){
  const result=resolveHtmlNode(text,anchor);
  if(!result.ok)return result;
  const {node,...range}=result;
  return range;
}
module.exports={revision,validAnchor,isWithin,resolveHtml,resolveHtmlNode};
