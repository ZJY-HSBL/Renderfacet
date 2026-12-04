'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePreviewUrl } = require('../src/preview');
test('normalizes local development URLs', () => {
  assert.equal(normalizePreviewUrl(' http://localhost:5173 '), 'http://localhost:5173/');
  assert.equal(normalizePreviewUrl('https://127.0.0.1:8443/app'), 'https://127.0.0.1:8443/app');
  assert.equal(normalizePreviewUrl('http://[::1]:3000'), 'http://[::1]:3000/');
});
test('rejects external origins, credentials and unsafe schemes', () => {
  for (const url of ['https://example.com','http://localhost.example.com','http://user:pass@localhost:5173','file:///tmp/a','javascript:alert(1)','',null]) {
    assert.throws(() => normalizePreviewUrl(url));
  }
});
