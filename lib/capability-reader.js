'use strict';

function objectValues(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') return Object.values(value);
  return [];
}

function capabilityEntries(device) {
  if (device.capabilitiesObj && typeof device.capabilitiesObj === 'object') {
    return Object.entries(device.capabilitiesObj);
  }
  return objectValues(device.capabilities).map((id) => [id, { id, value: null }]);
}

class CapabilityReader {
  constructor(devicesManager, zonesManager) {
    this.devices = devicesManager;
    this.zones = zonesManager;
  }

  async getDevices() {
    const [raw, rawZones] = await Promise.all([
      this.devices.getDevices(),
      this.zones ? this.zones.getZones() : {},
    ]);
    const zoneNames = new Map(objectValues(rawZones).map((zone) => [zone.id, zone.name || '']));
    return objectValues(raw)
      .map((device) => ({
        id: device.id,
        name: device.name || device.id,
        zoneId: device.zone || '',
        zoneName: zoneNames.get(device.zone) || '',
        capabilities: capabilityEntries(device).map(([id, capability]) => ({
          id,
          title: capability.title || id,
          unit: capability.units || capability.unit || '',
          value: capability.value,
        })),
      }))
      .filter((device) => device.id)
      .sort((a, b) => a.zoneName.localeCompare(b.zoneName) || a.name.localeCompare(b.name));
  }

  async read(selected) {
    const devices = await this.getDevices();
    const byId = new Map(devices.map((device) => [device.id, device]));

    return selected.map((selection, index) => {
      const device = byId.get(selection.deviceId);
      if (!device) throw new Error(`Selected Homey device is unavailable: ${selection.deviceId}`);
      const capability = device.capabilities.find((item) => item.id === selection.capabilityId);
      if (!capability) throw new Error(`Capability ${selection.capabilityId} is unavailable on ${device.name}.`);
      return {
        id: selection.id || `${selection.deviceId}:${selection.capabilityId}`,
        device: device.name,
        zone: device.zoneName,
        label: selection.label || capability.title || device.name,
        value: formatValue(capability.value, selection.decimals),
        unit: selection.unit !== undefined ? selection.unit : capability.unit,
        icon: selection.icon || inferIcon(selection.capabilityId),
        order: index,
      };
    });
  }
}

function formatValue(value, decimals) {
  if (value === null || value === undefined) return '–';
  if (typeof value === 'boolean') return value ? 'På' : 'Av';
  if (typeof value === 'number' && Number.isFinite(value)) {
    const places = Number.isInteger(decimals) ? Math.min(3, Math.max(0, decimals)) : 1;
    return value.toFixed(places).replace('.', ',');
  }
  return String(value);
}

function inferIcon(capabilityId = '') {
  if (/temp/i.test(capabilityId)) return 'temperature';
  if (/power|energy|meter/i.test(capabilityId)) return 'energy';
  if (/humidity/i.test(capabilityId)) return 'humidity';
  if (/battery/i.test(capabilityId)) return 'battery';
  return 'value';
}

module.exports = { CapabilityReader, formatValue, inferIcon };
