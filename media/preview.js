'use strict';
const vscode = acquireVsCodeApi();
const $ = id => document.getElementById(id);
const input = $('url'), frame = $('preview'), stage = $('stage'), status = $('status');
const devices = Array.from(document.querySelectorAll('[data-device]'));
const saved = vscode.getState() || {};
let device = ['fluid','tablet','phone'].includes(saved.device) ? saved.device : 'fluid';
let current = '';
function selectDevice(value) {
  device = value;
  stage.dataset.device = value;
  devices.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.device === value)));
  vscode.setState({ url: current || input.value, device });
  reportSize();
}
function reportSize() {
  $('dimensions').textContent = frame.hidden ? '' : frame.clientWidth + ' × ' + frame.clientHeight;
}
function navigate(value) {
  vscode.postMessage({ type: 'navigate', url: value });
}
$('navigation').addEventListener('submit', event => { event.preventDefault(); navigate(input.value); });
$('reload').addEventListener('click', () => { if (current) navigate(current); });
devices.forEach(button => button.addEventListener('click', () => selectDevice(button.dataset.device)));
window.addEventListener('message', event => {
  const message = event.data;
  if (!message || typeof message !== 'object') return;
  if (message.type === 'default') {
    if (!current) { input.value = saved.url || message.url || 'http://localhost:5173'; }
  } else if (message.type === 'navigate') {
    // The extension host validates loopback addresses; reject unrelated frame messages.
    try {
      const url = new URL(message.url);
      if (!['http:', 'https:'].includes(url.protocol) || !['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.username || url.password) return;
      current = url.href;
      input.value = current;
      frame.hidden = false;
      $('empty').hidden = true;
      frame.src = current;
      status.textContent = 'Preview requested · ' + current;
      vscode.setState({url: current, device});
      reportSize();
    } catch { status.textContent = 'Invalid preview URL.'; }
  } else if (message.type === 'error') {
    status.textContent = String(message.message);
  }
});
frame.addEventListener('load', () => { if (current) status.textContent = 'Preview frame loaded · HMR managed by your development server.'; });
new ResizeObserver(reportSize).observe(frame);
selectDevice(device);
vscode.postMessage({ type: 'ready' });
