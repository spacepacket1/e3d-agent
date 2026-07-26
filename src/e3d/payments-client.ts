'use strict';

const { requestJson, optionalBearer, e3dApiUrl } = require('../http.ts');

class E3DPaymentsClient {
  constructor({ e3dBaseUrl, token, creditKey } = {}) {
    this.e3dBaseUrl = String(e3dBaseUrl || 'https://e3d.ai').replace(/\/+$/, '');
    this.token = token || '';
    this.creditKey = creditKey || '';
  }

  quoteCredits({ product = 'maps', wallet, requestedIssuedCredits, promotionCode } = {}) {
    return requestJson(e3dApiUrl(this.e3dBaseUrl, '/payments/credits/quote'), {
      method: 'POST',
      headers: optionalBearer(this.token),
      body: JSON.stringify({
        product,
        wallet,
        requestedIssuedCredits,
        promotionCode,
      }),
    });
  }

  purchaseCredits({ product = 'maps', wallet, txHash, paymentMethod, paymentChain, promotionCode } = {}) {
    return requestJson(e3dApiUrl(this.e3dBaseUrl, '/payments/credits/purchase'), {
      method: 'POST',
      headers: optionalBearer(this.token),
      body: JSON.stringify({
        product,
        wallet,
        txHash,
        paymentMethod,
        paymentChain,
        promotionCode,
      }),
    });
  }

  getBalance({ product = 'maps' } = {}) {
    const authToken = this.token || this.creditKey;
    const query = this.token ? `?product=${encodeURIComponent(product)}` : '';
    return requestJson(`${e3dApiUrl(this.e3dBaseUrl, '/payments/credits/balance')}${query}`, {
      method: 'GET',
      headers: optionalBearer(authToken),
    });
  }
}

module.exports = { E3DPaymentsClient };
