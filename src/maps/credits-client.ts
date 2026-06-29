'use strict';

const { requestJson, bearer } = require('../http.ts');

class CreditsClient {
  constructor({ e3dBaseUrl, mapsBaseUrl, token, mapsApiKey } = {}) {
    this.e3dBaseUrl = String(e3dBaseUrl || 'https://e3d.ai').replace(/\/+$/, '');
    this.mapsBaseUrl = String(mapsBaseUrl || 'https://maps.e3d.ai').replace(/\/+$/, '');
    this.token = token || '';
    this.mapsApiKey = mapsApiKey || '';
  }

  balance() {
    return requestJson(`${this.e3dBaseUrl}/api/maps/credits`, {
      method: 'GET',
      headers: bearer(this.token || this.mapsApiKey),
    });
  }

  registerPurchase({ wallet, txHash, agentTier, promotionCode } = {}) {
    return requestJson(`${this.e3dBaseUrl}/api/maps/credits`, {
      method: 'POST',
      headers: this.token ? bearer(this.token) : {},
      body: JSON.stringify({
        wallet,
        tx_hash: txHash,
        agent_tier: agentTier,
        agent_service_token: this.token,
        promotion_code: promotionCode,
      }),
    });
  }
}

module.exports = { CreditsClient };
