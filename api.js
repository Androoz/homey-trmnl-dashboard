'use strict';

module.exports = {
  async getDevices({ homey }) {
    return homey.app.getDevices();
  },
  async getStatus({ homey }) {
    return homey.app.getStatus();
  },
  async testConnection({ homey, body }) {
    return homey.app.testConnection(body || undefined);
  },
  async sendDashboard({ homey }) {
    return homey.app.sendNow();
  },
};
