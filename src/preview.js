'use strict';

function normalizePreviewUrl(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('Enter a local HTTP URL.');
  const url = new URL(input.trim());
  if (!['http:', 'https:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password) {
    throw new Error('Only local HTTP(S) development URLs without credentials are supported.');
  }
  return url.href;
}

module.exports = { normalizePreviewUrl };
