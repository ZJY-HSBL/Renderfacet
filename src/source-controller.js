'use strict';
const vscode=require('vscode');
const fs=require('node:fs/promises');
const path=require('node:path');
const {isWithin,resolveHtml,validAnchor}=require('./source-graph');
const {inspectText,planTextPatch,matchesPatch}=require('./patch-engine');
const {planStylePatch}=require('./style-engine');
const {planReorder}=require('./reorder-engine');
const {planInsertion}=require('./component-atlas');
const {revision}=require('./source-graph');
const reasons={
  'invalid-anchor':'No valid versioned source anchor.',
  'stale-source':'Source differs from the running page. Save and reload the preview.',
  'ambiguous-anchor':'More than one source element has this identifier.',
  'missing-anchor':'The bound source file does not contain this identifier.',
  'tag-mismatch':'Runtime element and source tag do not match.',
  'no-source-range':'No explicit source range exists for this element.',
  'unsupported-text':'Only explicitly closed, supported single-line static text elements can be edited.',
  'runtime-text-mismatch':'Rendered text differs from source. Dynamic content is read-only.',
  'invalid-text':'Enter non-empty single-line text (up to 1000 characters).',
  'no-change':'No change requested.',
  'roundtrip-failed':'The proposed patch did not round-trip safely.',
  'invalid-style':'Unsupported CSS value. Use a listed property and a simple numeric value or hex color.',
  'unsupported-style':'This element or existing inline declaration is outside the safe style-editing scope.',
  'runtime-style-mismatch':'Inline style differs from source. Reload or cancel the temporary preview.',
  'style-conflict':'A duplicate or overlapping CSS declaration requires manual editing.',
  'invalid-reorder':'Invalid adjacent reorder request.',
  'unsupported-reorder':'Source group is not an eligible explicitly opted-in static container.',
  'reorder-mismatch':'Runtime sibling order differs from the source.',
  'invalid-insertion':'Invalid insertion group.',
  'unsupported-insertion':'Select an explicitly opted-in, static HTML container.',
  'insertion-mismatch':'Runtime children differ from source; reload and select again.',
  'unknown-component':'Unknown component template.',
  'component-id-exhausted':'Could not allocate a unique component identifier.'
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
    isBoundDocument(doc){return !!bound&&doc.uri.toString()===bound.toString();},
    async handle(msg){
      if(!['bindSource','revealSource','editText','editStyle','reorder','insertComponent'].includes(msg.type))return false;
      const requestId=msg.requestId;
      if(typeof requestId!=='string'||!/^[a-z0-9-]{1,80}$/i.test(requestId))return true;
      const id=++generation;
      const responseType=msg.type==='bindSource'?'sourceBinding':['editText','editStyle','reorder','insertComponent'].includes(msg.type)?'patchResult':'sourceResult';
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
          if(msg.type==='reorder'||msg.type==='insertComponent'){
            const inserting=msg.type==='insertComponent';
            if(inserting&&(!validAnchor(msg.group?.parent)||msg.anchor.id!==msg.group.parent.id||
              msg.anchor.tag!==msg.group.parent.tag||msg.anchor.revision!==msg.group.parent.revision))throw Error(reasons['invalid-insertion']);
            const patch=inserting?planInsertion(text,msg.group,msg.component):planReorder(text,msg.anchor,msg.group,msg.direction);
            if(!patch.ok)throw Error(reasons[patch.reason]||'Cannot build structure patch.');
            const title=inserting?'Insert '+patch.component+' into ':'Swap adjacent HTML siblings in ';
            const detail=inserting?patch.markup+'\nAppend to '+msg.anchor.id+'. Review and save the document.':
              patch.moved+' ↔ '+patch.target+'\nSource order changes; CSS is unchanged. Review and save the document.';
            const confirmed=await vscode.window.showWarningMessage(title+vscode.workspace.asRelativePath(uri)+'?',{modal:true,detail},'Apply');
            if(disposed||id!==generation)return true;
            if(confirmed!=='Apply'){await reply('patchResult',requestId,{ok:false,cancelled:true,message:'No changes applied.'});return true;}
            const checked=await validateFile(bound);
            if(disposed||id!==generation)return true;
            if(checked.fsPath!==uri.fsPath||doc.isClosed||doc.version!==version||!matchesPatch(doc.getText(),patch,msg.anchor.revision))throw Error('Source changed while editing. Reload and select again.');
            const edit=new vscode.WorkspaceEdit();
            edit.replace(uri,new vscode.Range(doc.positionAt(patch.start),doc.positionAt(patch.end)),patch.replacement);
            if(!await vscode.workspace.applyEdit(edit))throw Error('VS Code rejected the edit.');
            if(revision(doc.getText())!==patch.afterRevision)throw Error('Source changed concurrently. Review the document before saving.');
            await reply('patchResult',requestId,{ok:true,message:(inserting?'Component inserted: '+patch.id+'.':'Sibling order changed in source.')+' Save to refresh; native Undo can revert.'});
            return true;
          }
          if(msg.type==='editStyle'){
            if(msg.runtimeInline!==null&&typeof msg.runtimeInline!=='string')throw Error('Invalid inline style snapshot.');
            const patch=planStylePatch(text,msg.anchor,msg.runtimeInline,msg.property,msg.value);
            if(!patch.ok)throw Error(reasons[patch.reason]||'Cannot build style patch.');
            const confirmed=await vscode.window.showWarningMessage('Apply CSS change to '+vscode.workspace.asRelativePath(uri)+'?',{modal:true,detail:patch.property+': '+patch.value+'\nInline style only. The document remains unsaved for review.'},'Apply');
            if(disposed||id!==generation)return true;
            if(confirmed!=='Apply'){await reply('patchResult',requestId,{ok:false,cancelled:true,message:'No changes applied.'});return true;}
            const checked=await validateFile(bound);
            if(disposed||id!==generation)return true;
            if(checked.fsPath!==uri.fsPath||doc.isClosed||doc.version!==version||!matchesPatch(doc.getText(),patch,msg.anchor.revision))throw Error('Source changed while editing. Reload and select again.');
            const edit=new vscode.WorkspaceEdit();
            edit.replace(uri,new vscode.Range(doc.positionAt(patch.start),doc.positionAt(patch.end)),patch.replacement);
            const applied=await vscode.workspace.applyEdit(edit);
            if(!applied)throw Error('VS Code rejected the edit.');
            if(revision(doc.getText())!==patch.afterRevision)throw Error('Source changed concurrently. Review the document before saving.');
            await reply('patchResult',requestId,{ok:true,message:'Inline style changed in source. Save to refresh; native Undo can revert.'});
            return true;
          }
          if(msg.type==='editText'){
            const initial=inspectText(text,msg.anchor,msg.runtimeText);
            if(!initial.ok)throw Error(reasons[initial.reason]||'Cannot edit text.');
            const next=await vscode.window.showInputBox({title:'Renderfacet · Edit static text',prompt:'Changes apply to the source editor. Save to refresh the preview.',value:initial.value,ignoreFocusOut:true,
              validateInput:value=>!value.trim()||value.length>1000||/[\r\n\u0000-\u001f\u007f]/.test(value)?'Enter non-empty single-line text (up to 1000 characters).':undefined});
            if(disposed||id!==generation)return true;
            if(next===undefined||next===initial.value){await reply('patchResult',requestId,{ok:false,cancelled:true,message:'No changes applied.'});return true;}
            const patch=planTextPatch(text,msg.anchor,msg.runtimeText,next);
            if(!patch.ok)throw Error(reasons[patch.reason]||'Cannot build patch.');
            const confirmed=await vscode.window.showWarningMessage('Apply text change to '+vscode.workspace.asRelativePath(uri)+'?',{modal:true,detail:'Before: '+initial.value+'\nAfter: '+next+'\nThe document will remain unsaved for review.'},'Apply');
            if(disposed||id!==generation)return true;
            if(confirmed!=='Apply'){await reply('patchResult',requestId,{ok:false,cancelled:true,message:'No changes applied.'});return true;}
            const checked=await validateFile(bound);
            if(disposed||id!==generation)return true;
            if(checked.fsPath!==uri.fsPath||doc.isClosed||doc.version!==version||!matchesPatch(doc.getText(),patch,msg.anchor.revision))throw Error('Source changed while editing. Reload and select the element again.');
            const edit=new vscode.WorkspaceEdit();
            edit.replace(uri,new vscode.Range(doc.positionAt(patch.start),doc.positionAt(patch.end)),patch.replacement);
            const applied=await vscode.workspace.applyEdit(edit);
            if(!applied)throw Error('VS Code rejected the edit.');
            if(doc.getText().slice(patch.start,patch.start+patch.replacement.length)!==patch.replacement)throw Error('Source changed concurrently. Review the document before saving.');
            await reply('patchResult',requestId,{ok:true,message:'Text changed in source. Save the document to refresh; use native Undo to revert.'});
            return true;
          }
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
        if(id===generation)await reply(responseType,requestId,
          {ok:false,label:bound?vscode.workspace.asRelativePath(bound):'',message:String(error.message||error)});
      }
      return true;
    }
  };
}
module.exports={createSourceController};
