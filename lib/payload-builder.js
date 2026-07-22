'use strict';

function buildPayload({ title = 'Hemmet', values, now = new Date(), locale = 'sv-SE', timeZone = 'Europe/Stockholm' }) {
  if (!Array.isArray(values) || values.length === 0) throw new Error('Select at least one Homey capability.');
  return {
    merge_variables: {
      dashboard: {
        title: String(title || 'Hemmet').slice(0, 60),
        updated: new Intl.DateTimeFormat(locale, {
          timeZone,
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', hour12: false,
        }).format(now),
      },
      values: values.map((value) => ({
        id: value.id,
        device: value.device,
        zone: value.zone,
        label: value.label,
        value: value.value,
        unit: value.unit,
        icon: value.icon,
      })),
    },
  };
}

function valuesFingerprint(values) {
  return JSON.stringify(values.map(({ id, device, zone, label, value, unit, icon }) => ({
    id, device, zone, label, value, unit, icon,
  })));
}

module.exports = { buildPayload, valuesFingerprint };
