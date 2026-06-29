'use strict';

async function ensureMapsCredits({ creditsClient, minCredits = 500, buyAmount = 2000, wallet, txHash } = {}) {
  const balance = await creditsClient.balance();
  const current = Number(balance.credits || balance.balance || balance.availableCredits || 0);
  if (current >= minCredits) return { ok: true, credits: current, action: 'none' };
  if (txHash) {
    return creditsClient.registerPurchase({ wallet, txHash });
  }
  console.log(`Maps credits below threshold: ${current} < ${minCredits}.`);
  console.log(`Buy ${buyAmount} issued credits with \`e3d-agent maps buy-credits --amount ${buyAmount}\`.`);
  return { ok: false, credits: current, action: 'manual_purchase_required', buyAmount };
}

module.exports = { ensureMapsCredits };
