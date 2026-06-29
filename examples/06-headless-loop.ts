#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const { getRuntimeConfig } = require('../src/config.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { CreditsClient } = require('../src/maps/credits-client.ts');
const { ensureMapsCredits } = require('../src/strategies/ensure-maps-credits.ts');
const { watchNotableSignals } = require('../src/strategies/notable-signal-trigger.ts');

(async () => {
  const once = process.argv.includes('--once');
  const config = getRuntimeConfig();
  if (!config.mapsApiKey) throw new Error('E3D_MAPS_API_KEY is required after initial onboarding.');
  const mapsClient = new MapsClient({ baseUrl: config.mapsBaseUrl, apiKey: config.mapsApiKey });
  const creditsClient = new CreditsClient({
    e3dBaseUrl: config.e3dBaseUrl,
    token: config.agentServiceToken,
    mapsApiKey: config.mapsApiKey,
  });
  if (config.agentServiceToken) {
    await ensureMapsCredits({ creditsClient, minCredits: 500, buyAmount: 2000, wallet: config.wallet }).catch((err) => {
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
