'use strict';
const {parse}=require('parse5');
const {resolveHtmlNode,revision}=require('./source-graph');
const {componentById,validInsertion,INSERT_TAGS}=require('../media/protocol');
const HTML='http://www.w3.org/1999/xhtml';
const voidTags=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const forbidden=new Set(['template','script','style','noscript','iframe','object','embed','link','meta','base','form','button','label','a','select','textarea','p','ul','ol','table','tbody','thead','tfoot','tr','dl','figure']);
const forbiddenChild=new Set(['template','script','style','noscript','iframe','object','embed','link','meta','base']);
const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value;
function collectIds(text){
  const result=new Map(),stack=[parse(text)];
  while(stack.length){
    const n=stack.pop(),id=attr(n,'data-renderfacet-id');
    if(id!==undefined)result.set(id,(result.get(id)||0)+1);
    for(const c of n.childNodes||[])stack.push(c);
    if(n.content)stack.push(n.content);
  }
  return result;
}
function rangeOf(node){
  const l=node.sourceCodeLocation;
  if(!l?.startTag||!Number.isInteger(l.startOffset)||!Number.isInteger(l.endOffset)||l.startOffset!==l.startTag.startOffset)return null;
  if(l.endTag&&l.endOffset===l.endTag.endOffset)return {start:l.startOffset,end:l.endOffset};
  if(voidTags.has(node.tagName)&&l.endOffset===l.startTag.endOffset)return {start:l.startOffset,end:l.endOffset};
  return null;
}
function inspectInsertion(text,group,{post=false}={}){
  // At most 63 children may be supplied for a new insertion; the postcondition
  // can contain one extra child. Reuse the same structural validation on slices.
  const valid=post&&Array.isArray(group?.children)&&group.children.length===64
    ?validInsertion({...group,children:group.children.slice(0,63)})&&
      validInsertion({...group,children:[group.children[63]]})&&
      new Set(group.children.map(a=>a.id)).size===64
    :validInsertion(group);
  if(!valid)return {ok:false,reason:'invalid-insertion'};
  const resolved=resolveHtmlNode(text,group.parent);
  if(!resolved.ok)return resolved;
  const p=resolved.node,l=p.sourceCodeLocation;
  if(!INSERT_TAGS.includes(p.tagName)||attr(p,'data-renderfacet-insert')!=='true'||!l?.endTag)
    return {ok:false,reason:'unsupported-insertion'};
  for(let n=p;n;n=n.parentNode){
    if(n.nodeName==='#document-fragment'||forbidden.has(n.tagName)||attr(n,'contenteditable')!==undefined||
       (n.tagName&&n.namespaceURI!==HTML))return {ok:false,reason:'unsupported-insertion'};
  }
  const nodes=[];
  for(const n of p.childNodes||[]){
    if(n.nodeName==='#text'&&/^\s*$/.test(n.value))continue;
    if(!n.tagName||n.namespaceURI!==HTML||forbiddenChild.has(n.tagName)||!rangeOf(n))return {ok:false,reason:'unsupported-insertion'};
    nodes.push(n);
  }
  if(nodes.length!==group.children.length)return {ok:false,reason:'insertion-mismatch'};
  const ids=collectIds(text);
  const ranges=nodes.map(rangeOf);
  let at=l.startTag.endOffset;
  for(let i=0;i<nodes.length;i++){
    const n=nodes[i],a=group.children[i],r=ranges[i];
    if(attr(n,'data-renderfacet-id')!==a.id||n.tagName!==a.tag)return {ok:false,reason:'insertion-mismatch'};
    if(r.start<at||r.end>l.endTag.startOffset||!/^\s*$/.test(text.slice(at,r.start)))return {ok:false,reason:'unsupported-insertion'};
    at=r.end;
  }
  if(at>l.endTag.startOffset||!/^\s*$/.test(text.slice(at,l.endTag.startOffset)))return {ok:false,reason:'unsupported-insertion'};
  if([group.parent,...group.children].some(a=>ids.get(a.id)!==1))return {ok:false,reason:'ambiguous-anchor'};
  return {ok:true,ids,ranges,at,close:l.endTag.startOffset};
}
// Only the trusted host builds markup. No user/runtime-provided HTML,
// JavaScript, URLs or CSS enter these fixed templates.
const marker=id=>' data-renderfacet-id="'+id+'"';
const templates=Object.freeze({
  heading:id=>'<h2'+marker(id)+'>Section heading</h2>',
  paragraph:id=>'<p'+marker(id)+'>Your text here.</p>',
  button:id=>'<button'+marker(id)+' type="button">Button</button>',
  card:id=>'<article'+marker(id)+' style="padding: 16px; border: 1px solid #d4d4d4; border-radius: 8px;"><h3'+marker(id+'-title')+'>Card title</h3><p'+marker(id+'-text')+'>Card description.</p></article>',
  container:id=>'<section'+marker(id)+' data-renderfacet-insert="true" style="padding: 16px;"><p'+marker(id+'-text')+'>Container content</p></section>',
  grid:id=>'<section'+marker(id)+' data-renderfacet-insert="true" data-renderfacet-reorder="true" style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;"><div'+marker(id+'-one')+'>Column one</div><div'+marker(id+'-two')+'>Column two</div></section>',
  input:id=>'<label'+marker(id)+'><span'+marker(id+'-label')+'>Field label </span><input'+marker(id+'-field')+' type="text" placeholder="Enter text"></label>',
  list:id=>'<ul'+marker(id)+'><li'+marker(id+'-one')+'>First item</li><li'+marker(id+'-two')+'>Second item</li></ul>',
  divider:id=>'<hr'+marker(id)+'>',
  badge:id=>'<span'+marker(id)+' style="padding: 4px 8px; border-radius: 12px; background-color: #e5e7eb;">Status</span>'
});
function allocate(ids,type){
  for(let i=1;i<=10000;i++){
    const id='rf-'+type+'-'+i;
    // Reserve the complete root and descendant namespace.
    if(!Array.from(ids.keys()).some(k=>k===id||k.startsWith(id+'-')))return id;
  }
  return null;
}
function indentation(text,info){
  const trailing=text.slice(info.at,info.close);
  const m=/(\r\n|\n|\r)([ \t]*)$/.exec(trailing);
  if(!m)return '';
  if(info.ranges.length){
    const start=info.ranges[info.ranges.length-1].start;
    const before=text.slice(0,start);
    const prior=/(?:\r\n|\n|\r)([ \t]*)$/.exec(before);
    if(prior)return m[1]+prior[1];
  }
  return m[1]+m[2]+'  ';
}
function planInsertion(text,group,type){
  const component=componentById(type);
  if(!component||!Object.prototype.hasOwnProperty.call(templates,type))return {ok:false,reason:'unknown-component'};
  const info=inspectInsertion(text,group);
  if(!info.ok)return info;
  const id=allocate(info.ids,type);
  if(!id)return {ok:false,reason:'component-id-exhausted'};
  const markup=templates[type](id),prefix=indentation(text,info);
  const replacement=prefix+markup,at=info.at;
  const after=text.slice(0,at)+replacement+text.slice(at),rev=revision(after);
  const children=group.children.map(a=>({...a,revision:rev}));
  children.push({id,tag:component.tag,revision:rev});
  const post=inspectInsertion(after,{parent:{...group.parent,revision:rev},children},{post:true});
  if(!post.ok)return {ok:false,reason:'roundtrip-failed'};
  const added=post.ranges[post.ranges.length-1];
  if(added.start!==at+prefix.length||added.end!==at+replacement.length||
    after.slice(added.start,added.end)!==markup)return {ok:false,reason:'roundtrip-failed'};
  // Verify all generated marker IDs, including nested nodes, are unique.
  const expected=collectIds(markup);
  if([...expected.keys()].some(key=>info.ids.has(key)||post.ids.get(key)!==1))return {ok:false,reason:'roundtrip-failed'};
  return {ok:true,start:at,end:at,before:'',replacement,afterRevision:rev,component:component.label,id,markup};
}
module.exports={planInsertion,inspectInsertion};
