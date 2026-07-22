'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DashboardService, MIN_SEND_INTERVAL_MS } = require('../lib/dashboard-service');

function fixture() {
  const settings = new Map([
    ['trmnlWebhookUrl', 'https://trmnl.com/api/custom_plugins/abc'],
    ['dashboardTitle', 'Hemmet'],
    ['selectedCapabilities', [{ deviceId: 'd', capabilityId: 'measure_temperature' }]],
  ]);
  const triggers = [];
  const sent = [];
  let clock = Date.parse('2026-07-21T22:45:00.000Z');
  const homey = {
    settings: { get: (key) => settings.get(key) },
    flow: { getTriggerCard: (id) => ({ trigger: async (tokens) => triggers.push({ id, tokens }) }) },
    error() {},
  };
  const reader = { read: async () => [{ id: 'x', label: 'Inne', value: '21,8', unit: '°C', icon: 'temperature', order: 0 }] };
  const client = { send: async (url, payload) => { sent.push({ url, payload }); return { ok: true, status: 200, bytes: 100 }; } };
  const service = new DashboardService({ homey, reader, client, now: () => clock });
  return { service, sent, triggers, advance: (ms) => { clock += ms; } };
}

test('sends, records status, and triggers a Flow', async () => {
  const { service, sent, triggers } = fixture();
  const result = await service.send({ force: true, reason: 'test' });
  assert.equal(result.ok, true);
  assert.equal(sent.length, 1);
  assert.equal(service.status.state, 'ok');
  assert.deepEqual(triggers[0], { id: 'dashboard_sent', tokens: { value_count: 1 } });
});

test('skips unchanged change-driven updates', async () => {
  const { service, sent, advance } = fixture();
  await service.send({ force: true });
  advance(MIN_SEND_INTERVAL_MS + 1);
  const result = await service.send();
  assert.equal(result.reason, 'unchanged');
  assert.equal(sent.length, 1);
});

test('applies a five-minute cooldown to change-driven sends', async () => {
  const { service, advance } = fixture();
  await service.send({ force: true });
  service.lastFingerprint = 'different';
  advance(1000);
  const result = await service.send();
  assert.equal(result.reason, 'rate-limit');
  assert.ok(result.retryAfterMs > 0);
});
