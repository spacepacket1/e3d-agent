#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

const { getRuntimeConfig } = require('../src/config.ts');
const { EntitlementsClient } = require('../src/e3d/entitlements-client.ts');
const { E3DPaymentsClient } = require('../src/e3d/payments-client.ts');

function logWith(logger, level, message) {
  if (!logger) return;
  if (typeof logger === 'function') {
    logger(message);
    return;
  }
  if (typeof logger[level] === 'function') {
    logger[level](message);
    return;
  }
  if (typeof logger.log === 'function') logger.log(message);
}

function readArg(argv, name) {
  const prefixed = `--${name}=`;
  const inline = argv.find((value) => value.startsWith(prefixed));
  if (inline) return inline.slice(prefixed.length);
  const index = argv.indexOf(`--${name}`);
  if (index >= 0) return argv[index + 1] || '';
  return '';
}

function parseCliArgs(argv) {
  return {
    amount: readArg(argv, 'amount'),
    wallet: readArg(argv, 'wallet'),
    paymentMethod: readArg(argv, 'payment-method'),
    txHash: readArg(argv, 'tx-hash') || argv.find((value) => /^0x[0-9a-fA-F]{64}$/.test(value)) || '',
    promotionCode: readArg(argv, 'promotion-code') || process.env.E3D_PROMOTION_CODE || '',
  };
}

function requireString(value, label, helpText) {
  const text = String(value || '').trim();
  if (!text) {
    throw new Error(`${label} is required. ${helpText}`);
  }
  return text;
}

function requireCreditsAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Requested credit amount must be a positive number.');
  }
  return amount;
}

function normalizePaymentMethod(value) {
  return String(value || '').trim().toLowerCase().replace(/_/g, '-');
}

function listPaymentOptions(quote) {
  if (Array.isArray(quote && quote.paymentOptions) && quote.paymentOptions.length) {
    return quote.paymentOptions.filter(Boolean);
  }
  return quote && quote.payment ? [quote.payment] : [];
}

function requiredAmountForPayment(quote, payment) {
  if (payment && payment.requiredAmount != null) return String(payment.requiredAmount);
  if (payment && String(payment.token || '').toUpperCase() === 'WE3D' && quote && quote.requiredWE3D != null) {
    return String(quote.requiredWE3D);
  }
  if (payment && String(payment.token || '').toUpperCase() === 'E3D' && quote && quote.requiredE3D != null) {
    return String(quote.requiredE3D);
  }
  if (quote && quote.requiredAmount != null) return String(quote.requiredAmount);
  throw new Error('Quote did not include a transferable payment amount for the selected option.');
}

function selectPaymentOption(quote, paymentMethod) {
  const options = listPaymentOptions(quote);
  if (!options.length) throw new Error('Quote did not include any payment options.');
  const normalized = normalizePaymentMethod(paymentMethod);
  if (!normalized) return options[0];
  const payment = options.find((option) => (
    normalizePaymentMethod(option.id) === normalized ||
    normalizePaymentMethod(option.chain) === normalized ||
    normalizePaymentMethod(option.token) === normalized
  ));
  if (!payment) throw new Error(`Quote did not include the requested payment method: ${paymentMethod}`);
  return payment;
}

function summarizeEntitlements(entitlements) {
  if (!entitlements || typeof entitlements !== 'object') return { resolved: false };
  const summary = {};
  for (const key of ['wallet', 'tier', 'plan', 'discountBps', 'appliedDiscountBps', 'discountSource', 'promotionCode']) {
    if (entitlements[key] != null) summary[key] = entitlements[key];
  }
  if (entitlements.currentEntitlement != null) summary.currentEntitlement = entitlements.currentEntitlement;
  if (Array.isArray(entitlements.entitlements) && entitlements.entitlements.length) summary.entitlements = entitlements.entitlements;
  if (Array.isArray(entitlements.discounts) && entitlements.discounts.length) summary.discounts = entitlements.discounts;
  if (!Object.keys(summary).length) summary.resolved = true;
  return summary;
}

function extractPromotionCode(entitlements) {
  const candidates = [
    entitlements && entitlements.promotionCode,
    entitlements && entitlements.appliedPromotionCode,
    entitlements && entitlements.currentPromotion && entitlements.currentPromotion.code,
    entitlements && entitlements.discount && entitlements.discount.promotionCode,
  ];
  const value = candidates.find((candidate) => String(candidate || '').trim());
  return value ? String(value).trim() : '';
}

function normalizeTxEvidence(evidence) {
  if (!evidence) return '';
  if (typeof evidence === 'string') return evidence;
  return String(evidence.txHash || evidence.hash || '').trim();
}

