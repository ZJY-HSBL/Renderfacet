'use strict';
const assert=require('node:assert/strict');
const vscode=require('vscode');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function panels(){
  return vscode.window.tabGroups.all.flatMap(g=>g.tabs).filter(t=>t.label==='Renderfacet'&&t.input instanceof vscode.TabInputWebview);
}
async function expectPanels(count){
  for(let i=0;i<100;i++){if(panels().length===count)return;await delay(100);}
  assert.equal(panels().length,count,'Unexpected Renderfacet panel count');
}
async function run(){
  const ext=vscode.extensions.getExtension('zjy-hsbl.renderfacet');
  assert.ok(ext,'Packaged extension must be discoverable');
  assert.equal(vscode.workspace.isTrusted,true,'Smoke workspace must be trusted');
  await ext.activate();
  assert.equal(ext.isActive,true);
  assert.ok((await vscode.commands.getCommands(true)).includes('renderfacet.open'));
  console.log('PASS: extension activation and command registration');
  try{
    await vscode.commands.executeCommand('renderfacet.open');
    await expectPanels(1);
    await vscode.commands.executeCommand('renderfacet.open');
    await expectPanels(1);
    console.log('PASS: webview panel and singleton behavior');
    assert.equal(await vscode.window.tabGroups.close(panels()),true);
    await expectPanels(0);
    await vscode.commands.executeCommand('renderfacet.open');
    await expectPanels(1);
    console.log('PASS: close and reopen panel');
  }finally{
    if(panels().length)await vscode.window.tabGroups.close(panels());
  }
}
module.exports={run};
