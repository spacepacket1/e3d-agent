#!/usr/bin/env node
'use strict';

require.extensions['.ts'] = require.extensions['.js'];
const { main } = require('../src/cli.ts');

main(process.argv.slice(2)).catch((err) => {
  if (err && err.code === 'SERVICE_TOKEN_EXPIRED') {
    console.error('Error: agent service token expired. Run `e3d-agent wallet connect` to re-authenticate.');
    process.exit(1);
  }
  if (err && err.code === 'CAPABILITIES_EXPIRED') {
    console.error('Error: Maps API key capabilities expired. Run `e3d-agent maps issue-key` to refresh.');
    process.exit(1);
  }
  console.error(err && err.message ? err.message : String(err));
  process.exit(1);
});
