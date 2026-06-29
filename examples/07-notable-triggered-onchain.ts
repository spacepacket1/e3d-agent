#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const crypto = require('crypto');
const { getRuntimeConfig } = require('../src/config.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { assertDelegatedTransactionsAllowed } = require('../src/wallet/delegated.ts');
const { watchNotableSignals } = require('../src/strategies/notable-signal-trigger.ts');

const PLACEHOLDER = '0x0000000000000000000000000000000000000000';

function idempotencyKey(signal, target) {
  return crypto.createHash('sha256').update(`${signal.id || JSON.stringify(signal)}:${target}`).digest('hex');
}

async function onSignalAction(signal, config) {
  const target = process.env.E3D_AGENT_TARGET_CONTRACT || PLACEHOLDER;
  const allowlist = String(process.env.E3D_AGENT_CONTRACT_ALLOWLIST || '').split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
  if (target === PLACEHOLDER) throw new Error('Refusing to submit: E3D_AGENT_TARGET_CONTRACT is still the placeholder.');
  if (!allowlist.includes(target.toLowerCase())) throw new Error('Refusing to submit: target contract is not in E3D_AGENT_CONTRACT_ALLOWLIST.');
  if (Number(process.env.E3D_AGENT_CHAIN_ID || 1) !== 1) throw new Error('Refusing to submit: chainId mismatch.');
  assertDelegatedTransactionsAllowed(config, {
    chain: 'Ethereum mainnet',
    contract: target,
    method: 'recordSignal(uint256,string,string)',
    destination: target,
    amount: '0 ETH',
  }, { yes: process.argv.includes('--yes') });
  console.log(`Simulation required before submission. Idempotency key: ${idempotencyKey(signal, target)}`);
  console.log('Replace this stub with a viem simulateContract/writeContract call in your fork.');
}

(async () => {
  const config = getRuntimeConfig();
  const mapsClient = new MapsClient({ baseUrl: config.mapsBaseUrl, apiKey: config.mapsApiKey });
  await watchNotableSignals({
    mapsClient,
    minScore: 80,
    once: process.argv.includes('--once'),
    filter: (signal) => Number(signal.notability || signal.score || 0) >= 80,
    onSignal: (signal) => onSignalAction(signal, config),
  });
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
