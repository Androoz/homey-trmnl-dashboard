'use strict';

const { buildPayload, valuesFingerprint } = require('./payload-builder');

const MIN_SEND_INTERVAL_MS = 5 * 60 * 1000;

class DashboardService {
  constructor({ homey, reader, client, now = () => Date.now() }) {
    this.homey = homey;
    this.reader = reader;
    this.client = client;
    this.now = now;
    this.lastSentAt = 0;
    this.lastFingerprint = null;
    this.status = { state: 'idle', lastSentAt: null, lastError: null };
    this.pending = null;
  }

  getConfig(overrides = {}) {
    return {
      webhookUrl: overrides.webhookUrl ?? this.homey.settings.get('trmnlWebhookUrl') ?? '',
      title: overrides.title ?? this.homey.settings.get('dashboardTitle') ?? 'Hemmet',
      selected: overrides.selected ?? this.homey.settings.get('selectedCapabilities') ?? [],
    };
  }

  async send({ force = false, reason = 'manual', config } = {}) {
    if (this.pending) return this.pending;
    this.pending = this._send({ force, reason, config }).finally(() => { this.pending = null; });
    return this.pending;
  }

  async _send({ force, reason, config }) {
    const settings = this.getConfig(config);
    if (!settings.webhookUrl) throw new Error('Configure the TRMNL webhook URL first.');
    const values = await this.reader.read(settings.selected);
    const fingerprint = valuesFingerprint(values);
    if (!force && fingerprint === this.lastFingerprint) return { ok: true, skipped: true, reason: 'unchanged' };

    const elapsed = this.now() - this.lastSentAt;
    if (!force && this.lastSentAt && elapsed < MIN_SEND_INTERVAL_MS) {
      return { ok: true, skipped: true, reason: 'rate-limit', retryAfterMs: MIN_SEND_INTERVAL_MS - elapsed };
    }

    const payload = buildPayload({ title: settings.title, values, now: new Date(this.now()) });
    this.status = { ...this.status, state: 'sending', lastError: null };
    try {
      const result = await this.client.send(settings.webhookUrl, payload);
      this.lastSentAt = this.now();
      this.lastFingerprint = fingerprint;
      this.status = { state: 'ok', lastSentAt: new Date(this.lastSentAt).toISOString(), lastError: null, reason };
      await this._trigger('dashboard_sent', { value_count: values.length });
      return { ...result, payload };
    } catch (error) {
      this.status = { ...this.status, state: 'error', lastError: error.message, reason };
      await this._trigger('dashboard_failed', { error: error.message });
      throw error;
    }
  }

  async _trigger(id, tokens) {
    try {
      await this.homey.flow.getTriggerCard(id).trigger(tokens);
    } catch (error) {
      this.homey.error(`Could not trigger Flow card ${id}`, error);
    }
  }
}

module.exports = { DashboardService, MIN_SEND_INTERVAL_MS };
