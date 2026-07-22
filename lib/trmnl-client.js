'use strict';

const DEFAULT_TIMEOUT_MS = 10000;
const DEFAULT_MAX_BYTES = 2000;

class TrmnlClient {
  constructor({ fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS, maxBytes = DEFAULT_MAX_BYTES } = {}) {
    if (typeof fetchImpl !== 'function') throw new TypeError('A fetch implementation is required.');
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.maxBytes = maxBytes;
  }

  static validateWebhookUrl(value) {
    let url;
    try {
      url = new URL(value);
    } catch {
      throw new Error('Enter a valid TRMNL webhook URL.');
    }

    if (url.protocol !== 'https:') throw new Error('The TRMNL webhook URL must use HTTPS.');
    if (url.username || url.password) throw new Error('The webhook URL must not contain credentials.');
    if (!/(^|\.)trmnl\.com$/i.test(url.hostname)) throw new Error('The webhook URL must belong to trmnl.com.');
    if (!/^\/api\/custom_plugins\/[^/]+\/?$/.test(url.pathname)) {
      throw new Error('The URL must be a TRMNL private-plugin webhook URL.');
    }
    return url.toString();
  }

  async send(webhookUrl, payload) {
    const url = TrmnlClient.validateWebhookUrl(webhookUrl);
    const body = JSON.stringify(payload);
    const bytes = Buffer.byteLength(body, 'utf8');
    if (bytes > this.maxBytes) {
      throw new Error(`TRMNL payload is ${bytes} bytes; the standard webhook limit is ${this.maxBytes} bytes.`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        const suffix = text ? `: ${text.slice(0, 300)}` : '';
        throw new Error(`TRMNL returned HTTP ${response.status}${suffix}`);
      }
      return { ok: true, status: response.status, bytes };
    } catch (error) {
      if (error.name === 'AbortError') throw new Error(`TRMNL did not respond within ${this.timeoutMs / 1000} seconds.`);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

module.exports = { TrmnlClient, DEFAULT_MAX_BYTES };
