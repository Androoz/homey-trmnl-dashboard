'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CapabilityReader, formatValue, inferIcon } = require('../lib/capability-reader');

function apiWithDevices() {
  return {
    async getDevices() {
      return {
        abc: {
          id: 'abc', name: 'Vardagsrum', zone: 'zone-ground-floor',
          capabilitiesObj: {
            measure_temperature: { id: 'measure_temperature', title: 'Temperatur', units: '°C', value: 21.84 },
            onoff: { id: 'onoff', title: 'Lampa', value: true },
          },
        },
      };
    },
  };
}

function apiWithZones() {
  return {
    async getZones() {
      return {
        'zone-ground-floor': { id: 'zone-ground-floor', name: 'Entréplan' },
      };
    },
  };
}

test('lists devices and readable capabilities', async () => {
  const devices = await new CapabilityReader(apiWithDevices(), apiWithZones()).getDevices();
  assert.equal(devices[0].name, 'Vardagsrum');
  assert.equal(devices[0].zoneName, 'Entréplan');
  assert.deepEqual(devices[0].capabilities[0], { id: 'measure_temperature', title: 'Temperatur', unit: '°C', value: 21.84 });
});

test('resolves zones without reading deprecated device.zoneName', async () => {
  const device = {
    id: 'deprecated-check',
    name: 'Sensor',
    zone: 'zone-ground-floor',
    capabilitiesObj: {},
    get zoneName() {
      throw new Error('deprecated zoneName was read');
    },
  };
  const devices = await new CapabilityReader(
    { getDevices: async () => ({ [device.id]: device }) },
    apiWithZones(),
  ).getDevices();
  assert.equal(devices[0].zoneName, 'Entréplan');
});

test('reads and formats a configured selection', async () => {
  const values = await new CapabilityReader(apiWithDevices(), apiWithZones()).read([{
    deviceId: 'abc', capabilityId: 'measure_temperature', label: 'Inne', unit: '°C', decimals: 1,
  }]);
  assert.deepEqual(values[0], {
    id: 'abc:measure_temperature', device: 'Vardagsrum', zone: 'Entréplan',
    label: 'Inne', value: '21,8', unit: '°C', icon: 'temperature', order: 0,
  });
});

test('reports stale selections clearly', async () => {
  await assert.rejects(() => new CapabilityReader(apiWithDevices(), apiWithZones()).read([{ deviceId: 'missing', capabilityId: 'onoff' }]), /unavailable/);
});

test('formats booleans and infers common icons', () => {
  assert.equal(formatValue(true), 'På');
  assert.equal(formatValue(false), 'Av');
  assert.equal(inferIcon('measure_power'), 'energy');
});
