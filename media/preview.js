'use strict';
const vscode=acquireVsCodeApi(), P=window.RenderfacetProtocol;
const $=id=>document.getElementById(id);
const input=$('url'), frame=$('preview'), stage=$('stage'), status=$('status');
const devices=Array.from(document.querySelectorAll('[data-device]'));
const saved=vscode.getState() || {};
let device=['fluid','tablet','phone'].includes(saved.device)?saved.device:'fluid';
let current='', port, token, timer, connected=false, inspecting=false;
let anchor=null,boundLabel='',bindingRequest='',sourceRequest='',patchRequest='',runtimeText=null,serial=0,stale=false;
let inlineStyle=null,styleEditable=false,styleCapability=false,layoutCapability=false,layoutAxes=[];
let reorderCapability=false,reorderGroup=null,reorderProposal=null;
let atlasCapability=false,insertionGroup=null,componentId='';
const atlasButtons=[];
for(const c of P.COMPONENTS){const b=document.createElement('button');b.type='button';b.textContent=c.label;b.title=c.description;b.dataset.component=c.id;b.setAttribute('aria-pressed','false');b.disabled=true;$('atlas-catalog').append(b);atlasButtons.push(b);}
const layoutButtons=Array.from(document.querySelectorAll('[data-axis]'));
for(const property of P.EDITABLE_STYLES){const option=document.createElement('option');option.value=property;option.textContent=property;$('style-property').append(option);}
const requestId=()=>Date.now().toString(36)+'-'+(++serial).toString(36);
function sourceControls(){
  const busy=!!sourceRequest||!!patchRequest||!!bindingRequest;
  $('reveal-source').disabled=!anchor||!boundLabel||busy||stale;
  $('edit-text').disabled=!anchor||!boundLabel||runtimeText===null||busy||stale;
  $('bind-source').disabled=!!bindingRequest||!!patchRequest;
  const valid=P.normalizeStyle($('style-property').value,$('style-value').value)!==null;
  const available=!!anchor&&styleEditable&&styleCapability&&connected&&inspecting&&!busy&&!stale;
  $('style-preview').disabled=!available||!valid;
  $('style-reset').disabled=!connected||!styleCapability||!inspecting;
  $('style-apply').disabled=!available||!valid||!boundLabel;
  const canReorder=!!anchor&&connected&&inspecting&&reorderCapability&&!!reorderGroup&&!busy&&!stale;
  $('reorder-prev').disabled=!canReorder||!P.reorderTarget(reorderGroup,anchor?.id,-1);
  $('reorder-next').disabled=!canReorder||!P.reorderTarget(reorderGroup,anchor?.id,1);
  $('reorder-apply').disabled=!canReorder||!boundLabel||!reorderProposal;
  $('reorder-cancel').disabled=!reorderProposal;
  const canInsert=!!anchor&&connected&&inspecting&&atlasCapability&&!!insertionGroup&&!!boundLabel&&!busy&&!stale;
  for(const button of atlasButtons){button.disabled=!canInsert;button.setAttribute('aria-pressed',String(button.dataset.component===componentId));}
  $('atlas-apply').disabled=!canInsert||!P.componentById(componentId);
  for(const button of layoutButtons)button.disabled=!available||!layoutCapability||!layoutAxes.includes(button.dataset.axis);
}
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
  anchor=null;insertionGroup=null;componentId='';$('atlas-status').textContent='Select an opted-in container.';$('atlas-description').textContent='';reorderGroup=null;reorderProposal=null;$('reorder-status').textContent='Select an element in an opted-in Flex/Grid container.';runtimeText=null;inlineStyle=null;styleEditable=false;layoutAxes=[];$('layout-status').textContent='Select a supported element.';sourceRequest='';$('style-value').value='';$('style-status').textContent='Select a supported element.';$('source-status').textContent='No versioned source anchor';sourceControls();
}
function setControls(){
  $('inspect').disabled=!connected;
  $('inspect').setAttribute('aria-pressed',String(inspecting));
  $('preview-mode').setAttribute('aria-pressed',String(!inspecting));
  $('clear').disabled=!connected||!inspecting;
  $('connection').textContent=connected?'Lens connected':'Preview only';
  sourceControls();
}
function resetBridge(){
  clearTimeout(timer);
  if(port){send('disconnect');port.close();}
  port=undefined;token=undefined;connected=false;inspecting=false;styleCapability=false;layoutCapability=false;reorderCapability=false;atlasCapability=false;
  clearSelection();setControls();
}
function display(s){
  if(!P.validSnapshot(s))return;
  const next=s.source||null;
  const insertion=P.validInsertion(s.insertion)?s.insertion:null;
  if(JSON.stringify(insertion)!==JSON.stringify(insertionGroup)||JSON.stringify(next)!==JSON.stringify(anchor)){componentId='';$('atlas-description').textContent='';}
  insertionGroup=insertion;
  $('atlas-status').textContent=insertion?'Append to '+insertion.parent.id+' · '+insertion.children.length+' existing children.':'No eligible opted-in insertion container.';
  const group=P.validReorder(s.reorder)?s.reorder:null;
  if(JSON.stringify(group)!==JSON.stringify(reorderGroup)||JSON.stringify(next)!==JSON.stringify(anchor))reorderProposal=null;
  reorderGroup=group;
  if(!reorderProposal)$('reorder-status').textContent=group?'Source order: '+group.children.map(a=>a.id).join(' → '):'No eligible static Flex/Grid sibling group.';
  runtimeText=typeof s.editableText==='string'?s.editableText:null;
  inlineStyle=typeof s.inlineStyle==='string'?s.inlineStyle:null;
  styleEditable=s.styleEditable===true&&Object.prototype.hasOwnProperty.call(s,'inlineStyle');
  layoutAxes=P.validLayoutAxes(s.layoutAxes)?s.layoutAxes:[];
  $('layout-status').textContent=layoutAxes.length?'Available: '+layoutAxes.join(', ')+' · drag handles or use one-step buttons. Shift-drag snaps to 8 px.':'No independent layout axes. Flex/Grid or other complex layouts require semantic editing.';
  if(JSON.stringify(next)!==JSON.stringify(anchor)){
    anchor=next;sourceRequest='';$('style-value').value='';$('style-status').textContent='Enter a simple CSS value.';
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
    if(port!==active || !P.matches(e.data,token,['ready','selection','cleared','mode','styleResult','layoutProposal','reorderProposal']))return;
    const m=e.data;
    if(m.type==='ready'){
      clearTimeout(timer);connected=true;styleCapability=Array.isArray(m.payload?.capabilities)&&m.payload.capabilities.includes('style-preview');layoutCapability=styleCapability&&m.payload.capabilities.includes('layout-axes');reorderCapability=Array.isArray(m.payload?.capabilities)&&m.payload.capabilities.includes('sibling-reorder');atlasCapability=Array.isArray(m.payload?.capabilities)&&m.payload.capabilities.includes('component-insert');setControls();status.textContent='Runtime Lens connected · select Inspect to examine elements.';
    }else if(connected && m.type==='selection' && inspecting)display(m.payload);
    else if(connected && m.type==='cleared')clearSelection();
    else if(connected && m.type==='styleResult' && typeof m.payload?.message==='string')$('style-status').textContent=m.payload.message.slice(0,300);
    else if(connected&&inspecting&&reorderCapability&&m.type==='reorderProposal'){
      const p=m.payload;
      if(anchor&&P.validAnchor(p?.anchor)&&JSON.stringify(p.anchor)===JSON.stringify(anchor)&&
        P.validReorder(p.group)&&JSON.stringify(p.group)===JSON.stringify(reorderGroup)&&
        P.reorderTarget(p.group,anchor.id,p.direction)&&!patchRequest&&!stale){
        reorderProposal=p;
        const ids=p.group.children.map(a=>a.id),i=ids.indexOf(anchor.id),j=i+p.direction;
        [ids[i],ids[j]]=[ids[j],ids[i]];
        $('reorder-editor').open=true;$('reorder-status').textContent='Proposed source order: '+ids.join(' → ');sourceControls();
      }
    }
    else if(connected && inspecting && layoutCapability && m.type==='layoutProposal'){
      const p=m.payload;
      if(anchor&&P.validAnchor(p?.anchor)&&anchor.id===p.anchor.id&&anchor.tag===p.anchor.tag&&anchor.revision===p.anchor.revision&&
         p.runtimeInline===inlineStyle&&P.LAYOUT_AXES.includes(p.property)&&P.normalizeStyle(p.property,p.value)!==null&&!patchRequest&&!stale){
        $('style-property').value=p.property;$('style-value').value=p.value;
        $('style-editor').open=true;$('style-status').textContent='Layout proposal: '+p.property+': '+p.value+' · Apply to source or Reset.';
        sourceControls();
      }
    }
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
  if(patchRequest||bindingRequest)return;
  bindingRequest=requestId();sourceControls();
  vscode.postMessage({type:'bindSource',requestId:bindingRequest});
});
$('reveal-source').addEventListener('click',()=>{
  if(!anchor||!boundLabel||sourceRequest||patchRequest||bindingRequest||stale)return;
  sourceRequest=requestId();sourceControls();
  $('source-status').textContent='Resolving '+anchor.id+'…';
  vscode.postMessage({type:'revealSource',requestId:sourceRequest,anchor});
});
$('edit-text').addEventListener('click',()=>{
  if(!anchor||!boundLabel||runtimeText===null||patchRequest||sourceRequest||bindingRequest||stale)return;
  patchRequest=requestId();sourceControls();
  vscode.postMessage({type:'editText',requestId:patchRequest,anchor,runtimeText});
});
$('style-property').addEventListener('change',()=>{$('style-value').value='';send('resetStyle');sourceControls();});
$('style-value').addEventListener('input',sourceControls);
function stylePayload(){return {anchor,runtimeInline:inlineStyle,property:$('style-property').value,value:$('style-value').value};}
$('style-preview').addEventListener('click',()=>{if(!$('style-preview').disabled)send('tryStyle',stylePayload());});
$('style-reset').addEventListener('click',()=>send('resetStyle'));
$('style-apply').addEventListener('click',()=>{
  if($('style-apply').disabled)return;
  const payload=stylePayload();send('resetStyle');
  patchRequest=requestId();sourceControls();
  vscode.postMessage({type:'editStyle',requestId:patchRequest,...payload});
});
for(const button of layoutButtons)button.addEventListener('click',()=>{
  if(button.disabled)return;
  const snap=Number($('layout-step').value);
  send('layoutNudge',{anchor,runtimeInline:inlineStyle,axis:button.dataset.axis,snap,delta:Number(button.dataset.sign)*snap});
});
for(const [id,direction] of [['reorder-prev',-1],['reorder-next',1]]){
  $(id).addEventListener('click',()=>{if(!$(id).disabled){reorderProposal=null;sourceControls();send('reorderRequest',{anchor,direction});}});
}
$('reorder-cancel').addEventListener('click',()=>{reorderProposal=null;$('reorder-status').textContent='Reorder cancelled.';sourceControls();});
$('reorder-apply').addEventListener('click',()=>{
  if($('reorder-apply').disabled)return;
  const proposal=reorderProposal;reorderProposal=null;patchRequest=requestId();sourceControls();
  vscode.postMessage({type:'reorder',requestId:patchRequest,...proposal});
});
for(const button of atlasButtons)button.addEventListener('click',()=>{
  if(button.disabled)return;
  componentId=button.dataset.component;
  const c=P.componentById(componentId);
  $('atlas-description').textContent=c.description+' · <'+c.tag+'> · appended as last child.';
  sourceControls();
});
$('atlas-apply').addEventListener('click',()=>{
  if($('atlas-apply').disabled)return;
  const group=insertionGroup,component=componentId;
  send('resetStyle');reorderProposal=null;patchRequest=requestId();sourceControls();
  vscode.postMessage({type:'insertComponent',requestId:patchRequest,anchor,group,component});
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
      resetBridge();stale=false;current=url.href;input.value=current;frame.hidden=false;$('empty').hidden=true;
      status.textContent='Opening '+current;frame.src=current;
      vscode.setState({url:current,device});reportSize();
    }catch{status.textContent='Invalid preview URL.';}
  }else if(m.type==='patchResult' && patchRequest && m.requestId===patchRequest){
    patchRequest='';if(m.ok)stale=true;
    status.textContent=String(m.message);sourceControls();
  }else if(m.type==='boundSourceSaved'){
    if(current&&!patchRequest){status.textContent='Source saved · refreshing preview.';navigate(current);}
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
