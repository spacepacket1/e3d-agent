#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const { getRuntimeConfig, saveCredentials } = require('../src/config.ts');
const { E3DPaymentsClient } = require('../src/e3d/payments-client.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { ensureMapsCredits, autoReplenishMapsCredits } = require('../src/strategies/ensure-maps-credits.ts');
const { hasDelegatedWallet } = require('../src/wallet/delegated.ts');
const { watchNotableSignals } = require('../src/strategies/notable-signal-trigger.ts');

(async () => {
  const once = process.argv.includes('--once');
  const config = getRuntimeConfig();
  const mapsBearerKey = config.mapsCreditKey || config.mapsApiKey;
  if (!mapsBearerKey) throw new Error('E3D_MAPS_CREDIT_KEY or E3D_MAPS_API_KEY is required after initial onboarding.');
  const mapsClient = new MapsClient({ baseUrl: config.mapsBaseUrl, apiKey: mapsBearerKey });
  const creditsClient = new E3DPaymentsClient({
    e3dBaseUrl: config.e3dBaseUrl,
    token: config.agentServiceToken,
    creditKey: config.mapsCreditKey,
  });

  const canAutoReplenish = hasDelegatedWallet(config) && config.allowDelegatedTransactions && Boolean(config.agentServiceToken);

  if (config.agentServiceToken) {
    await ensureMapsCredits({
      creditsClient,
      minCredits: 500,
      buyAmount: 2000,
      wallet: config.wallet,
      onLow: canAutoReplenish
        ? ({ buyAmount, wallet }) => autoReplenishMapsCredits({
            creditsClient,
            buyAmount,
            wallet,
            config,
            saveCredentials: (record) => saveCredentials(record),
          })
        : undefined,
    }).catch((err) => {
      console.warn(`Credit check skipped: ${err.message}`);
    });
  }

  await watchNotableSignals({
    mapsClient,
    minScore: 80,
    intervalMs: 60000,
    once,
    onSignal: async (signal) => console.log(JSON.stringify(signal)),
  });
})().catch((err) => {
  if (err.code === 'CAPABILITIES_EXPIRED') {
    console.error('Error: Maps API key capabilities expired. Run `e3d-agent maps issue-key` to refresh.');
  } else {
    console.error(err.message);
  }
  process.exit(1);
});
