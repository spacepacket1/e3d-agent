'use strict';

const { requestJson, bearer, e3dApiUrl } = require('../http.ts');

class EntitlementsClient {
  constructor({ baseUrl, token } = {}) {
    this.baseUrl = String(baseUrl || 'https://e3d.ai').replace(/\/+$/, '');
    this.token = token || '';
  }

  challenge({ wallet, chain = 'ethereum', purpose = 'agent_onboarding', agentName = 'e3d-agent' }) {
    return requestJson(e3dApiUrl(this.baseUrl, '/entitlements/challenge'), {
      method: 'POST',
      body: JSON.stringify({ wallet, chain, purpose, agentName }),
    });
  }

  verify({ challengeId, wallet, chain = 'ethereum', message, signature }) {
    return requestJson(e3dApiUrl(this.baseUrl, '/entitlements/verify'), {
      method: 'POST',
      body: JSON.stringify({ challengeId, wallet, chain, message, signature }),
    });
  }

  issueServiceToken({ wallet, agentName = 'e3d-agent', ttlDays = 90, sessionToken }) {
    return requestJson(e3dApiUrl(this.baseUrl, '/entitlements/service-token'), {
      method: 'POST',
      headers: bearer(sessionToken || this.token),
      body: JSON.stringify({ wallet, agentName, ttlDays }),
    });
  }

  resolve({ wallet, token } = {}) {
    return requestJson(e3dApiUrl(this.baseUrl, '/entitlements/resolve'), {
      method: 'POST',
      headers: bearer(token || this.token),
      body: JSON.stringify(wallet ? { wallet } : {}),
    });
  }

  issueMapsApiKey({ wallet, agentName = 'e3d-agent', token } = {}) {
    return requestJson(e3dApiUrl(this.baseUrl, '/entitlements/maps/api-key'), {
      method: 'POST',
      headers: bearer(token || this.token),
      body: JSON.stringify({ wallet, agentName }),
    });
  }
}

module.exports = { EntitlementsClient };
