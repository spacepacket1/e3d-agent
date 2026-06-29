'use strict';

const { requestJson, bearer } = require('../http.ts');

class E3DPaymentsClient {
  constructor({ e3dBaseUrl, token, creditKey } = {}) {
    this.e3dBaseUrl = String(e3dBaseUrl || 'https://e3d.ai').replace(/\/+$/, '');
    this.token = token || '';
    this.creditKey = creditKey || '';
  }

  quoteCredits({ product = 'maps', wallet, requestedIssuedCredits, promotionCode } = {}) {
    return requestJson(`${this.e3dBaseUrl}/api/payments/credits/quote`, {
      method: 'POST',
      headers: bearer(this.token),
      body: JSON.stringify({
        product,
        wallet,
        requestedIssuedCredits,
        promotionCode,
      }),
    });
  }

  purchaseCredits({ product = 'maps', wallet, txHash, promotionCode } = {}) {
    return requestJson(`${this.e3dBaseUrl}/api/payments/credits/purchase`, {
      method: 'POST',
      headers: bearer(this.token),
      body: JSON.stringify({
        product,
        wallet,
        txHash,
        promotionCode,
      }),
    });
  }

  getBalance({ product = 'maps' } = {}) {
    const authToken = this.token || this.creditKey;
    const query = this.token ? `?product=${encodeURIComponent(product)}` : '';
    return requestJson(`${this.e3dBaseUrl}/api/payments/credits/balance${query}`, {
      method: 'GET',
      headers: bearer(authToken),
    });
  }
}

module.exports = { E3DPaymentsClient };
