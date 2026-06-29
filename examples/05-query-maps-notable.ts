#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const { getRuntimeConfig } = require('../src/config.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');

(async () => {
  const config = getRuntimeConfig();
  if (!config.mapsApiKey) throw new Error('Set E3D_MAPS_API_KEY or run `e3d-agent maps issue-key`.');
  const maps = new MapsClient({ baseUrl: config.mapsBaseUrl, apiKey: config.mapsApiKey });
  console.log(JSON.stringify(await maps.notable({ minScore: Number(process.env.MIN_SCORE || 80) }), null, 2));
})().catch((err) => {
  if (err.code === 'CAPABILITIES_EXPIRED') {
    console.error('Error: Maps API key capabilities expired. Run `e3d-agent maps issue-key` to refresh.');
  } else {
    console.error(err.message);
  }
  process.exit(1);
});
