#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];
const crypto = require('crypto');
const { getRuntimeConfig } = require('../src/config.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { assertDelegatedTransactionsAllowed, getDelegatedAccount } = require('../src/wallet/delegated.ts');
const { watchNotableSignals } = require('../src/strategies/notable-signal-trigger.ts');

const PLACEHOLDER = '0x0000000000000000000000000000000000000000';

const RECORD_SIGNAL_ABI = [{
  name: 'recordSignal',
  type: 'function',
  inputs: [
    { name: 'score', type: 'uint256' },
    { name: 'signalId', type: 'string' },
    { name: 'metadata', type: 'string' },
  ],
  outputs: [],
  stateMutability: 'nonpayable',
}];

function idempotencyKey(signal, target) {
  return crypto.createHash('sha256').update(`${signal.id || JSON.stringify(signal)}:${target}`).digest('hex');
}

async function onSignalAction(signal, config) {
  const target = process.env.E3D_AGENT_TARGET_CONTRACT || PLACEHOLDER;
  const allowlist = String(process.env.E3D_AGENT_CONTRACT_ALLOWLIST || '')
    .split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
  const chainId = Number(process.env.E3D_AGENT_CHAIN_ID || 1);

  if (target === PLACEHOLDER) throw new Error('Refusing to submit: E3D_AGENT_TARGET_CONTRACT is still the placeholder.');
  if (!allowlist.includes(target.toLowerCase())) throw new Error('Refusing to submit: target contract is not in E3D_AGENT_CONTRACT_ALLOWLIST.');
  if (chainId !== 1) throw new Error(`Refusing to submit: chainId mismatch. Expected 1, got ${chainId}.`);

  assertDelegatedTransactionsAllowed(config, {
    chain: 'Ethereum mainnet',
    contract: target,
    method: 'recordSignal(uint256,string,string)',
    destination: target,
    amount: '0 ETH',
  }, { yes: process.argv.includes('--yes') });

  const iKey = idempotencyKey(signal, target);
  console.log(`Idempotency key: ${iKey}`);

  const { createPublicClient, createWalletClient, http } = await import('viem');
  const { mainnet } = await import('viem/chains');

  const account = await getDelegatedAccount(config.delegatedPrivateKey);
  const transport = config.rpcUrl ? http(config.rpcUrl) : http();
  const publicClient = createPublicClient({ chain: mainnet, transport });
  const walletClient = createWalletClient({ chain: mainnet, transport, account });

  const score = BigInt(Math.round(Number(signal.notability || signal.score || 0)));
  const signalId = String(signal.id || '');
  const metadata = JSON.stringify({ iKey, score: Number(score), source: 'e3d-maps' });

  const { request } = await publicClient.simulateContract({
    address: target,
    abi: RECORD_SIGNAL_ABI,
    functionName: 'recordSignal',
    args: [score, signalId, metadata],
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
