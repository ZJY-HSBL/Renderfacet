'use strict';

const vscode = require('vscode');
const crypto = require('node:crypto');
const { normalizePreviewUrl } = require('./preview');
const { createSourceController } = require('./source-controller');
const { html } = require('./webview-html');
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

function deactivate() { if (panel) panel.dispose(); }
module.exports = { activate, deactivate };
