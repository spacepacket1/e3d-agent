#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

/**
 * Example 04: Buy Maps credits (manual mode).
 *
 * Maps credits are purchased through E3D Product Payments. First request an
 * E3D quote for the desired issued-credit amount, then send the exact quoted
 * token amount, then register the confirmed transfer with E3D.
 *
 * This example handles both steps:
 *
 *   STEP A — Print payment instructions (no tx-hash yet):
 *     node examples/04-buy-maps-credits.ts
 *     node examples/04-buy-maps-credits.ts --amount 2000
 *     node examples/04-buy-maps-credits.ts --payment-method ethereum-e3d
 *
 *   STEP B — Register a completed transfer and receive credits:
 *     node examples/04-buy-maps-credits.ts --tx-hash 0x<confirmed-hash>
 *     node examples/04-buy-maps-credits.ts --tx-hash 0x<confirmed-hash> --payment-method ethereum-e3d
 *
 * For automated credit purchasing using a delegated wallet, see
 * docs/delegated-wallet.md. Automated mode requires explicit opt-in via
 * E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true and --yes flag.
 */

const { getRuntimeConfig } = require('../src/config.ts');
const { E3DPaymentsClient } = require('../src/e3d/payments-client.ts');

(async () => {
  const config = getRuntimeConfig();

  if (!config.agentServiceToken) {
    console.error('No agent service token found. Run `e3d-agent wallet connect` or example 01 first.');
    process.exit(1);
  }

  const args = process.argv.slice(2);
  const amountArg = args.find((a) => a.startsWith('--amount=')) || '';
  const txHashArg = args.find((a) => a.startsWith('--tx-hash=')) || args.find((a) => /^0x[0-9a-fA-F]{64}$/.test(a));
  const paymentMethodArg = args.find((a) => a.startsWith('--payment-method=')) || '';
  const amount = Number((amountArg.split('=')[1]) || process.env.CREDITS_AMOUNT || 1000);
  const txHash = txHashArg && txHashArg.startsWith('--') ? txHashArg.split('=')[1] : txHashArg;
  const paymentMethod = paymentMethodArg.split('=')[1] || process.env.E3D_PAYMENT_METHOD || '';
  const promotionCode = process.env.E3D_PROMOTION_CODE || 'FIRST_100_AGENTS';

  const credits = new E3DPaymentsClient({
    e3dBaseUrl: config.e3dBaseUrl,
    token: config.agentServiceToken,
    creditKey: config.mapsCreditKey,
  });

  // Always show current balance.
  const balance = await credits.getBalance({ product: 'maps' }).catch(() => null);
  const currentCredits = balance ? (balance.credits ?? balance.credit_balance ?? 0) : '(unavailable)';
  console.log(`Current balance: ${currentCredits} credits`);

  if (txHash) {
    // STEP B: Register the completed on-chain transfer.
    // The server verifies the tx, applies any eligible discount, and issues credits.
    console.log(`Registering transfer ${txHash} (promo: ${promotionCode})...`);
    const result = await credits.purchaseCredits({
      product: 'maps',
      wallet: config.wallet,
      txHash,
      paymentMethod,
      promotionCode,
    });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  // STEP A: Ask E3D for an exact quote, then print transfer instructions.
  const quote = await credits.quoteCredits({
    product: 'maps',
    wallet: config.wallet,
    requestedIssuedCredits: amount,
    promotionCode,
  });

  console.log('');
  console.log(`Discount: ${quote.appliedDiscountBps} bps${quote.discountSource ? ` (${quote.discountSource})` : ''}`);
  console.log('');
  const options = Array.isArray(quote.paymentOptions) ? quote.paymentOptions : [quote.payment];
  const normalized = String(paymentMethod || '').toLowerCase().replace(/_/g, '-');
  const payment = normalized
    ? options.find((option) => (
        String(option.id || '').toLowerCase() === normalized ||
        String(option.chain || '').toLowerCase() === normalized ||
        String(option.token || '').toLowerCase() === normalized
      ))
    : quote.payment;
  if (!payment) throw new Error(`Unsupported payment method: ${paymentMethod}`);
  const requiredAmount = payment.requiredAmount || (payment.token === 'E3D' ? quote.requiredE3D : quote.requiredWE3D);
  console.log(`To purchase ${amount} issued credits:`);
  console.log(`  1. Send exactly ${requiredAmount} ${payment.token} on ${payment.chain} to ${payment.treasuryAddress}`);
  console.log(`     Payment method: ${payment.id || payment.chain}`);
  console.log(`     Token address: ${payment.tokenAddress}`);
  console.log(`  2. After the tx confirms, run:`);
  console.log(`     node examples/04-buy-maps-credits.ts --tx-hash 0x<hash> --payment-method ${payment.id || payment.chain}`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
