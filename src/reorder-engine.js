'use strict';
const {parse}=require('parse5');
const {revision,resolveHtmlNode,validAnchor}=require('./source-graph');
const {validReorder,reorderTarget}=require('../media/protocol');
const safeTags=new Set(['div','section','article','main','aside','header','footer','nav','ul','ol','li','p','h1','h2','h3','h4','h5','h6','span','figure','figcaption']);
const unsafe=new Set(['template','script','style','iframe','object','embed','link','meta','base','form','input','textarea','select','button','audio','video','canvas']);
function attr(n,key){return n.attrs?.find(a=>a.name===key)?.value;}
function safeSubtree(node){
  const stack=[node];
  while(stack.length){
    const n=stack.pop();
    if(n.tagName&&(unsafe.has(n.tagName)||n.namespaceURI!=='http://www.w3.org/1999/xhtml'||n.tagName.includes('-')||
       n.attrs?.some(a=>a.name==='contenteditable'||a.name.startsWith('on'))))return false;
    if(n.content)return false;
    for(const c of n.childNodes||[])stack.push(c);
  }
  return true;
}
function explicitRange(n){
  const l=n.sourceCodeLocation;
  return l?.startTag&&l?.endTag&&Number.isInteger(l.startOffset)&&Number.isInteger(l.endOffset)&&
    l.startOffset===l.startTag.startOffset&&l.endOffset===l.endTag.endOffset?{start:l.startOffset,end:l.endOffset}:null;
}
function inspectGroup(text,r){
  if(!validReorder(r))return {ok:false,reason:'invalid-reorder'};
  const resolved=resolveHtmlNode(text,r.parent);
  if(!resolved.ok)return resolved;
  const p=resolved.node;
  if(!safeTags.has(p.tagName)||attr(p,'data-renderfacet-reorder')!=='true'||!explicitRange(p))
    return {ok:false,reason:'unsupported-reorder'};
  for(let n=p;n;n=n.parentNode)if(n.nodeName==='#document-fragment'||unsafe.has(n.tagName)||attr(n,'contenteditable')!==undefined)
    return {ok:false,reason:'unsupported-reorder'};
  const children=[];
  for(const n of p.childNodes||[]){
    if(n.nodeName==='#text'&&/^\s*$/.test(n.value))continue;
    // Comments and non-whitespace text are not moved or guessed around.
    if(!safeTags.has(n.tagName)||!safeSubtree(n)||!explicitRange(n))return {ok:false,reason:'unsupported-reorder'};
    children.push(n);
  }
  if(children.length!==r.children.length)return {ok:false,reason:'reorder-mismatch'};
  for(let i=0;i<children.length;i++){
    const n=children[i],a=r.children[i];
    if(attr(n,'data-renderfacet-id')!==a.id||n.tagName!==a.tag)return {ok:false,reason:'reorder-mismatch'};
  }
  // All IDs must be unique across the complete document, not only this container.
  const ids=new Map(),stack=[parse(text)];
  while(stack.length){const n=stack.pop(),id=attr(n,'data-renderfacet-id');
    if(id!==undefined)ids.set(id,(ids.get(id)||0)+1);
    for(const c of n.childNodes||[])stack.push(c);if(n.content)stack.push(n.content);}
  if([r.parent,...r.children].some(a=>ids.get(a.id)!==1))return {ok:false,reason:'ambiguous-anchor'};
  const ranges=children.map(explicitRange);
  for(let i=1;i<ranges.length;i++){
    if(ranges[i-1].end>ranges[i].start||!/^\s*$/.test(text.slice(ranges[i-1].end,ranges[i].start)))
      return {ok:false,reason:'unsupported-reorder'};
  }
  return {ok:true,ranges};
}
function planReorder(text,anchor,group,direction){
  if(!validAnchor(anchor)||!validReorder(group)||anchor.revision!==group.parent.revision)
    return {ok:false,reason:'invalid-reorder'};
  const target=reorderTarget(group,anchor.id,direction);
  const index=group.children.findIndex(a=>a.id===anchor.id);
  if(!target||group.children[index].tag!==anchor.tag)return {ok:false,reason:'invalid-reorder'};
  const verified=inspectGroup(text,group);
  if(!verified.ok)return verified;
  const i=Math.min(index,index+direction),a=verified.ranges[i],b=verified.ranges[i+1];
  const first=text.slice(a.start,a.end),gap=text.slice(a.end,b.start),second=text.slice(b.start,b.end);
  const replacement=second+gap+first,after=text.slice(0,a.start)+replacement+text.slice(b.end),rev=revision(after);
  const children=group.children.map(x=>({...x,revision:rev}));
  [children[i],children[i+1]]=[children[i+1],children[i]];
  const post=inspectGroup(after,{parent:{...group.parent,revision:rev},children});
  if(!post.ok)return {ok:false,reason:'roundtrip-failed'};
  return {ok:true,start:a.start,end:b.end,before:text.slice(a.start,b.end),replacement,afterRevision:rev,
    moved:anchor.id,target:target.id,direction};
}
module.exports={inspectGroup,planReorder};
