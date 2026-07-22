'use strict';

const Homey = require('homey');
const { HomeyAPI } = require('homey-api');
const { TrmnlClient } = require('./lib/trmnl-client');
const { CapabilityReader } = require('./lib/capability-reader');
const { DashboardService } = require('./lib/dashboard-service');

const DEFAULT_INTERVAL_MINUTES = 15;
const CHANGE_DEBOUNCE_MS = 10000;

class HomeyTrmnlDashboardApp extends Homey.App {
  async onInit() {
    this.homeyApi = await HomeyAPI.createAppAPI({
      homey: this.homey,
    });
    this.reader = new CapabilityReader(this.homeyApi.devices, this.homeyApi.zones);
    this.client = new TrmnlClient();
    this.dashboard = new DashboardService({ homey: this.homey, reader: this.reader, client: this.client });

    this.homey.flow.getActionCard('send_dashboard').registerRunListener(() => this.dashboard.send({ force: true, reason: 'flow' }));
    this.homey.flow.getActionCard('test_connection').registerRunListener(() => this.testConnection());

    this.homey.settings.on('set', () => this._scheduleReconfigure());
    this.homey.settings.on('unset', () => this._scheduleReconfigure());
    await this._subscribeToDeviceChanges();
    this._configureInterval();
    this.log('Homey TRMNL Dashboard initialized.');
  }

  async getDevices() {
    return this.reader.getDevices();
  }

  getStatus() {
    return this.dashboard.status;
  }

  async testConnection(config) {
    return this.dashboard.send({ force: true, reason: 'test', config });
  }

  async sendNow() {
    return this.dashboard.send({ force: true, reason: 'manual' });
  }

  async _subscribeToDeviceChanges() {
    try {
      await this.homeyApi.devices.connect();
      this.homeyApi.devices.on('device.update', () => this._scheduleChangedSend());
      this.homeyApi.devices.on('capability.update', () => this._scheduleChangedSend());
    } catch (error) {
      this.error('Could not subscribe to device changes; periodic updates remain active.', error);
    }
  }

  _scheduleChangedSend() {
    clearTimeout(this.changeTimer);
    this.changeTimer = setTimeout(async () => {
      try {
        const result = await this.dashboard.send({ reason: 'capability-change' });
        if (result.retryAfterMs) {
          clearTimeout(this.rateLimitTimer);
          this.rateLimitTimer = setTimeout(() => this._scheduleChangedSend(), result.retryAfterMs);
        }
      } catch (error) {
        this.error('Change-driven TRMNL update failed.', error);
      }
    }, CHANGE_DEBOUNCE_MS);
  }

  _scheduleReconfigure() {
    clearTimeout(this.settingsTimer);
    this.settingsTimer = setTimeout(() => this._configureInterval(), 500);
  }

  _configureInterval() {
    clearInterval(this.updateInterval);
    const configured = Number(this.homey.settings.get('updateIntervalMinutes'));
    const minutes = Number.isFinite(configured) ? Math.max(5, configured) : DEFAULT_INTERVAL_MINUTES;
    this.updateInterval = setInterval(() => {
      this.dashboard.send({ force: true, reason: 'periodic' }).catch((error) => this.error('Periodic TRMNL update failed.', error));
    }, minutes * 60 * 1000);
  }

  async onUninit() {
    clearTimeout(this.changeTimer);
    clearTimeout(this.rateLimitTimer);
    clearTimeout(this.settingsTimer);
    clearInterval(this.updateInterval);
    if (this.homeyApi) this.homeyApi.destroy();
  }
}

module.exports = HomeyTrmnlDashboardApp;
