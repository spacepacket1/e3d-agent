#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const { getRuntimeConfig } = require('../src/config.ts');
const { PromotionsClient } = require('../src/e3d/promotions-client.ts');

(async () => {
  const config = getRuntimeConfig();
  const client = new PromotionsClient({ baseUrl: config.e3dBaseUrl, token: config.agentServiceToken });
  console.log(JSON.stringify(await client.claim({ code: 'FIRST_100_AGENTS', wallet: config.wallet }), null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
