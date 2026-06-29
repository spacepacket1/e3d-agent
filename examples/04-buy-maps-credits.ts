#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

/**
 * Example 04: Buy Maps credits (manual mode).
 *
 * Maps credits are purchased by sending wE3D on Base to the Maps treasury
 * address. The e3d-maps server verifies the on-chain transfer and issues
 * credits at the rate determined by your entitlement tier.
 *
 * This example handles both steps:
 *
 *   STEP A — Print payment instructions (no tx-hash yet):
 *     node examples/04-buy-maps-credits.ts
 *     node examples/04-buy-maps-credits.ts --amount 2000
 *
 *   STEP B — Register a completed transfer and receive credits:
 *     node examples/04-buy-maps-credits.ts --tx-hash 0x<confirmed-hash>
 *
 * For automated credit purchasing using a delegated wallet, see
 * docs/delegated-wallet.md. Automated mode requires explicit opt-in via
 * E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true and --yes flag.
 */

const { getRuntimeConfig } = require('../src/config.ts');
const { EntitlementsClient } = require('../src/e3d/entitlements-client.ts');
const { CreditsClient } = require('../src/maps/credits-client.ts');

(async () => {
  const config = getRuntimeConfig();

  if (!config.agentServiceToken) {
    console.error('No agent service token found. Run `e3d-agent wallet connect` or example 01 first.');
    process.exit(1);
  }

  const args = process.argv.slice(2);
  const amountArg = args.find((a) => a.startsWith('--amount=')) || '';
  const txHashArg = args.find((a) => a.startsWith('--tx-hash=')) || args.find((a) => /^0x[0-9a-fA-F]{64}$/.test(a));
  const amount = Number((amountArg.split('=')[1]) || process.env.CREDITS_AMOUNT || 1000);
  const txHash = txHashArg && txHashArg.startsWith('--') ? txHashArg.split('=')[1] : txHashArg;
  const promotionCode = process.env.E3D_PROMOTION_CODE || 'FIRST_100_AGENTS';

  const credits = new CreditsClient({
    e3dBaseUrl: config.e3dBaseUrl,
    token: config.agentServiceToken,
    mapsApiKey: config.mapsApiKey,
  });

  // Always show current balance.
  const balance = await credits.balance().catch(() => null);
  const currentCredits = balance ? (balance.credit_balance ?? balance.credits ?? 0) : '(unavailable)';
  console.log(`Current balance: ${currentCredits} credits`);

  if (txHash) {
    // STEP B: Register the completed on-chain transfer.
    // The server verifies the tx, applies any eligible discount, and issues credits.
    console.log(`Registering transfer ${txHash} (promo: ${promotionCode})...`);
    const result = await credits.registerPurchase({
      wallet: config.wallet,
      txHash,
      promotionCode,
    });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  // STEP A: Resolve entitlements to show the current discounted rate,
  // then print payment instructions.
  const ent = new EntitlementsClient({ baseUrl: config.e3dBaseUrl, token: config.agentServiceToken });
  const resolved = await ent.resolve({ wallet: config.wallet }).catch(() => null);
  const discountBps = resolved && resolved.capabilities ? (resolved.capabilities.mapsX402DiscountBps || 0) : 0;
  const effectiveRate = (1 - discountBps / 10000).toFixed(4);
  const treasury = process.env.MAPS_TREASURY_ADDRESS || '(set MAPS_TREASURY_ADDRESS)';

  console.log('');
  if (discountBps > 0) {
    const source = resolved && resolved.capabilities ? resolved.capabilities.discountSource : '';
    console.log(`Discount: ${discountBps} bps (${source}) — effective rate: ${effectiveRate}x`);
  } else {
    console.log('Discount: none (base rate)');
  }
  console.log('');
  console.log(`To purchase ${amount} credits:`);
  console.log(`  1. Send wE3D on Base to ${treasury}`);
  console.log(`     Amount: (${amount} × ${effectiveRate}) wE3D`);
  console.log(`  2. After the tx confirms, run:`);
  console.log(`     node examples/04-buy-maps-credits.ts --tx-hash 0x<hash>`);
  console.log('');
  console.log('Tip: claim the FIRST_100_AGENTS promotion first for 90% discount:');
  console.log('  node examples/03-claim-first-100-promo.ts');
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
