#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const { getRuntimeConfig } = require('../src/config.ts');
const { EntitlementsClient } = require('../src/e3d/entitlements-client.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');

(async () => {
  const config = getRuntimeConfig();
  if (!config.agentServiceToken) throw new Error('Set E3D_AGENT_SERVICE_TOKEN or run wallet onboarding first.');
  const entitlements = new EntitlementsClient({ baseUrl: config.e3dBaseUrl, token: config.agentServiceToken });
  console.log(JSON.stringify(await entitlements.resolve({ wallet: config.wallet }), null, 2));
  const maps = new MapsClient({ baseUrl: config.mapsBaseUrl });
  console.log(JSON.stringify(await maps.freeHealth(), null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
