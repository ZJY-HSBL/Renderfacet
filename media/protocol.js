(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RenderfacetProtocol = api;
})(globalThis, function () {
  'use strict';
  const VERSION = 1;
  const STYLE_KEYS = Object.freeze(['display','position','width','height','marginTop','marginRight','marginBottom','marginLeft','paddingTop','paddingRight','paddingBottom','paddingLeft','gap','flexDirection','justifyContent','alignItems','gridTemplateColumns','fontSize','fontWeight','lineHeight','color','backgroundColor','borderRadius']);
  function validToken(t) { return typeof t === 'string' && /^[a-f0-9]{32}$/.test(t); }
  function isEditorOrigin(origin, ownOrigin) {
    if (typeof origin !== 'string' || origin === 'null') return false;
    return (origin === ownOrigin && /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin)) ||
      /^vscode-webview:\/\/[a-z0-9-]+$/i.test(origin) ||
      /^https:\/\/[a-z0-9-]+\.vscode-webview\.net$/i.test(origin);
  }
  function envelope(type, token, payload) { return {channel:'renderfacet',version:VERSION,type,token,payload}; }
  function matches(m,token,types) {
    return !!m && typeof m === 'object' && m.channel === 'renderfacet' && m.version === VERSION &&
      validToken(token) && m.token === token && types.includes(m.type);
  }
  function validAnchor(a) {
    return !!a && typeof a === 'object' && typeof a.id === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(a.id) &&
      typeof a.tag === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(a.tag) &&
      typeof a.revision === 'string' && /^[a-f0-9]{64}$/.test(a.revision);
  }
  function validSnapshot(s) {
    return !!s && typeof s === 'object' && typeof s.tag === 'string' && s.tag.length <= 128 &&
      typeof s.selector === 'string' && s.selector.length <= 1024 &&
      Array.isArray(s.ancestors) && s.ancestors.length <= 24 &&
      s.ancestors.every(v=>typeof v === 'string' && v.length <= 256) &&
      !!s.rect && ['x','y','width','height'].every(k=>Number.isFinite(s.rect[k])) &&
      s.rect.width >= 0 && s.rect.height >= 0 && (s.source == null || validAnchor(s.source)) && (s.editableText == null || (typeof s.editableText === 'string' && s.editableText.length <= 1000)) && !!s.styles &&
      STYLE_KEYS.every(k=>typeof s.styles[k] === 'string' && s.styles[k].length <= 4096);
  }
  return Object.freeze({VERSION,STYLE_KEYS,validToken,isEditorOrigin,envelope,matches,validAnchor,validSnapshot});
});
