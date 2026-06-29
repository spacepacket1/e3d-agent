'use strict';

const { requestJson, bearer } = require('../http.ts');

class MapsClient {
  constructor({ baseUrl, apiKey } = {}) {
    this.baseUrl = String(baseUrl || 'https://maps.e3d.ai').replace(/\/+$/, '');
    this.apiKey = apiKey || '';
  }

  notable({ minScore = 80, limit = 25 } = {}) {
    const qs = new URLSearchParams({
      min_score: String(minScore),
      limit: String(limit),
    });
    return requestJson(`${this.baseUrl}/api/maps/notable?${qs.toString()}`, {
      method: 'GET',
      headers: bearer(this.apiKey),
    });
  }

  freeHealth() {
    return requestJson(`${this.baseUrl}/api/maps/health`, { method: 'GET' });
  }
}

module.exports = { MapsClient };
