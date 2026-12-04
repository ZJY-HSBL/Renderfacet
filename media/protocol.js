(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RenderfacetProtocol = api;
})(globalThis, function () {
  'use strict';
  const VERSION = 1;
  const STYLE_KEYS = Object.freeze(['display','position','width','height','marginTop','marginRight','marginBottom','marginLeft','paddingTop','paddingRight','paddingBottom','paddingLeft','gap','flexDirection','justifyContent','alignItems','gridTemplateColumns','fontSize','fontWeight','lineHeight','color','backgroundColor','borderRadius']);
  const EDITABLE_STYLES=Object.freeze(['color','background-color','font-size','font-weight','width','height','border-radius','margin-top','margin-right','margin-bottom','margin-left','padding-top','padding-right','padding-bottom','padding-left','gap','left','top']);
  function normalizeStyle(property,value){
    if(!EDITABLE_STYLES.includes(property)||typeof value!=='string'||value.length>64)return null;
    const v=value.trim().toLowerCase();
    if(property==='color'||property==='background-color'){
      return /^(?:#[0-9a-f]{3}|#[0-9a-f]{4}|#[0-9a-f]{6}|#[0-9a-f]{8}|transparent|currentcolor)$/.test(v)?v:null;
    }
    if(property==='font-weight')return /^(?:normal|bold|[1-9]00)$/.test(v)?v:null;
    if(v==='auto'&&(property==='width'||property==='height'||property.startsWith('margin-')))return v;
    const match=/^(-?(?:\d{1,5}(?:\.\d{1,3})?|\.\d{1,3}))(px|rem|em|%|vw|vh)?$/.exec(v);
    if(!match)return null;
    const number=Number(match[1]);
    if(!Number.isFinite(number)||Math.abs(number)>10000||(!match[2]&&number!==0)||
      (number<0&&!property.startsWith('margin-')&&property!=='left'&&property!=='top')||(property==='font-size'&&number<=0))return null;
    return number===0&&!match[2]?'0':v;
  }
  const LAYOUT_AXES=Object.freeze(['left','top','width','height']);
  // A gesture edits one physical CSS property; it never changes positioning mode.
  function layoutProposal(axis,base,delta,snap=1){
    if(!LAYOUT_AXES.includes(axis)||typeof base!=='number'||!Number.isFinite(base)||
       typeof delta!=='number'||!Number.isFinite(delta)||Math.abs(delta)>10000||
       ![1,4,8,16].includes(snap))return null;
    const moved=Math.round(delta/snap)*snap;
    if(!moved)return null;
    let value=Math.round((base+moved)*1000)/1000;
    if(axis==='width'||axis==='height')value=Math.max(1,value);
    value=Math.max(-10000,Math.min(10000,value));
    if(value===base)return null;
    const normalized=normalizeStyle(axis,String(value)+'px');
    return normalized===null?null:{property:axis,value:normalized};
  }
  function validLayoutAxes(axes){
    return Array.isArray(axes)&&axes.length<=LAYOUT_AXES.length&&
      new Set(axes).size===axes.length&&axes.every(a=>LAYOUT_AXES.includes(a));
  }
  function validToken(t) { return typeof t === 'string' && /^[a-f0-9]{32}$/.test(t); }
  function isEditorOrigin(origin, ownOrigin) {
    if (typeof origin !== 'string' || origin === 'null') return false;
    return (origin === ownOrigin && /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin)) ||
      /^vscode-webview:\/\/[a-z0-9-]+$/i.test(origin) ||
      /^https:\/\/[a-z0-9-]+\.vscode-webview\.net$/i.test(origin);
  }
  function envelope(type, token, payload) { return {channel:'renderfacet',version:VERSION,type,token,payload}; }
  function matches(m,token,types) {
    return !!m && typeof m === 'object' && m.channel === 'renderfacet' && m.version === VERSION &&
      validToken(token) && m.token === token && types.includes(m.type);
  }
  function validAnchor(a) {
    return !!a && typeof a === 'object' && typeof a.id === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(a.id) &&
      typeof a.tag === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(a.tag) &&
      typeof a.revision === 'string' && /^[a-f0-9]{64}$/.test(a.revision);
  }
  function validReorder(r){
    return !!r&&validAnchor(r.parent)&&Array.isArray(r.children)&&r.children.length>=2&&r.children.length<=64&&
      r.children.every(a=>validAnchor(a)&&a.revision===r.parent.revision&&a.id!==r.parent.id)&&
      new Set(r.children.map(a=>a.id)).size===r.children.length;
  }
  function reorderTarget(r,id,direction){
    if(!validReorder(r)||typeof id!=='string'||![-1,1].includes(direction))return null;
    const index=r.children.findIndex(a=>a.id===id);
    return index>=0?r.children[index+direction]||null:null;
  }
  const COMPONENTS=Object.freeze([
    ['heading','Heading','h2','Section heading'],
    ['paragraph','Paragraph','p','Body text'],
    ['button','Button','button','Action button'],
    ['card','Card','article','Title and description'],
    ['container','Container','section','Nested content area'],
    ['grid','Grid','section','Two-column layout'],
    ['input','Input','label','Labelled text field'],
    ['list','List','ul','Two list items'],
    ['divider','Divider','hr','Horizontal separator'],
    ['badge','Badge','span','Status label']
  ].map(([id,label,tag,description])=>Object.freeze({id,label,tag,description})));
  const INSERT_TAGS=Object.freeze(['div','section','article','main','aside']);
  function componentById(id){return typeof id==='string'?COMPONENTS.find(c=>c.id===id)||null:null;}
  function validInsertion(group){
    return !!group&&validAnchor(group.parent)&&INSERT_TAGS.includes(group.parent.tag)&&
      Array.isArray(group.children)&&group.children.length<=63&&
      group.children.every(a=>validAnchor(a)&&a.revision===group.parent.revision&&a.id!==group.parent.id)&&
      new Set(group.children.map(a=>a.id)).size===group.children.length;
  }
  function validSnapshot(s) {
    return !!s && typeof s === 'object' && typeof s.tag === 'string' && s.tag.length <= 128 &&
      typeof s.selector === 'string' && s.selector.length <= 1024 &&
      Array.isArray(s.ancestors) && s.ancestors.length <= 24 &&
      s.ancestors.every(v=>typeof v === 'string' && v.length <= 256) &&
      !!s.rect && ['x','y','width','height'].every(k=>Number.isFinite(s.rect[k])) &&
      s.rect.width >= 0 && s.rect.height >= 0 && (s.source == null || validAnchor(s.source)) && (s.editableText == null || (typeof s.editableText === 'string' && s.editableText.length <= 1000)) && (s.inlineStyle == null || (typeof s.inlineStyle === 'string' && s.inlineStyle.length <= 8192)) && (s.styleEditable == null || typeof s.styleEditable === 'boolean') && (s.layoutAxes == null || validLayoutAxes(s.layoutAxes)) && (s.reorder == null || validReorder(s.reorder)) && (s.insertion == null || validInsertion(s.insertion)) && !!s.styles &&
      STYLE_KEYS.every(k=>typeof s.styles[k] === 'string' && s.styles[k].length <= 4096);
  }
  return Object.freeze({VERSION,STYLE_KEYS,EDITABLE_STYLES,normalizeStyle,LAYOUT_AXES,layoutProposal,validLayoutAxes,validToken,isEditorOrigin,envelope,matches,validAnchor,validReorder,reorderTarget,COMPONENTS,INSERT_TAGS,componentById,validInsertion,validSnapshot});
});
