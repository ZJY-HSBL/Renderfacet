'use strict';
const vscode=require('vscode');
const fs=require('node:fs/promises');
const path=require('node:path');
const {isWithin,resolveHtml,validAnchor}=require('./source-graph');
const reasons={
  'invalid-anchor':'No valid versioned source anchor.',
  'stale-source':'Source differs from the running page. Save and reload the preview.',
  'ambiguous-anchor':'More than one source element has this identifier.',
  'missing-anchor':'The bound source file does not contain this identifier.',
  'tag-mismatch':'Runtime element and source tag do not match.',
  'no-source-range':'No explicit source range exists for this element.'
};
async function validateFile(uri){
  if(!vscode.workspace.isTrusted || !uri || uri.scheme!=='file')throw Error('Select a local HTML file in a trusted workspace.');
  if(!/\.html?$/i.test(uri.fsPath))throw Error('Only .html and .htm source files are supported.');
  const real=await fs.realpath(uri.fsPath);
  const roots=(vscode.workspace.workspaceFolders||[]).filter(f=>f.uri.scheme==='file');
  let allowed=false;
  for(const root of roots){
    const realRoot=await fs.realpath(root.uri.fsPath);
    if(isWithin(realRoot,real)){allowed=true;break;}
  }
  if(!allowed)throw Error('Source file must resolve inside an open local workspace.');
  if(!/\.html?$/i.test(real))throw Error('Resolved source must be an HTML file.');
  const stat=await fs.stat(real);
  if(!stat.isFile() || stat.size>2*1024*1024)throw Error('Select a regular HTML file no larger than 2 MiB.');
  return vscode.Uri.file(real);
}
function createSourceController(view){
  let bound, generation=0, disposed=false;
  const reply=(type,requestId,payload)=>{if(!disposed)return view.webview.postMessage({type,requestId,...payload});};
  return {
    dispose(){disposed=true;generation++;},
    async handle(msg){
      if(!['bindSource','revealSource'].includes(msg.type))return false;
      const requestId=msg.requestId;
      if(typeof requestId!=='string'||!/^[a-z0-9-]{1,80}$/i.test(requestId))return true;
      const id=++generation;
      try{
        if(msg.type==='bindSource'){
          const choice=await vscode.window.showOpenDialog({canSelectMany:false,canSelectFiles:true,canSelectFolders:false,
            defaultUri:vscode.workspace.workspaceFolders?.[0]?.uri,filters:{HTML:['html','htm']},openLabel:'Bind HTML source'});
          if(disposed||id!==generation)return true;
          if(!choice?.length){await reply('sourceBinding',requestId,{label:bound?vscode.workspace.asRelativePath(bound):'',cancelled:true});return true;}
          const candidate=await validateFile(choice[0]);
          if(disposed||id!==generation)return true;
          bound=candidate;
          await reply('sourceBinding',requestId,{label:vscode.workspace.asRelativePath(bound)});
        }else{
          if(!bound)throw Error('Bind the HTML source file first.');
          if(!validAnchor(msg.anchor))throw Error(reasons['invalid-anchor']);
          const uri=await validateFile(bound);
          if(uri.fsPath!==bound.fsPath)throw Error('Source binding changed. Bind the file again.');
          const doc=await vscode.workspace.openTextDocument(uri);
          const version=doc.version, text=doc.getText();
          if(text.length>2*1024*1024)throw Error('Source document exceeds the size limit.');
          const result=resolveHtml(text,msg.anchor);
          if(!result.ok)throw Error(reasons[result.reason]||'Cannot resolve source.');
          if(disposed||id!==generation)return true;
          if(doc.version!==version)throw Error('Source changed during resolution.');
          const column=vscode.window.visibleTextEditors.find(e=>e.document.uri.toString()===uri.toString() && e.viewColumn!==view.viewColumn)?.viewColumn ||
            (view.viewColumn===vscode.ViewColumn.One?vscode.ViewColumn.Beside:vscode.ViewColumn.One);
          const editor=await vscode.window.showTextDocument(doc,{viewColumn:column,preview:false});
          if(disposed||id!==generation)return true;
          if(doc.version!==version)throw Error('Source changed during navigation. Select the element again.');
          const range=new vscode.Range(doc.positionAt(result.start),doc.positionAt(result.end));
          editor.selection=new vscode.Selection(range.start,range.end);
          editor.revealRange(range,vscode.TextEditorRevealType.InCenterIfOutsideViewport);
          await reply('sourceResult',requestId,{ok:true,label:vscode.workspace.asRelativePath(uri)+':'+(range.start.line+1)+':'+(range.start.character+1)});
        }
      }catch(error){
        if(id===generation)await reply(msg.type==='bindSource'?'sourceBinding':'sourceResult',requestId,
          {ok:false,label:bound?vscode.workspace.asRelativePath(bound):'',message:String(error.message||error)});
      }
      return true;
    }
  };
}
module.exports={createSourceController};
