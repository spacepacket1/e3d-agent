'use strict';

require.extensions['.ts'] = require.extensions['.js'];

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');

const { requestJson } = require('../src/http.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { EntitlementsClient } = require('../src/e3d/entitlements-client.ts');
const { assertDelegatedTransactionsAllowed } = require('../src/wallet/delegated.ts');
const { watchNotableSignals } = require('../src/strategies/notable-signal-trigger.ts');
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
