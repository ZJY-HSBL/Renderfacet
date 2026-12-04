'use strict';
const vscode=acquireVsCodeApi(), P=window.RenderfacetProtocol;
const $=id=>document.getElementById(id);
const input=$('url'), frame=$('preview'), stage=$('stage'), status=$('status');
const devices=Array.from(document.querySelectorAll('[data-device]'));
const saved=vscode.getState() || {};
let device=['fluid','tablet','phone'].includes(saved.device)?saved.device:'fluid';
let current='', port, token, timer, connected=false, inspecting=false;
let anchor=null,boundLabel='',bindingRequest='',sourceRequest='',serial=0;
const requestId=()=>Date.now().toString(36)+'-'+(++serial).toString(36);
function sourceControls(){ $('reveal-source').disabled=!anchor||!boundLabel||!!sourceRequest; }
function selectDevice(value){
  device=value; stage.dataset.device=value;
  devices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.device===value)));
  vscode.setState({url:current||input.value,device}); reportSize();
}
function reportSize(){$('dimensions').textContent=frame.hidden?'':frame.clientWidth+' × '+frame.clientHeight;}
function send(type,payload){if(port && connected)port.postMessage(P.envelope(type,token,payload));}
function clearSelection(){
  $('selection').hidden=true; $('element').textContent=''; $('hierarchy').textContent='';
  $('bounds').textContent=''; $('styles').replaceChildren();
  anchor=null;sourceRequest='';$('source-status').textContent='No versioned source anchor';sourceControls();
}
function setControls(){
  $('inspect').disabled=!connected;
  $('inspect').setAttribute('aria-pressed',String(inspecting));
  $('preview-mode').setAttribute('aria-pressed',String(!inspecting));
  $('clear').disabled=!connected||!inspecting;
  $('connection').textContent=connected?'Lens connected':'Preview only';
}
function resetBridge(){
  clearTimeout(timer);
  if(port){send('disconnect');port.close();}
  port=undefined;token=undefined;connected=false;inspecting=false;
  clearSelection();setControls();
}
function display(s){
  if(!P.validSnapshot(s))return;
  const next=s.source||null;
  if(JSON.stringify(next)!==JSON.stringify(anchor)){
    anchor=next;sourceRequest='';
    $('source-status').textContent=anchor?'Anchor: '+anchor.id:'No unique versioned source anchor';
  }
  sourceControls();
  $('selection').hidden=false;
  $('element').textContent=s.tag+' · '+s.selector;
  $('hierarchy').textContent=s.ancestors.join(' › ');
  $('bounds').textContent=['x','y','width','height'].map(k=>k+': '+Math.round(s.rect[k]*10)/10+' px').join('  ·  ');
  const fragment=document.createDocumentFragment();
  for(const key of P.STYLE_KEYS){
    const name=document.createElement('dt'), value=document.createElement('dd');
    name.textContent=key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());value.textContent=s.styles[key];fragment.append(name,value);
  }
  $('styles').replaceChildren(fragment);
}
function connect(){
  resetBridge();
  if(!current || !frame.contentWindow)return;
  const origin=new URL(current).origin;
  token=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  const channel=new MessageChannel();port=channel.port1;
  const active=port;
  port.onmessage=e=>{
    if(port!==active || !P.matches(e.data,token,['ready','selection','cleared','mode']))return;
    const m=e.data;
    if(m.type==='ready'){
      clearTimeout(timer);connected=true;setControls();status.textContent='Runtime Lens connected · select Inspect to examine elements.';
    }else if(connected && m.type==='selection' && inspecting)display(m.payload);
    else if(connected && m.type==='cleared')clearSelection();
    else if(connected && m.type==='mode' && typeof m.payload?.inspecting==='boolean'){
      inspecting=m.payload.inspecting;setControls();if(!inspecting)clearSelection();
    }
  };
  port.start();
  frame.contentWindow.postMessage(P.envelope('connect',token),origin,[channel.port2]);
  timer=setTimeout(()=>{if(port===active && !connected){resetBridge();status.textContent='Preview only · no compatible development probe responded. Page rendering is not verified.';}},1800);
}
function navigate(value){vscode.postMessage({type:'navigate',url:value});}
$('navigation').addEventListener('submit',e=>{e.preventDefault();navigate(input.value);});
$('reload').addEventListener('click',()=>{if(current)navigate(current);});
$('inspect').addEventListener('click',()=>send('setMode',{inspecting:true}));
$('preview-mode').addEventListener('click',()=>send('setMode',{inspecting:false}));
$('clear').addEventListener('click',()=>send('clear'));
$('bind-source').addEventListener('click',()=>{
  bindingRequest=requestId();$('bind-source').disabled=true;
  vscode.postMessage({type:'bindSource',requestId:bindingRequest});
});
$('reveal-source').addEventListener('click',()=>{
  if(!anchor||!boundLabel||sourceRequest)return;
  sourceRequest=requestId();sourceControls();
  $('source-status').textContent='Resolving '+anchor.id+'…';
  vscode.postMessage({type:'revealSource',requestId:sourceRequest,anchor});
});
devices.forEach(b=>b.addEventListener('click',()=>selectDevice(b.dataset.device)));
window.addEventListener('message',e=>{
  // Runtime messages use an exclusive MessagePort. Never accept child frame messages as host navigation.
  if(e.source===frame.contentWindow || (e.source && e.source!==window && e.source!==window.parent))return;
  const m=e.data;
  if(!m || typeof m!=='object')return;
  if(m.type==='default'){if(!current)input.value=saved.url||m.url||'http://localhost:5173';}
  else if(m.type==='navigate'){
    try{
      const url=new URL(m.url);
      if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password)return;
      resetBridge();current=url.href;input.value=current;frame.hidden=false;$('empty').hidden=true;
      status.textContent='Opening '+current;frame.src=current;
      vscode.setState({url:current,device});reportSize();
    }catch{status.textContent='Invalid preview URL.';}
  }else if(m.type==='sourceBinding' && m.requestId===bindingRequest){
    bindingRequest='';$('bind-source').disabled=false;
    boundLabel=typeof m.label==='string'?m.label:'';
    sourceRequest='';
    $('source-binding').textContent=m.ok===false?String(m.message):boundLabel?'Source: '+boundLabel:'No HTML source bound';
    sourceControls();
  }else if(m.type==='sourceResult' && sourceRequest && m.requestId===sourceRequest){
    sourceRequest='';$('source-status').textContent=m.ok?String(m.label):String(m.message);
    sourceControls();
  }else if(m.type==='error')status.textContent=String(m.message);
});
frame.addEventListener('load',()=>{if(current){status.textContent='Connecting Runtime Lens…';connect();}});
window.addEventListener('pagehide',resetBridge);
new ResizeObserver(reportSize).observe(frame);
selectDevice(device);setControls();vscode.postMessage({type:'ready'});