async function buyMapsCreditsWithDeps({
  entitlementsClient,
  paymentsClient,
  executeTransfer,
  txHash,
  wallet,
  requestedIssuedCredits,
  paymentMethod,
  promotionCode,
  logger = console,
} = {}) {
  if (!entitlementsClient || typeof entitlementsClient.resolve !== 'function') {
    throw new Error('buyMapsCreditsWithDeps requires an entitlementsClient with resolve().');
  }
  if (!paymentsClient || typeof paymentsClient.quoteCredits !== 'function' || typeof paymentsClient.purchaseCredits !== 'function') {
    throw new Error('buyMapsCreditsWithDeps requires a paymentsClient with quoteCredits() and purchaseCredits().');
  }

  const requiredWallet = requireString(
    wallet,
    'Wallet address',
    'Pass wallet to buyMapsCreditsWithDeps or provide --wallet / existing local agent credentials.'
  );
  const creditAmount = requireCreditsAmount(requestedIssuedCredits);

  logWith(logger, 'info', `Inspecting entitlements for wallet ${requiredWallet}.`);
  const entitlements = await entitlementsClient.resolve({ wallet: requiredWallet });
  logWith(logger, 'info', `Current entitlement context: ${JSON.stringify(summarizeEntitlements(entitlements))}`);

  const authoritativePromotionCode = String(promotionCode || extractPromotionCode(entitlements) || '').trim();
  const quoteRequest = {
    product: 'maps',
    wallet: requiredWallet,
    requestedIssuedCredits: creditAmount,
  };
  if (authoritativePromotionCode) quoteRequest.promotionCode = authoritativePromotionCode;

  logWith(logger, 'info', `Requesting an authoritative quote for ${creditAmount} Maps credits.`);
  const quote = await paymentsClient.quoteCredits(quoteRequest);
  const payment = selectPaymentOption(quote, paymentMethod);
  const selectedPaymentMethod = String(payment.id || paymentMethod || payment.chain || '').trim();
  const transferDetails = {
    chain: String(payment.chain || ''),
    token: String(payment.token || ''),
    tokenAddress: String(payment.tokenAddress || ''),
    treasuryAddress: String(payment.treasuryAddress || ''),
    requiredAmount: requiredAmountForPayment(quote, payment),
    paymentMethodId: selectedPaymentMethod,
  };

  logWith(
    logger,
    'info',
    `Selected payment option ${transferDetails.paymentMethodId}: send ${transferDetails.requiredAmount} ${transferDetails.token} on ${transferDetails.chain} to ${transferDetails.treasuryAddress}.`
  );

  const providedTxHash = normalizeTxEvidence(txHash);
  let finalTxHash = providedTxHash;
  if (finalTxHash) {
    logWith(logger, 'info', `Using externally confirmed transaction evidence: ${finalTxHash}.`);
  } else if (typeof executeTransfer === 'function') {
    logWith(logger, 'info', 'Executing the quoted transfer through the injected wallet executor.');
    const evidence = await executeTransfer(transferDetails);
    finalTxHash = normalizeTxEvidence(evidence);
    if (!finalTxHash) throw new Error('executeTransfer must return transaction evidence containing txHash or hash.');
  } else {
    throw new Error(
      'No transfer executor was supplied. Inject executeTransfer when embedding this example, or pass --tx-hash from an externally signed and confirmed wallet transfer. This example does not accept secret wallet credentials for local signing.'
    );
  }

  const purchaseRequest = {
    product: 'maps',
    wallet: requiredWallet,
    txHash: finalTxHash,
    paymentMethod: selectedPaymentMethod,
    paymentChain: transferDetails.chain,
  };
  if (authoritativePromotionCode) purchaseRequest.promotionCode = authoritativePromotionCode;

  logWith(logger, 'info', `Submitting the confirmed transfer to E3D Product Payments for ${selectedPaymentMethod}.`);
  const purchaseResult = await paymentsClient.purchaseCredits(purchaseRequest);

  logWith(logger, 'info', 'Maps credit key issued. Store it in secure local storage or E3D_MAPS_CREDIT_KEY.');
  logWith(logger, 'info', 'Reissue Maps API keys after relevant on-chain state changes because capabilities are snapshotted at issuance.');

  return {
    entitlements,
    quote,
    payment,
    txHash: finalTxHash,
    purchaseResult,
  };
}

async function main(argv = process.argv.slice(2)) {
  const config = getRuntimeConfig();
  const args = parseCliArgs(argv);
  const agentServiceToken = requireString(
    config.agentServiceToken,
    'E3D agent service token',
    'Set E3D_AGENT_SERVICE_TOKEN or configure it through the existing local agent credentials.'
  );
  const wallet = requireString(
    args.wallet || config.wallet,
    'Wallet address',
    'Pass --wallet or configure it through the existing local agent credentials.'
  );
  const requestedIssuedCredits = args.amount || process.env.CREDITS_AMOUNT || '1000';

  const entitlementsClient = new EntitlementsClient({
    baseUrl: config.e3dBaseUrl,
    token: agentServiceToken,
  });
  const paymentsClient = new E3DPaymentsClient({
    e3dBaseUrl: config.e3dBaseUrl,
    token: agentServiceToken,
    creditKey: config.mapsCreditKey,
  });

  await buyMapsCreditsWithDeps({
    entitlementsClient,
    paymentsClient,
    txHash: args.txHash,
    wallet,
    requestedIssuedCredits,
    paymentMethod: args.paymentMethod,
    promotionCode: args.promotionCode,
    logger: console,
  });
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = {
  buyMapsCreditsWithDeps,
  main,
};
