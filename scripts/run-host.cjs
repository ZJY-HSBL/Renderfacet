'use strict';
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {runTests}=require('@vscode/test-electron');
async function main(){
  const root=path.resolve(__dirname,'..');
  const extensionDevelopmentPath=path.resolve(process.env.RENDERFACET_EXTENSION_PATH||root);
  const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'renderfacet-host-'));
  try{
    const workspace=path.join(temporary,'workspace');
    const userData=path.join(temporary,'user-data');
    const extensions=path.join(temporary,'extensions');
    await fs.mkdir(workspace,{recursive:true});
    await fs.mkdir(path.join(userData,'User'),{recursive:true});
    await fs.mkdir(extensions,{recursive:true});
    await fs.writeFile(path.join(workspace,'index.html'),'<h1>Renderfacet smoke test</h1>');
    await fs.writeFile(path.join(userData,'User','settings.json'),JSON.stringify({'security.workspace.trust.enabled':false,'workbench.startupEditor':'none','telemetry.telemetryLevel':'off','update.mode':'none','extensions.autoUpdate':false}));
    await runTests({
      version:'1.90.2',
      extensionDevelopmentPath,
      extensionTestsPath:path.join(root,'host-tests','suite.cjs'),
      launchArgs:[workspace,'--user-data-dir',userData,'--extensions-dir',extensions,'--disable-extensions','--disable-workspace-trust','--skip-welcome','--skip-release-notes','--disable-gpu']
    });
  }finally{await fs.rm(temporary,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
