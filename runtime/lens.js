(() => {
  'use strict';
  const P = window.RenderfacetProtocol;
  if (!P || window.parent === window || window.__renderfacetLensInstalled) return;
  window.__renderfacetLensInstalled = true;
  let port, token, inspecting = false, selected = null, hovered = null, raf = 0, refresh = false;
  const overlays = new Set();
  let temporary=null, gesture=null;
  const handles=new Map();
  const styleTags=/^(main|section|article|header|footer|nav|aside|div|span|p|h[1-6]|a|button|label|li|ul|ol|strong|em|small|img|figure|figcaption)$/;
  function overlay(color) {
    const node = document.createElement('div');
    node.setAttribute('aria-hidden','true');
    node.setAttribute('data-renderfacet-overlay','');
    Object.assign(node.style,{position:'fixed',pointerEvents:'none',zIndex:'2147483647',boxSizing:'border-box',border:'2px solid '+color,display:'none',background:'transparent',margin:'0',padding:'0'});
    document.documentElement.appendChild(node);
    overlays.add(node);
    return node;
  }
  const hoverBox = overlay('#93c5fd'), selectionBox = overlay('#2563eb');
  for(const axis of P.LAYOUT_AXES){
    const h=document.createElement('div');
    h.setAttribute('aria-hidden','true');h.setAttribute('data-renderfacet-overlay','');
    h.title=axis==='left'?'Move horizontally':axis==='top'?'Move vertically':'Resize '+axis;
    Object.assign(h.style,{position:'fixed',zIndex:'2147483647',display:'none',width:'12px',height:'12px',
      boxSizing:'border-box',border:'2px solid #2563eb',background:'#fff',borderRadius:axis==='left'||axis==='top'?'50%':'2px',
      cursor:axis==='left'?'ew-resize':axis==='top'?'ns-resize':axis==='width'?'ew-resize':'ns-resize',
      pointerEvents:'auto',touchAction:'none',userSelect:'none'});
    document.documentElement.appendChild(h);overlays.add(h);handles.set(axis,h);
  }
  function pixel(value){
    const m=/^(-?(?:\d+(?:\.\d+)?|\.\d+))px$/.exec(value);
    return m&&Number.isFinite(Number(m[1]))?Number(m[1]):null;
  }
  function layoutBases(el){
    const result={};
    if(!el||!canStyle(el)||!sourceAnchor(el)||!el.parentElement)return result;
    // Axis deltas are viewport CSS pixels. Reject transformed/zoomed ancestry,
    // vertical writing modes and layout contexts whose sizes are not independent.
    for(let n=el;n;n=n.parentElement){
      const s=getComputedStyle(n);
      if(s.transform!=='none'||(s.translate&&s.translate!=='none')||
         (s.rotate&&s.rotate!=='none')||(s.scale&&s.scale!=='none')||
         (s.zoom&&s.zoom!=='1'&&s.zoom!=='normal')||
         s.writingMode!=='horizontal-tb')return result;
    }
    const s=getComputedStyle(el), p=getComputedStyle(el.parentElement);
    if(/flex|grid|table/.test(p.display)||p.display==='contents'||
      !['block','inline-block','flow-root'].includes(s.display)||
      !['static','relative'].includes(s.position)||s.direction!=='ltr')return result;
    for(const a of ['width','height']){
      const v=pixel(s[a]);if(v!==null&&v>=1&&v<=10000)result[a]=v;
    }
    // Offsets are allowed only when the source-side inline declaration already
    // establishes relative positioning and the opposite side is auto.
    if(s.position==='relative'&&el.style.position==='relative'){
      for(const [a,opposite] of [['left','right'],['top','bottom']]){
        const v=pixel(s[a]);
        if(s[opposite]==='auto'&&v!==null&&Math.abs(v)<=10000)result[a]=v;
      }
    }
    return result;
  }
  function paintHandles(el){
    const axes=gesture?gesture.bases:layoutBases(el);
    const r=el?.getBoundingClientRect();
    const positions=r?{left:[r.left-6,r.top+r.height/2-6],top:[r.left+r.width/2-6,r.top-6],
      width:[r.right-6,r.top+r.height/2-6],height:[r.left+r.width/2-6,r.bottom-6]}:{};
    for(const [axis,h] of handles){
      const pos=positions[axis];
      if(!inspecting||!el?.isConnected||!pos||!Object.prototype.hasOwnProperty.call(axes,axis)){
        h.style.display='none';continue;
      }
      Object.assign(h.style,{display:'block',left:pos[0]+'px',top:pos[1]+'px'});
    }
  }
  function paint(box,el) {
    if (!inspecting || !el || !el.isConnected) { box.style.display='none'; return; }
    const r=el.getBoundingClientRect();
    Object.assign(box.style,{display:'block',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  }
  function label(el) {
    return ((el.localName || 'element')+(el.id?'#'+CSS.escape(el.id):'')+
      Array.from(el.classList || []).slice(0,3).map(c=>'.'+CSS.escape(c)).join('')).slice(0,256);
  }
  function sourceAnchor(el) {
    const id=el.getAttribute('data-renderfacet-id');
    const revisions=document.querySelectorAll('meta[name="renderfacet-revision"]');
    const anchor={id,tag:el.localName,revision:revisions.length===1?revisions[0].content:null};
    if(!P.validAnchor(anchor))return null;
    // Reject duplicated live identifiers (e.g. repeated template instances).
    if(document.querySelectorAll('[data-renderfacet-id="'+CSS.escape(id)+'"]').length!==1)return null;
    return anchor;
  }
  function editableText(el){
    if(!/^(h[1-6]|p|span|div|a|button|label|li|strong|em|small|b|i|td|th|article|header|footer)$/.test(el.localName)||
      el.isContentEditable||el.childNodes.length!==1||el.firstChild.nodeType!==Node.TEXT_NODE)return null;
    const value=el.firstChild.nodeValue;
    return typeof value==='string'&&value.length<=1000&&!/[\r\n\u0000-\u001f\u007f]/.test(value)?value:null;
  }
  function canStyle(el){
    return el instanceof HTMLElement && styleTags.test(el.localName)&&!el.isContentEditable&&
      !el.closest('[contenteditable],template,script,style,noscript,textarea,select,option')&&
      (el.getAttribute('style')||'').length<=8192;
  }
  function baseline(el){
    return temporary?.el===el&&el.getAttribute('style')===temporary.applied?temporary.before:el.getAttribute('style');
  }
  function resetStyle(){
    gesture=null;
    if(!temporary)return;
    const t=temporary;temporary=null;
    // Never overwrite an app's concurrent style change.
    if(t.el.getAttribute('style')===t.applied){
      if(t.before===null)t.el.removeAttribute('style');else t.el.setAttribute('style',t.before);
    }
    schedule(true);
  }
  function tryStyle(payload){
    const value=P.normalizeStyle(payload?.property,payload?.value);
    const current=selected&&sourceAnchor(selected);
    if(!inspecting||!selected||!canStyle(selected)||!current||!P.validAnchor(payload?.anchor)||
      current.id!==payload.anchor.id||current.tag!==payload.anchor.tag||current.revision!==payload.anchor.revision||value===null||
      !CSS.supports(payload.property,value)){send('styleResult',{ok:false,message:'Preview rejected: unsupported or stale element/value.'});return;}
    resetStyle();
    const el=selected, before=el.getAttribute('style');
    if(before!==payload.runtimeInline){send('styleResult',{ok:false,message:'Inline style changed; select again.'});return;}
    el.style.setProperty(payload.property,value);
    temporary={el,before,applied:el.getAttribute('style')};
    schedule(true);
    send('styleResult',{ok:true,message:'Temporary preview only. Apply to source or reset.'});
  }
  function sameAnchor(a,b){
    return !!a&&P.validAnchor(b)&&a.id===b.id&&a.tag===b.tag&&a.revision===b.revision;
  }
  function beginLayout(axis,snap,expected){
    if(!inspecting||!selected||!P.LAYOUT_AXES.includes(axis)||![1,4,8,16].includes(snap))return null;
    const a=sourceAnchor(selected);
    if(!a||(expected&&!sameAnchor(a,expected.anchor)))return null;
    resetStyle();
    const el=selected,before=el.getAttribute('style'),bases=layoutBases(el);
    if(expected&&expected.runtimeInline!==before)return null;
    if(!Object.prototype.hasOwnProperty.call(bases,axis))return null;
    return {el,anchor:a,before,bases,axis,snap,base:bases[axis],applied:before,proposal:null};
  }
  function updateLayout(g,delta){
    if(!g.el.isConnected||selected!==g.el||!sameAnchor(sourceAnchor(g.el),g.anchor)||
       g.el.getAttribute('style')!==g.applied){
      resetStyle();return false;
    }
    const proposal=P.layoutProposal(g.axis,g.base,delta,g.snap);
    if(!proposal){
      if(g.el.getAttribute('style')!==g.before){
        if(g.before===null)g.el.removeAttribute('style');else g.el.setAttribute('style',g.before);
      }
      temporary=null;g.applied=g.before;g.proposal=null;schedule(true);return true;
    }
    if(!CSS.supports(proposal.property,proposal.value))return false;
    g.el.style.setProperty(proposal.property,proposal.value);
    g.applied=g.el.getAttribute('style');g.proposal=proposal;
    temporary={el:g.el,before:g.before,applied:g.applied};schedule(true);return true;
  }
  function emitLayout(g){
    if(!g.proposal||selected!==g.el||g.el.getAttribute('style')!==g.applied)return;
    send('layoutProposal',{anchor:g.anchor,runtimeInline:g.before,...g.proposal});
  }
  function nudge(payload){
    const g=beginLayout(payload?.axis,payload?.snap,payload);
    if(!g||typeof payload?.delta!=='number'||Math.abs(payload.delta)>1000||
       !updateLayout(g,payload.delta)||!g.proposal){
      send('styleResult',{ok:false,message:'Layout adjustment unavailable or unchanged.'});return;
    }
    emitLayout(g);
  }
  for(const [axis,h] of handles){
    h.addEventListener('pointerdown',e=>{
      if(e.button!==0||gesture)return;
      const g=beginLayout(axis,e.shiftKey?8:1);
      if(!g)return;
      suppress(e);
      g.pointer=e.pointerId;g.startX=e.clientX;g.startY=e.clientY;
      gesture=g;
      try{h.setPointerCapture(e.pointerId);}catch{resetStyle();return;}
    });
    h.addEventListener('lostpointercapture',e=>{if(gesture?.pointer===e.pointerId)resetStyle();});
  }
  window.addEventListener('pointermove',e=>{
    const g=gesture;
    if(!g||e.pointerId!==g.pointer)return;
    suppress(e);
    const delta=g.axis==='left'||g.axis==='width'?e.clientX-g.startX:e.clientY-g.startY;
    if(!updateLayout(g,delta))resetStyle();
  },true);
  window.addEventListener('pointerup',e=>{
    const g=gesture;
    if(!g||e.pointerId!==g.pointer)return;
    suppress(e);
    const delta=g.axis==='left'||g.axis==='width'?e.clientX-g.startX:e.clientY-g.startY;
    if(updateLayout(g,delta)){gesture=null;emitLayout(g);}
    else resetStyle();
  },true);
  window.addEventListener('pointercancel',e=>{if(gesture?.pointer===e.pointerId)resetStyle();},true);
  function reorderGroup(el){
    const parent=el?.parentElement;
    if(!parent||parent.getAttribute('data-renderfacet-reorder')!=='true'||!sourceAnchor(parent))return null;
    const ps=getComputedStyle(parent);
    if(!['flex','inline-flex','grid','inline-grid'].includes(ps.display)||ps.direction!=='ltr'||ps.writingMode!=='horizontal-tb'||
      (ps.display.includes('flex')&&ps.flexDirection.endsWith('reverse'))||
      (ps.display.includes('grid')&&ps.gridAutoFlow.includes('dense')))return null;
    if(Array.from(parent.childNodes).some(n=>n.nodeType!==Node.ELEMENT_NODE&&
      !(n.nodeType===Node.TEXT_NODE&&/^\s*$/.test(n.nodeValue))))return null;
    const children=Array.from(parent.children);
    if(children.length<2||children.length>64)return null;
    const anchors=[];
    for(const child of children){
      const a=sourceAnchor(child),s=getComputedStyle(child);
      if(!a||s.order!=='0'||s.display==='none'||s.display==='contents'||!['static','relative'].includes(s.position)||
        (ps.display.includes('grid')&&['gridRowStart','gridRowEnd','gridColumnStart','gridColumnEnd'].some(k=>s[k]!=='auto')))return null;
      anchors.push(a);
    }
    const group={parent:sourceAnchor(parent),children:anchors};
    return P.validReorder(group)?group:null;
  }
  function requestReorder(payload){
    if(!inspecting||!selected||gesture||!sameAnchor(sourceAnchor(selected),payload?.anchor))return;
    resetStyle();
    const group=reorderGroup(selected);
    if(!group||!P.reorderTarget(group,payload.anchor.id,payload.direction)){
      send('styleResult',{ok:false,message:'Adjacent reorder unavailable in this layout.'});return;
    }
    send('reorderProposal',{anchor:sourceAnchor(selected),group,direction:payload.direction});
  }
  function insertionGroup(el){
    if(!el||el.namespaceURI!=='http://www.w3.org/1999/xhtml'||!P.INSERT_TAGS.includes(el.localName)||
       el.getAttribute('data-renderfacet-insert')!=='true'||el.isContentEditable||
       el.closest('[contenteditable],template,form,button,label,a,select,textarea,p,ul,ol,table,dl,figure'))return null;
    const parent=sourceAnchor(el);
    if(!parent||el.children.length>63)return null;
    if(Array.from(el.childNodes).some(n=>n.nodeType!==Node.ELEMENT_NODE&&
      !(n.nodeType===Node.TEXT_NODE&&/^\s*$/.test(n.nodeValue))))return null;
    const children=[];
    for(const child of el.children){
      if(child.namespaceURI!=='http://www.w3.org/1999/xhtml'||/^(template|script|style|noscript|iframe|object|embed|link|meta|base)$/.test(child.localName))return null;
      const a=sourceAnchor(child);if(!a)return null;children.push(a);
    }
    const group={parent,children};
    return P.validInsertion(group)?group:null;
  }
  function snapshot(el) {
    const ancestors=[], segments=[];
    let node=el;
    while(node && ancestors.length<24) {
      ancestors.unshift(label(node));
      let index=1, prev=node.previousElementSibling;
      while(prev) { if(prev.localName===node.localName) index++; prev=prev.previousElementSibling; }
      segments.unshift(CSS.escape(node.localName || 'element')+':nth-of-type('+index+')');
      node=node.parentElement;
    }
    const r=el.getBoundingClientRect(), computed=getComputedStyle(el), styles={};
    for(const key of P.STYLE_KEYS) styles[key]=String(computed[key] || '').slice(0,4096);
    return {tag:(el.localName || 'element').slice(0,128),selector:segments.join(' > ').slice(0,1024),ancestors,
      rect:{x:r.x,y:r.y,width:r.width,height:r.height},styles,source:sourceAnchor(el),editableText:sourceAnchor(el)?editableText(el):null,styleEditable:canStyle(el),inlineStyle:canStyle(el)?baseline(el):null,layoutAxes:Object.keys(gesture?.el===el?gesture.bases:layoutBases(el)),reorder:reorderGroup(el),insertion:insertionGroup(el)};
  }
  function send(type,payload) { if(port) port.postMessage(P.envelope(type,token,payload)); }
  function schedule(update=false) {
    refresh ||= update;
    if(raf) return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      if(selected && !selected.isConnected) { choose(null); send('cleared'); }
      paint(hoverBox,hovered===selected?null:hovered); paint(selectionBox,selected); paintHandles(selected);
      if(refresh && inspecting && selected) send('selection',snapshot(selected));
      refresh=false;
    });
  }
  const sizes=new ResizeObserver(()=>schedule(true));
  sizes.observe(document.documentElement);
  function choose(el) {
    if(el!==selected)resetStyle();
    if(selected) sizes.unobserve(selected);
    selected=el;
    if(selected) sizes.observe(selected);
  }
  function clear() { choose(null); hovered=null; schedule(); send('cleared'); }
  function setMode(enabled) { inspecting=enabled; if(!enabled) clear(); schedule(); send('mode',{inspecting}); }
  function elementOf(e) {
    const el=e.target;
    return el instanceof Element && !overlays.has(el)?el:null;
  }
  function suppress(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  window.addEventListener('pointermove',e=>{ if(inspecting&&!gesture){hovered=elementOf(e);schedule();} },true);
  document.addEventListener('pointerleave',()=>{hovered=null;schedule();});
  // Best-effort event isolation; this does not sandbox application code.
  for(const name of ['pointerdown','pointerup','mousedown','mouseup','dblclick','contextmenu']) {
    window.addEventListener(name,e=>{if(inspecting && elementOf(e)) suppress(e);},true);
  }
  window.addEventListener('click',e=>{
    if(!inspecting) return;
    const el=elementOf(e); if(!el)return;
    suppress(e); choose(el); hovered=null; send('selection',snapshot(el)); schedule();
  },true);
  window.addEventListener('keydown',e=>{if(inspecting && e.key==='Escape'){suppress(e);clear();}},true);
  window.addEventListener('pagehide',resetStyle);
  window.addEventListener('resize',()=>schedule(true));
  window.addEventListener('scroll',()=>schedule(true),true);
  new MutationObserver(records=>{
    if(inspecting && records.some(r=>!overlays.has(r.target))) schedule(true);
  }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
  window.addEventListener('message',e=>{
    const m=e.data;
    if(e.source!==window.parent || !P.isEditorOrigin(e.origin,location.origin) || !m ||
      !P.validToken(m.token) || !P.matches(m,m.token,['connect']) || e.ports.length!==1) return;
    resetStyle();
    if(port)port.close();
    port=e.ports[0]; token=m.token; inspecting=false; choose(null); hovered=null; schedule();
    port.onmessage=e=>{
      const m=e.data;
      if(!P.matches(m,token,['setMode','clear','refresh','disconnect','tryStyle','resetStyle','layoutNudge','reorderRequest']))return;
      if(m.type==='setMode' && typeof m.payload?.inspecting==='boolean')setMode(m.payload.inspecting);
      else if(m.type==='clear')clear();
      else if(m.type==='refresh')schedule(true);
      else if(m.type==='tryStyle')tryStyle(m.payload);
      else if(m.type==='layoutNudge')nudge(m.payload);
      else if(m.type==='reorderRequest')requestReorder(m.payload);
      else if(m.type==='resetStyle'){resetStyle();send('styleResult',{ok:true,message:'Temporary preview cleared.'});}
      else if(m.type==='disconnect'){setMode(false);port.close();port=undefined;token=undefined;}
    };
    port.start(); send('ready',{capabilities:['inspect','computed-style','box-model','source-anchor','style-preview','layout-axes','sibling-reorder','component-insert']});
  });
})();
