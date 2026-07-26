'use strict';

const { E3DPaymentsClient } = require('../e3d/payments-client.ts');

class CreditsClient {
  constructor(options = {}) {
    this.paymentsClient = new E3DPaymentsClient({
      e3dBaseUrl: options.e3dBaseUrl,
      token: options.token,
      creditKey: options.creditKey,
    });
  }

  balance() {
    return this.paymentsClient.getBalance({ product: 'maps' });
  }

  registerPurchase({ wallet, txHash, agentTier, paymentMethod, paymentChain, promotionCode } = {}) {
    return this.paymentsClient.purchaseCredits({
      product: 'maps',
      wallet,
      txHash,
      paymentMethod,
      paymentChain,
      promotionCode,
    });
  }
}

module.exports = { CreditsClient };
