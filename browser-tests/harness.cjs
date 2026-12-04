'use strict';
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {html}=require('../src/webview-html');
const {revision,resolveHtml}=require('../src/source-graph');
const {planStylePatch}=require('../src/style-engine');
const {planTextPatch}=require('../src/patch-engine');
const {planReorder}=require('../src/reorder-engine');
const {planInsertion}=require('../src/component-atlas');
const root=path.resolve(__dirname,'..');
const theme=':root{--vscode-editor-background:#181818;--vscode-foreground:#ddd;--vscode-font-family:system-ui,sans-serif;--vscode-panel-border:#393939;--vscode-input-background:#242424;--vscode-input-foreground:#eee;--vscode-input-border:#414141;--vscode-button-secondaryBackground:#353535;--vscode-button-secondaryForeground:#fff;--vscode-focusBorder:#6496ff;--vscode-sideBar-background:#202020;}';
async function createHarness(){
  const original=await fs.readFile(path.join(root,'examples/index.html'),'utf8');
  let saved=original,document=original,origin;
  const requests=[];
  const routes={
    '/preview.js':['media/preview.js','text/javascript'],
    '/protocol.js':['media/protocol.js','text/javascript'],
    '/renderfacet/protocol.js':['media/protocol.js','text/javascript'],
    '/renderfacet/lens.js':['runtime/lens.js','text/javascript'],
    '/logo.svg':['media/logo.svg','image/svg+xml'],
    '/preview.css':['media/preview.css','text/css']
  };
  const server=http.createServer(async(req,res)=>{
    try{
      let body,type;
      if(req.url==='/editor'){
        body=html("'self'",'rf-browser-test-nonce','/preview.js','/preview.css','/logo.svg','/protocol.js');type='text/html';
      }else if(req.url==='/demo'){
        body=saved.replace('</head>','<meta name="renderfacet-revision" content="'+revision(saved)+'"></head>');type='text/html';
      }else if(req.url==='/plain'){
        body='<!doctype html><html><body><h1>Uninstrumented page</h1></body></html>';type='text/html';
      }else if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
      else if(Object.hasOwn(routes,req.url)){
        const [file,mime]=routes[req.url];body=await fs.readFile(path.join(root,file),'utf8');type=mime;
        if(req.url==='/preview.css')body=theme+'\n'+body;
      }else{res.writeHead(404);res.end();return;}
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});res.end(body);
    }catch{res.writeHead(500);res.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  origin='http://127.0.0.1:'+server.address().port;
  async function handle(m){
    requests.push(structuredClone(m));
    if(m.type==='ready')return {type:'default',url:origin+'/demo'};
    if(m.type==='navigate'){
      if(![origin+'/demo',origin+'/plain'].includes(m.url))return {type:'error',message:'Test fixture URL refused.'};
      return {type:'navigate',url:m.url};
    }
    if(m.type==='bindSource')return {type:'sourceBinding',requestId:m.requestId,label:'examples/index.html'};
    if(m.type==='revealSource'){
      const r=resolveHtml(document,m.anchor);
      return {type:'sourceResult',requestId:m.requestId,ok:r.ok,label:r.ok?'examples/index.html:'+r.start:'',message:r.reason};
    }
    let p;
    if(m.type==='editStyle')p=planStylePatch(document,m.anchor,m.runtimeInline,m.property,m.value);
    else if(m.type==='editText')p=planTextPatch(document,m.anchor,m.runtimeText,'Edited in browser test.');
    else if(m.type==='reorder')p=planReorder(document,m.anchor,m.group,m.direction);
    else if(m.type==='insertComponent')p=planInsertion(document,m.group,m.component);
    else throw Error('Unexpected host message: '+m.type);
    if(p.ok){
      document=document.slice(0,p.start)+p.replacement+document.slice(p.end);
      if(revision(document)!==p.afterRevision)throw Error('Patch revision mismatch');
    }
    return {type:'patchResult',requestId:m.requestId,ok:p.ok,message:p.ok?'Fixture source changed. Save to refresh.':p.reason};
  }
  return {origin,requests,source:()=>document,original,reset(){saved=document=original;requests.length=0;},
    async open(page){
      await page.exposeBinding('__rfTestHost',({frame},m)=>{
        if(frame!==page.mainFrame())throw Error('Only the test editor may send host messages');
        return handle(m);
      });
      await page.addInitScript(()=>{
        if(window.top!==window)return;
        let state;
        window.acquireVsCodeApi=()=>({getState:()=>state,setState:v=>{state=v;},
          postMessage:m=>{void window.__rfTestHost(m).then(reply=>window.postMessage(reply,location.origin));}});
      });
      await page.goto(origin+'/editor');
    },
    async save(page){saved=document;await page.evaluate(()=>window.postMessage({type:'boundSourceSaved'},location.origin));},
    async close(){await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
  };
}
module.exports={createHarness};
