(() => {
  'use strict';
  const P = window.RenderfacetProtocol;
  if (!P || window.parent === window || window.__renderfacetLensInstalled) return;
  window.__renderfacetLensInstalled = true;
  let port, token, inspecting = false, selected = null, hovered = null, raf = 0, refresh = false;
  const overlays = new Set();
  let temporary=null;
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
      rect:{x:r.x,y:r.y,width:r.width,height:r.height},styles,source:sourceAnchor(el),editableText:sourceAnchor(el)?editableText(el):null,styleEditable:canStyle(el),inlineStyle:canStyle(el)?baseline(el):null};
  }
  function send(type,payload) { if(port) port.postMessage(P.envelope(type,token,payload)); }
  function schedule(update=false) {
    refresh ||= update;
    if(raf) return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      if(selected && !selected.isConnected) { choose(null); send('cleared'); }
      paint(hoverBox,hovered===selected?null:hovered); paint(selectionBox,selected);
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
  window.addEventListener('pointermove',e=>{ if(inspecting){hovered=elementOf(e);schedule();} },true);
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
      if(!P.matches(m,token,['setMode','clear','refresh','disconnect','tryStyle','resetStyle']))return;
      if(m.type==='setMode' && typeof m.payload?.inspecting==='boolean')setMode(m.payload.inspecting);
      else if(m.type==='clear')clear();
      else if(m.type==='refresh')schedule(true);
      else if(m.type==='tryStyle')tryStyle(m.payload);
      else if(m.type==='resetStyle'){resetStyle();send('styleResult',{ok:true,message:'Temporary preview cleared.'});}
      else if(m.type==='disconnect'){setMode(false);port.close();port=undefined;token=undefined;}
    };
    port.start(); send('ready',{capabilities:['inspect','computed-style','box-model','source-anchor','style-preview']});
  });
})();
