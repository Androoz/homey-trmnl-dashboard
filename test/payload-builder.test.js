'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPayload, valuesFingerprint } = require('../lib/payload-builder');

test('builds the documented TRMNL merge_variables payload', () => {
  const payload = buildPayload({
    title: 'Hemmet',
    now: new Date('2026-07-21T22:45:00.000Z'),
    values: [{
      id: 'temperature', device: 'Vardagsrumssensor', zone: 'Vardagsrum',
      label: 'Inne', value: '21,8', unit: '°C', icon: 'temperature', order: 0,
    }],
  });
  assert.deepEqual(payload, {
    merge_variables: {
      dashboard: { title: 'Hemmet', updated: '2026-07-22 00:45' },
      values: [{
        id: 'temperature', device: 'Vardagsrumssensor', zone: 'Vardagsrum',
        label: 'Inne', value: '21,8', unit: '°C', icon: 'temperature',
      }],
    },
  });
});

test('requires at least one value', () => {
  assert.throws(() => buildPayload({ values: [] }), /at least one/i);
});

test('fingerprint ignores transient fields', () => {
  const base = { id: 'x', device: 'Elmätare', zone: 'Teknikrum', label: 'X', value: '1', unit: 'W', icon: 'energy' };
  assert.equal(valuesFingerprint([{ ...base, order: 0 }]), valuesFingerprint([{ ...base, order: 99 }]));
});

test('fingerprint changes when the Homey source changes', () => {
  const base = { id: 'x', device: 'Sensor A', zone: 'Kök', label: 'Temperatur', value: '21', unit: '°C', icon: 'temperature' };
  assert.notEqual(valuesFingerprint([base]), valuesFingerprint([{ ...base, device: 'Sensor B' }]));
});
