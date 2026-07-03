'use strict';

require.extensions['.ts'] = require.extensions['.js'];

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');

const { requestJson } = require('../src/http.ts');
const { E3DPaymentsClient } = require('../src/e3d/payments-client.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { EntitlementsClient } = require('../src/e3d/entitlements-client.ts');
const { buyCreditsWithDeps } = require('../src/cli.ts');
const { assertDelegatedTransactionsAllowed } = require('../src/wallet/delegated.ts');
const { watchNotableSignals } = require('../src/strategies/notable-signal-trigger.ts');
const { ensureMapsCredits } = require('../src/strategies/ensure-maps-credits.ts');
const { saveCredentials, loadStore } = require('../src/config.ts');

test('requestJson attaches bearer-compatible headers and surfaces API error codes', async () => {
  const originalFetch = global.fetch;
  global.fetch = async (_url, options) => ({
    ok: false,
    status: 401,
    text: async () => JSON.stringify({ code: 'SERVICE_TOKEN_EXPIRED', message: 'expired' }),
    options,
  });
  await assert.rejects(
    () => requestJson('https://example.test', { method: 'GET' }),
    (err) => err.code === 'SERVICE_TOKEN_EXPIRED' && err.status === 401
  );
  global.fetch = originalFetch;
});

test('MapsClient calls paid notable endpoint with bearer API key', async () => {
  const originalFetch = global.fetch;
  let observed;
  global.fetch = async (url, options) => {
    observed = { url, options };
    return { ok: true, text: async () => JSON.stringify({ signals: [] }) };
  };
  const client = new MapsClient({ baseUrl: 'https://maps.example', apiKey: 'e3d_maps_test' });
  await client.notable({ minScore: 91, limit: 3 });
  assert.equal(observed.url, 'https://maps.example/api/maps/notable?min_score=91&limit=3');
  assert.equal(observed.options.headers.authorization, 'Bearer e3d_maps_test');
  global.fetch = originalFetch;
});

test('EntitlementsClient uses POST body for wallet resolution', async () => {
  const originalFetch = global.fetch;
  let observed;
  global.fetch = async (url, options) => {
    observed = { url, options };
    return { ok: true, text: async () => JSON.stringify({ wallet: '0xabc' }) };
  };
  const client = new EntitlementsClient({ baseUrl: 'https://e3d.example', token: 'e3d_svc_test' });
  await client.resolve({ wallet: '0x1111111111111111111111111111111111111111' });
  assert.equal(observed.url, 'https://e3d.example/api/entitlements/resolve');
  assert.match(observed.options.body, /0x1111111111111111111111111111111111111111/);
  global.fetch = originalFetch;
});

test('E3DPaymentsClient uses product payment endpoints', async () => {
  const originalFetch = global.fetch;
  const observed = [];
  global.fetch = async (url, options) => {
    observed.push({ url, options });
    return { ok: true, text: async () => JSON.stringify({ ok: true }) };
  };
  const client = new E3DPaymentsClient({ e3dBaseUrl: 'https://e3d.example', token: 'e3d_svc_test', creditKey: 'e3d_maps_pay_test' });
  await client.quoteCredits({ product: 'maps', wallet: '0xabc', requestedIssuedCredits: 1000, promotionCode: 'FIRST_100_AGENTS' });
  await client.purchaseCredits({ product: 'maps', wallet: '0xabc', txHash: '0x123', promotionCode: 'FIRST_100_AGENTS' });
  await client.getBalance({ product: 'maps' });
  assert.equal(observed[0].url, 'https://e3d.example/api/payments/credits/quote');
  assert.equal(observed[1].url, 'https://e3d.example/api/payments/credits/purchase');
  assert.equal(observed[2].url, 'https://e3d.example/api/payments/credits/balance?product=maps');
  assert.match(observed[0].options.body, /"requestedIssuedCredits":1000/);
  assert.match(observed[1].options.body, /"txHash":"0x123"/);
  global.fetch = originalFetch;
});

test('buyCredits quotes before printing transfer instructions', async () => {
  const calls = [];
  const lines = [];
  class FakePaymentsClient {
    async quoteCredits(payload) {
      calls.push(['quote', payload]);
      return {
        requiredWE3D: '0.1',
        appliedDiscountBps: 9000,
        discountSource: 'FIRST_100_AGENTS',
        payment: {
          chain: 'base',
          token: 'wE3D',
          tokenAddress: '0xtoken',
          treasuryAddress: '0xtreasury',
        },
      };
    }
    async purchaseCredits(payload) {
      calls.push(['purchase', payload]);
      return { status: 'ok', creditKey: 'e3d_maps_pay_test', wallet: payload.wallet };
    }
  }
  await buyCreditsWithDeps({
    e3dBaseUrl: 'https://e3d.example',
    agentServiceToken: 'e3d_svc_test',
    mapsCreditKey: '',
    wallet: '0x1111111111111111111111111111111111111111',
  }, {
    amount: '1000',
  }, {
    PaymentsClientClass: FakePaymentsClient,
    log: (line) => lines.push(line),
    saveCredentials: () => {
      throw new Error('saveCredentials should not run during quote flow');
    },
  });
  assert.deepEqual(calls.map(([name]) => name), ['quote']);
  assert.match(lines.join('\n'), /Send exactly 0.1 wE3D on base/);
  assert.match(lines.join('\n'), /0xtreasury/);
});

test('buyCredits registers purchase and saves returned payment credit key', async () => {
  const calls = [];
  const saved = [];
  class FakePaymentsClient {
    async purchaseCredits(payload) {
      calls.push(['purchase', payload]);
      return { status: 'ok', creditKey: 'e3d_maps_pay_test', wallet: payload.wallet };
    }
  }
  let printed;
  await buyCreditsWithDeps({
    e3dBaseUrl: 'https://e3d.example',
    agentServiceToken: 'e3d_svc_test',
    mapsCreditKey: '',
    wallet: '0x1111111111111111111111111111111111111111',
  }, {
    'tx-hash': '0x123',
  }, {
    PaymentsClientClass: FakePaymentsClient,
    saveCredentials: (record) => saved.push(record),
    printJson: (value) => { printed = value; },
  });
  assert.deepEqual(calls.map(([name]) => name), ['purchase']);
  assert.equal(saved[0].mapsCreditKey, 'e3d_maps_pay_test');
  assert.equal(printed.creditKey, 'e3d_maps_pay_test');
});

test('delegated transactions require second explicit opt-in', () => {
  assert.throws(
    () => assertDelegatedTransactionsAllowed(
      { delegatedPrivateKey: '0xkey', allowDelegatedTransactions: false },
      { chain: 'Base', contract: 'wE3D', method: 'transfer', destination: 'treasury', amount: '1 wE3D' },
      { yes: true }
    ),
    /E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true/
  );
});

test('watchNotableSignals invokes callback for matching signals once', async () => {
  const seen = [];
  await watchNotableSignals({
    once: true,
    mapsClient: { notable: async () => ({ signals: [{ id: 'a', notability: 90 }, { id: 'b', notability: 10 }] }) },
    filter: (signal) => Number(signal.notability) >= 80,
    onSignal: async (signal) => seen.push(signal.id),
  });
  assert.deepEqual(seen, ['a']);
});

test('MapsClient.route calls the route endpoint with bearer auth', async () => {
  const originalFetch = global.fetch;
  let observed;
  global.fetch = async (url, options) => {
    observed = { url, options };
    return { ok: true, text: async () => JSON.stringify({ routeId: 'r1', score: 72, status: 'normal' }) };
  };
  const client = new MapsClient({ baseUrl: 'https://maps.example', apiKey: 'e3d_maps_test' });
  const result = await client.route('r1');
  assert.equal(observed.url, 'https://maps.example/api/maps/route/r1');
  assert.equal(observed.options.headers.authorization, 'Bearer e3d_maps_test');
  assert.equal(result.routeId, 'r1');
  global.fetch = originalFetch;
});

test('ensureMapsCredits calls onLow when credits are below threshold', async () => {
  let onLowArgs;
  const result = await ensureMapsCredits({
    creditsClient: { getBalance: async () => ({ credits: 100 }) },
    minCredits: 500,
    buyAmount: 2000,
    wallet: '0xabc',
    onLow: (args) => { onLowArgs = args; return { ok: true, credits: 2100, action: 'replenished' }; },
  });
  assert.deepEqual(onLowArgs, { current: 100, buyAmount: 2000, wallet: '0xabc' });
  assert.equal(result.action, 'replenished');
});

test('ensureMapsCredits returns ok when credits meet threshold', async () => {
  let onLowCalled = false;
  const result = await ensureMapsCredits({
    creditsClient: { getBalance: async () => ({ credits: 1000 }) },
    minCredits: 500,
    onLow: () => { onLowCalled = true; },
  });
  assert.equal(result.ok, true);
  assert.equal(result.action, 'none');
  assert.equal(onLowCalled, false);
});

test('credential store writes wallet-keyed config with private permissions', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e3d-agent-test-'));
  const configPath = path.join(dir, 'config.json');
  saveCredentials({
    wallet: '0x1111111111111111111111111111111111111111',
    agentServiceToken: 'e3d_svc_test',
    mapsApiKey: 'e3d_maps_test',
  }, configPath);
  const store = loadStore(configPath);
  assert.equal(store['0x1111111111111111111111111111111111111111'].mapsApiKey, 'e3d_maps_test');
  const mode = fs.statSync(configPath).mode & 0o777;
  assert.equal(mode, 0o600);
});
