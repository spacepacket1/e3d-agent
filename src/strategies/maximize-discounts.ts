'use strict';

function planDiscountActions(entitlements, { now = new Date(), refreshWindowDays = 7 } = {}) {
  const actions = [];
  const ladder = Array.isArray(entitlements && entitlements.nonStackingDiscounts)
    ? entitlements.nonStackingDiscounts
    : [];
  const availablePromo = ladder.find((item) => item.source === 'FIRST_100_AGENTS' && item.status !== 'applied');
  if (availablePromo && !entitlements.promoCapExhausted) {
    actions.push({ type: 'claim_promotion', code: 'FIRST_100_AGENTS', reason: 'Promotion is available.' });
  }
  const expires = entitlements && entitlements.capabilitiesExpiresAt
    ? new Date(entitlements.capabilitiesExpiresAt)
    : null;
  if (!expires || expires.getTime() - now.getTime() <= refreshWindowDays * 24 * 60 * 60 * 1000) {
    actions.push({ type: 'issue_maps_api_key', reason: 'Maps capabilities are missing or nearing expiry.' });
  }
  return actions;
}

module.exports = { planDiscountActions };
