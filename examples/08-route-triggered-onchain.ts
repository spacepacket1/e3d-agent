#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const crypto = require('crypto');
const { getRuntimeConfig } = require('../src/config.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { assertDelegatedTransactionsAllowed, getDelegatedAccount } = require('../src/wallet/delegated.ts');
const { monitorRouteConditions } = require('../src/strategies/route-condition-monitor.ts');

const PLACEHOLDER = '0x0000000000000000000000000000000000000000';

const RECORD_ROUTE_CHANGE_ABI = [{
  name: 'recordRouteChange',
  type: 'function',
  inputs: [
    { name: 'routeId', type: 'string' },
    { name: 'previousScore', type: 'uint256' },
    { name: 'currentScore', type: 'uint256' },
    { name: 'metadata', type: 'string' },
  ],
  outputs: [],
  stateMutability: 'nonpayable',
}];

function idempotencyKey(routeId, previousScore, currentScore) {
  return crypto.createHash('sha256').update(`${routeId}:${previousScore}:${currentScore}`).digest('hex');
}

async function onRouteChange({ routeId, current, previous, delta }, config) {
  const target = process.env.E3D_AGENT_TARGET_CONTRACT || PLACEHOLDER;
  const allowlist = String(process.env.E3D_AGENT_CONTRACT_ALLOWLIST || '')
    .split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
  const chainId = Number(process.env.E3D_AGENT_CHAIN_ID || 1);

  if (target === PLACEHOLDER) throw new Error('Refusing to submit: E3D_AGENT_TARGET_CONTRACT is still the placeholder.');
  if (!allowlist.includes(target.toLowerCase())) throw new Error('Refusing to submit: target contract is not in E3D_AGENT_CONTRACT_ALLOWLIST.');
  if (chainId !== 1) throw new Error(`Refusing to submit: chainId mismatch. Expected 1, got ${chainId}.`);

  const prevScore = Number(previous.score || 0);
  const currScore = Number(current.score || 0);
  const iKey = idempotencyKey(routeId, prevScore, currScore);

  assertDelegatedTransactionsAllowed(config, {
    chain: 'Ethereum mainnet',
    contract: target,
    method: 'recordRouteChange(string,uint256,uint256,string)',
    destination: target,
    amount: '0 ETH',
  }, { yes: process.argv.includes('--yes') });

  console.log(`Route ${routeId} delta ${delta.toFixed(2)} (${prevScore} → ${currScore}). Idempotency key: ${iKey}`);

  const { createPublicClient, createWalletClient, http } = await import('viem');
  const { mainnet } = await import('viem/chains');

  const account = await getDelegatedAccount(config.delegatedPrivateKey);
  const transport = config.rpcUrl ? http(config.rpcUrl) : http();
  const publicClient = createPublicClient({ chain: mainnet, transport });
  const walletClient = createWalletClient({ chain: mainnet, transport, account });

  const metadata = JSON.stringify({ iKey, routeId, delta, source: 'e3d-maps' });

  const { request } = await publicClient.simulateContract({
    address: target,
    abi: RECORD_ROUTE_CHANGE_ABI,
    functionName: 'recordRouteChange',
    args: [routeId, BigInt(prevScore), BigInt(currScore), metadata],
    account,
  });

  console.log('Simulation passed. Submitting transaction...');
  const hash = await walletClient.writeContract(request);
  console.log(`Transaction submitted: ${hash}`);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`Transaction reverted: ${hash}`);
  console.log(`Confirmed in block ${receipt.blockNumber}: ${hash}`);
}

(async () => {
  const config = getRuntimeConfig();
  const routeIds = String(process.env.E3D_AGENT_ROUTE_IDS || '')
    .split(',').map((v) => v.trim()).filter(Boolean);
  if (!routeIds.length) throw new Error('E3D_AGENT_ROUTE_IDS must be set to a comma-separated list of route IDs.');

  const mapsBearerKey = config.mapsCreditKey || config.mapsApiKey;
  if (!mapsBearerKey) throw new Error('E3D_MAPS_CREDIT_KEY or E3D_MAPS_API_KEY is required after initial onboarding.');
  const mapsClient = new MapsClient({ baseUrl: config.mapsBaseUrl, apiKey: mapsBearerKey });

  await monitorRouteConditions({
    routeIds,
    loadRoute: (routeId) => mapsClient.route(routeId),
    minDelta: Number(process.env.E3D_AGENT_MIN_DELTA || 5),
    intervalMs: 60000,
    once: process.argv.includes('--once'),
    onChange: (change) => onRouteChange(change, config),
  });
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
