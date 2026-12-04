'use strict';

const vscode = require('vscode');
const crypto = require('node:crypto');
const { normalizePreviewUrl } = require('./preview');
const { createSourceController } = require('./source-controller');
let panel;

function activate(context) {
  context.subscriptions.push(vscode.commands.registerCommand('renderfacet.open', () => {
    if (!vscode.workspace.isTrusted) {
      vscode.window.showWarningMessage('Renderfacet requires a trusted workspace.');
      return;
    }
    if (panel) { panel.reveal(); return; }
    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    const view = vscode.window.createWebviewPanel(
      'renderfacet.preview', 'Renderfacet', vscode.ViewColumn.Beside,
      { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] }
    );
    panel = view;
    const source = createSourceController(view);
    const saved = vscode.workspace.onDidSaveTextDocument(doc=>{
      if(source.isBoundDocument(doc))void view.webview.postMessage({type:'boundSourceSaved'});
    });
    const nonce = crypto.randomBytes(24).toString('hex');
    const script = view.webview.asWebviewUri(vscode.Uri.joinPath(media, 'preview.js'));
    const css = view.webview.asWebviewUri(vscode.Uri.joinPath(media, 'preview.css'));
    const logo = view.webview.asWebviewUri(vscode.Uri.joinPath(media, 'logo.svg'));
    const protocol = view.webview.asWebviewUri(vscode.Uri.joinPath(media, 'protocol.js'));
    view.webview.html = html(view.webview.cspSource, nonce, script, css, logo, protocol);
    view.onDidDispose(() => { saved.dispose(); source.dispose(); if (panel === view) panel = undefined; }, null, context.subscriptions);
    view.webview.onDidReceiveMessage(async msg => {
      if (!msg || typeof msg !== 'object') return;
      if (await source.handle(msg)) return;
      if (msg.type === 'ready') {
        await view.webview.postMessage({ type: 'default', url: vscode.workspace.getConfiguration('renderfacet').get('previewUrl') });
      } else if (msg.type === 'navigate') {
        try {
          const url = normalizePreviewUrl(msg.url);
          await view.webview.postMessage({ type: 'navigate', url });
        } catch (error) {
          await view.webview.postMessage({ type: 'error', message: error.message });
        }
      }
    }, null, context.subscriptions);
  }));
}

function html(source, nonce, script, css, logo, protocol) {
  return `<!doctype html>
<html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${source}; img-src ${source}; script-src 'nonce-${nonce}'; frame-src http://localhost:* https://localhost:* http://127.0.0.1:* https://127.0.0.1:* http://[::1]:* https://[::1]:*;">
<link rel="stylesheet" href="${css}"><title>Renderfacet</title></head>
<body>
<header><span class="wordmark"><img src="${logo}" alt="" width="24" height="24"> renderfacet</span><span class="tag">LIVE PREVIEW</span></header>
<form id="navigation"><label class="sr" for="url">Local development URL</label><input id="url" type="url" required spellcheck="false" placeholder="http://localhost:5173"><button type="submit">Open</button><button type="button" id="reload" title="Reload preview">↻</button></form>
<nav aria-label="Viewport"><button data-device="fluid" aria-pressed="true">Fluid</button><button data-device="tablet" aria-pressed="false">Tablet</button><button data-device="phone" aria-pressed="false">Phone</button><span id="dimensions"></span></nav>
<div class="modebar" aria-label="Interaction mode"><button id="preview-mode" aria-pressed="true">Preview</button><button id="inspect" aria-pressed="false" disabled>Inspect</button><button id="clear" disabled>Clear</button><button id="bind-source">Bind source</button><span id="connection">Preview only</span></div>
<div id="source-binding" aria-live="polite">No HTML source bound</div>
<main id="stage"><div id="empty">Open a running local development server.<br>Use the VS Code terminal to start your project.</div><iframe id="preview" title="Application preview" sandbox="allow-scripts allow-same-origin allow-forms" hidden></iframe></main>
<section id="selection" hidden aria-label="Element inspector"><h2 id="element"></h2><p id="hierarchy"></p><p id="bounds"></p><div class="source-row"><span id="source-status">No versioned source anchor</span><button id="reveal-source" disabled>Go to source</button><button id="edit-text" disabled>Edit text</button></div><details id="layout-editor"><summary>Layout adjustments</summary><p id="layout-status">Select a supported element.</p><div class="layout-tools"><label for="layout-step">Step</label><select id="layout-step"><option value="1">1 px</option><option value="4">4 px</option><option value="8" selected>8 px</option><option value="16">16 px</option></select><button data-axis="left" data-sign="-1" disabled aria-label="Move left">←</button><button data-axis="left" data-sign="1" disabled aria-label="Move right">→</button><button data-axis="top" data-sign="-1" disabled aria-label="Move up">↑</button><button data-axis="top" data-sign="1" disabled aria-label="Move down">↓</button><button data-axis="width" data-sign="-1" disabled>W−</button><button data-axis="width" data-sign="1" disabled>W+</button><button data-axis="height" data-sign="-1" disabled>H−</button><button data-axis="height" data-sign="1" disabled>H+</button></div></details><details id="reorder-editor"><summary>Sibling order</summary><p id="reorder-status">Select an element in an opted-in Flex/Grid container.</p><div class="layout-tools"><button id="reorder-prev" disabled>Move earlier</button><button id="reorder-next" disabled>Move later</button><button id="reorder-apply" disabled>Apply reorder</button><button id="reorder-cancel" disabled>Cancel</button></div></details><details id="component-atlas"><summary>Component Atlas</summary><p id="atlas-status">Select an opted-in container.</p><div id="atlas-catalog" class="atlas-catalog"></div><p id="atlas-description"></p><button id="atlas-apply" disabled>Insert into source</button></details><details id="style-editor"><summary>Edit inline style</summary><div class="style-form"><label for="style-property">Property</label><select id="style-property"></select><label for="style-value">Value</label><input id="style-value" spellcheck="false" placeholder="#2563eb or 24px"><div class="style-actions"><button id="style-preview" disabled>Try</button><button id="style-reset" disabled>Reset</button><button id="style-apply" disabled>Apply to source</button></div><p id="style-status" role="status">Select a supported element.</p></div></details><details open><summary>Computed styles</summary><dl id="styles"></dl></details></section>
<footer id="status" role="status">Ready · start a local server to begin.</footer>
<script nonce="${nonce}" src="${protocol}"></script><script nonce="${nonce}" src="${script}"></script></body></html>`;
}
function deactivate() { if (panel) panel.dispose(); }
module.exports = { activate, deactivate };
