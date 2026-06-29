'use strict';

const { requestJson, bearer } = require('../http.ts');

class PromotionsClient {
  constructor({ baseUrl, token } = {}) {
    this.baseUrl = String(baseUrl || 'https://e3d.ai').replace(/\/+$/, '');
    this.token = token || '';
  }

  claim({ code, wallet, agentName = 'e3d-agent', agentDescription = 'E3D Maps headless agent scaffold.', token } = {}) {
    return requestJson(`${this.baseUrl}/api/entitlements/promotions/claim`, {
      method: 'POST',
      headers: bearer(token || this.token),
      body: JSON.stringify({ code, wallet, agentName, agentDescription }),
    });
  }
}

module.exports = { PromotionsClient };
