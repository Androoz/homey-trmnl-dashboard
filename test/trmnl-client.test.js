'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { TrmnlClient } = require('../lib/trmnl-client');

test('posts JSON to a valid TRMNL private-plugin webhook', async () => {
  let request;
  const client = new TrmnlClient({ fetchImpl: async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  } });
  const result = await client.send('https://trmnl.com/api/custom_plugins/abc123', { merge_variables: { value: 1 } });
  assert.equal(request.url, 'https://trmnl.com/api/custom_plugins/abc123');
  assert.equal(request.options.method, 'POST');
  assert.equal(JSON.parse(request.options.body).merge_variables.value, 1);
  assert.equal(result.ok, true);
});

test('rejects non-TRMNL and non-HTTPS URLs', () => {
  assert.throws(() => TrmnlClient.validateWebhookUrl('http://trmnl.com/api/custom_plugins/abc'), /HTTPS/);
  assert.throws(() => TrmnlClient.validateWebhookUrl('https://example.com/api/custom_plugins/abc'), /trmnl.com/);
});

test('surfaces HTTP errors', async () => {
  const client = new TrmnlClient({ fetchImpl: async () => ({ ok: false, status: 429, text: async () => 'rate limited' }) });
  await assert.rejects(() => client.send('https://trmnl.com/api/custom_plugins/abc', { merge_variables: {} }), /HTTP 429: rate limited/);
});

test('enforces TRMNL standard webhook payload size', async () => {
  const client = new TrmnlClient({ fetchImpl: async () => { throw new Error('must not be called'); }, maxBytes: 20 });
  await assert.rejects(() => client.send('https://trmnl.com/api/custom_plugins/abc', { merge_variables: { long: 'value' } }), /payload is .* bytes/);
});
