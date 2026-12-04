'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const version=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
if(typeof version!=='string'||!/^0\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))throw Error('Automatic publishing is limited to 0.x.y development versions.');
const log=fs.readFileSync(path.join(root,'DEVELOPMENT_LOG.md'),'utf8');
const sections=log.split(/(?=^## \d{4}-\d{2}-\d{2} — )/m).filter(s=>s.startsWith('## '));
const matching=sections.filter(s=>s.split('\n')[0].includes(' | v'+version+' | '));
if(!matching.length)throw Error('Missing dated development log for v'+version);
if(process.argv[2]==='--validate'){
  if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'version='+version+'\n');
  console.log('Validated release metadata: v'+version);
}else if(process.argv[2]==='--notes'){
  console.log('# Renderfacet v'+version+'\n\n**Development prerelease — not a stable or Marketplace release.**\n\nThe publishing workflow requires syntax checks, Node tests, VSIX structure validation and a packaged-extension activation/panel-lifecycle smoke test in VS Code 1.90.2 on Linux. It attaches the verified VSIX and SHA256SUMS.txt. Chromium tests run the actual webview HTML and runtime probe in a loopback fixture with a simulated VS Code host boundary and real patch engines. Browser screenshots are attached as browser-screenshots.zip; they are not screenshots of the VS Code application. Full in-host interaction and cross-platform acceptance remain separate checks. Install via Extensions: Install from VSIX or code --install-extension renderfacet-'+version+'.vsix.\n\n'+matching.map(s=>s.trim()).join('\n\n')+'\n\nSee [development history](https://github.com/ZJY-HSBL/Renderfacet/blob/main/DEVELOPMENT_LOG.md) for earlier iterations.');
}else throw Error('Expected --validate or --notes.');
