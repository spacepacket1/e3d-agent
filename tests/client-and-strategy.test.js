'use strict';

require.extensions['.ts'] = require.extensions['.js'];

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');

const { requestJson, e3dApiUrl } = require('../src/http.ts');
const { E3DPaymentsClient } = require('../src/e3d/payments-client.ts');
const { MapsClient } = require('../src/maps/maps-client.ts');
const { EntitlementsClient } = require('../src/e3d/entitlements-client.ts');
const { Pod2VidClient } = require('../src/pod2vid/pod2vid-client.ts');
const { buyMapsCreditsWithDeps } = require('../examples/04-buy-maps-credits.ts');
const { buyCreditsWithDeps, buildPod2VidJobRequest, buildRevisionRequest, main } = require('../src/cli.ts');
const { assertDelegatedTransactionsAllowed } = require('../src/wallet/delegated.ts');
const { watchNotableSignals } = require('../src/strategies/notable-signal-trigger.ts');
const { ensureMapsCredits } = require('../src/strategies/ensure-maps-credits.ts');
const { saveCredentials, loadStore } = require('../src/config.ts');

function withEnv(patch, fn) {
  const previous = {};
  for (const [key, value] of Object.entries(patch)) {
    previous[key] = process.env[key];
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [key, value] of Object.entries(previous)) {
        if (value == null) delete process.env[key];
        else process.env[key] = value;
      }
    });
}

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

test('e3dApiUrl supports production API root and local server root', () => {
  assert.equal(
    e3dApiUrl('https://e3d.ai', '/payments/credits/quote'),
    'https://e3d.ai/api/payments/credits/quote'
  );
  assert.equal(
    e3dApiUrl('http://127.0.0.1:3001', '/payments/credits/quote'),
    'http://127.0.0.1:3001/api/payments/credits/quote'
  );
  assert.equal(
    e3dApiUrl('https://e3d.example', '/api/payments/credits/quote'),
    'https://e3d.example/api/payments/credits/quote'
  );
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
  await client.purchaseCredits({
    product: 'maps',
    wallet: '0xabc',
    txHash: '0x123',
    paymentMethod: 'ethereum-e3d',
    promotionCode: 'FIRST_100_AGENTS',
  });
  await client.getBalance({ product: 'maps' });
  assert.equal(observed[0].url, 'https://e3d.example/api/payments/credits/quote');
  assert.equal(observed[1].url, 'https://e3d.example/api/payments/credits/purchase');
  assert.equal(observed[2].url, 'https://e3d.example/api/payments/credits/balance?product=maps');
  assert.match(observed[0].options.body, /"requestedIssuedCredits":1000/);
  assert.match(observed[1].options.body, /"txHash":"0x123"/);
  assert.match(observed[1].options.body, /"paymentMethod":"ethereum-e3d"/);
  global.fetch = originalFetch;
});

test('buyMapsCreditsWithDeps resolves entitlements, quotes, executes transfer, and purchases in order', async () => {
  const calls = [];
  const logs = [];
  const entitlementsClient = {
    async resolve(payload) {
      calls.push(['resolve', payload]);
      return {
        tier: 'pilot',
        discountBps: 250,
        discountSource: 'pilot-tier',
      };
    },
  };
  const paymentsClient = {
    async quoteCredits(payload) {
      calls.push(['quote', payload]);
      return {
        payment: {
          id: 'ethereum-e3d',
          chain: 'ethereum',
          token: 'E3D',
          requiredAmount: '42',
          tokenAddress: '0x6488861b401F427D13B6619C77C297366bCf6386',
          treasuryAddress: '0x1A8Ab4B4EaC001185fAD1b6E31D8C0675B9BEcbF',
        },
      };
    },
    async purchaseCredits(payload) {
      calls.push(['purchase', payload]);
      return {
        status: 'ok',
        creditKey: 'e3d_maps_pay_secret_value',
      };
    },
  };
  const executeTransfer = async (payload) => {
    calls.push(['executeTransfer', payload]);
    return { txHash: '0xabc123' };
  };

  const result = await buyMapsCreditsWithDeps({
    entitlementsClient,
    paymentsClient,
    executeTransfer,
    wallet: '0x1111111111111111111111111111111111111111',
    requestedIssuedCredits: 2500,
    paymentMethod: 'ethereum-e3d',
    logger: (line) => logs.push(line),
  });

  assert.deepEqual(calls.map(([name]) => name), ['resolve', 'quote', 'executeTransfer', 'purchase']);
  assert.deepEqual(calls[1][1], {
    product: 'maps',
    wallet: '0x1111111111111111111111111111111111111111',
    requestedIssuedCredits: 2500,
  });
  assert.deepEqual(calls[2][1], {
    chain: 'ethereum',
    token: 'E3D',
    tokenAddress: '0x6488861b401F427D13B6619C77C297366bCf6386',
    treasuryAddress: '0x1A8Ab4B4EaC001185fAD1b6E31D8C0675B9BEcbF',
    requiredAmount: '42',
    paymentMethodId: 'ethereum-e3d',
  });
  assert.deepEqual(calls[3][1], {
    product: 'maps',
    wallet: '0x1111111111111111111111111111111111111111',
    txHash: '0xabc123',
    paymentMethod: 'ethereum-e3d',
    paymentChain: 'ethereum',
  });
  assert.equal(result.txHash, '0xabc123');
  assert.equal(result.purchaseResult.creditKey, 'e3d_maps_pay_secret_value');
  assert.ok(logs.some((line) => /Inspecting entitlements/.test(line)));
  assert.ok(logs.some((line) => /Maps credit key issued/.test(line)));
  assert.ok(logs.every((line) => !line.includes('e3d_maps_pay_secret_value')));
});

test('buyMapsCreditsWithDeps accepts an externally confirmed tx hash without calling executeTransfer', async () => {
  const calls = [];
  const entitlementsClient = {
    async resolve(payload) {
      calls.push(['resolve', payload]);
      return { tier: 'pilot' };
    },
  };
  const paymentsClient = {
    async quoteCredits(payload) {
      calls.push(['quote', payload]);
      return {
        paymentOptions: [
          {
            id: 'base-we3d',
            chain: 'base',
            token: 'wE3D',
            requiredAmount: '5',
            tokenAddress: '0xwe3d',
            treasuryAddress: '0xtreasury',
          },
        ],
      };
    },
    async purchaseCredits(payload) {
      calls.push(['purchase', payload]);
      return { status: 'ok', creditKey: 'e3d_maps_pay_hidden' };
    },
  };

  await buyMapsCreditsWithDeps({
    entitlementsClient,
    paymentsClient,
    txHash: '0xdef456',
    wallet: '0x1111111111111111111111111111111111111111',
    requestedIssuedCredits: 1000,
    paymentMethod: 'base-we3d',
    logger: () => {},
  });

  assert.deepEqual(calls.map(([name]) => name), ['resolve', 'quote', 'purchase']);
  assert.equal(calls[2][1].txHash, '0xdef456');
  assert.equal(calls[2][1].paymentMethod, 'base-we3d');
  assert.equal(calls[2][1].paymentChain, 'base');
});

test('buyMapsCreditsWithDeps fails clearly when no executor or tx hash is provided', async () => {
  const calls = [];
  const entitlementsClient = {
    async resolve(payload) {
      calls.push(['resolve', payload]);
      return { tier: 'pilot' };
    },
  };
  const paymentsClient = {
    async quoteCredits(payload) {
      calls.push(['quote', payload]);
      return {
        payment: {
          id: 'ethereum-e3d',
          chain: 'ethereum',
          token: 'E3D',
          requiredAmount: '9',
          tokenAddress: '0xtoken',
          treasuryAddress: '0xtreasury',
        },
      };
    },
    async purchaseCredits(payload) {
      calls.push(['purchase', payload]);
      return payload;
    },
  };

  await assert.rejects(
    () => buyMapsCreditsWithDeps({
      entitlementsClient,
      paymentsClient,
      wallet: '0x1111111111111111111111111111111111111111',
      requestedIssuedCredits: 1000,
      paymentMethod: 'ethereum-e3d',
      logger: () => {},
    }),
    /Inject executeTransfer.*--tx-hash.*does not accept secret wallet credentials/i
  );
  assert.deepEqual(calls.map(([name]) => name), ['resolve', 'quote']);
});

test('buyCredits quotes before printing transfer instructions', async () => {
  const calls = [];
  const lines = [];
  class FakePaymentsClient {
    async quoteCredits(payload) {
      calls.push(['quote', payload]);
      return {
        requiredWE3D: '0.1',
        requiredE3D: '0.1',
        appliedDiscountBps: 9000,
        discountSource: 'FIRST_100_AGENTS',
        payment: {
          id: 'base-we3d',
          chain: 'base',
          token: 'wE3D',
          requiredAmount: '0.1',
          tokenAddress: '0xtoken',
          treasuryAddress: '0xtreasury',
        },
        paymentOptions: [
          {
            id: 'base-we3d',
            chain: 'base',
            token: 'wE3D',
            requiredAmount: '0.1',
            tokenAddress: '0xtoken',
            treasuryAddress: '0xtreasury',
          },
          {
            id: 'ethereum-e3d',
            chain: 'ethereum',
            token: 'E3D',
            requiredAmount: '0.1',
            tokenAddress: '0xe3d',
            treasuryAddress: '0xtreasury',
          },
        ],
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
  assert.match(lines.join('\n'), /Payment methods: base-we3d/);
  assert.match(lines.join('\n'), /0xtreasury/);
});

test('buyCredits can quote Ethereum E3D payment instructions', async () => {
  const calls = [];
  const lines = [];
  class FakePaymentsClient {
    async quoteCredits(payload) {
      calls.push(['quote', payload]);
      return {
        requiredWE3D: '1',
        requiredE3D: '1',
        appliedDiscountBps: 0,
        payment: {
          id: 'base-we3d',
          chain: 'base',
          token: 'wE3D',
          requiredAmount: '1',
          tokenAddress: '0xwe3d',
          treasuryAddress: '0xtreasury',
        },
        paymentOptions: [
          {
            id: 'base-we3d',
            chain: 'base',
            token: 'wE3D',
            requiredAmount: '1',
            tokenAddress: '0xwe3d',
            treasuryAddress: '0xtreasury',
          },
          {
            id: 'ethereum-e3d',
            chain: 'ethereum',
            token: 'E3D',
            requiredAmount: '1',
            tokenAddress: '0xe3d',
            treasuryAddress: '0xtreasury',
          },
        ],
      };
    }
  }
  await buyCreditsWithDeps({
    e3dBaseUrl: 'https://e3d.example',
    agentServiceToken: 'e3d_svc_test',
    mapsCreditKey: '',
    wallet: '0x1111111111111111111111111111111111111111',
  }, {
    amount: '1000',
    'payment-method': 'ethereum-e3d',
  }, {
    PaymentsClientClass: FakePaymentsClient,
    log: (line) => lines.push(line),
    saveCredentials: () => {
      throw new Error('saveCredentials should not run during quote flow');
    },
  });
  assert.deepEqual(calls.map(([name]) => name), ['quote']);
  assert.match(lines.join('\n'), /Selected payment method: ethereum-e3d/);
  assert.match(lines.join('\n'), /Send exactly 1 E3D on ethereum/);
  assert.match(lines.join('\n'), /--payment-method ethereum-e3d/);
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
    'payment-method': 'ethereum-e3d',
  }, {
    PaymentsClientClass: FakePaymentsClient,
    saveCredentials: (record) => saved.push(record),
    printJson: (value) => { printed = value; },
  });
  assert.deepEqual(calls.map(([name]) => name), ['purchase']);
  assert.equal(calls[0][1].paymentMethod, 'ethereum-e3d');
  assert.equal(saved[0].mapsCreditKey, 'e3d_maps_pay_test');
  assert.equal(printed.creditKey, 'e3d_maps_pay_test');
});

test('buyCredits can target cast product and save pod2vid credit keys', async () => {
  const calls = [];
  const saved = [];
  class FakePaymentsClient {
    async purchaseCredits(payload) {
      calls.push(['purchase', payload]);
      return { status: 'ok', creditKey: 'e3d_pod2vid_pay_test', wallet: payload.wallet };
    }
  }
  await buyCreditsWithDeps({
    e3dBaseUrl: 'https://e3d.example',
    agentServiceToken: 'e3d_svc_test',
    pod2vidCreditKey: '',
    wallet: '0x1111111111111111111111111111111111111111',
  }, {
    'tx-hash': '0x123',
    'payment-method': 'base-we3d',
  }, {
    product: 'cast',
    PaymentsClientClass: FakePaymentsClient,
    saveCredentials: (record) => saved.push(record),
    printJson: () => {},
  });
  assert.equal(calls[0][1].product, 'cast');
  assert.equal(saved[0].pod2vidCreditKey, 'e3d_pod2vid_pay_test');
});

test('buyCredits automated send requires delegated transaction approval', async () => {
  class FakePaymentsClient {
    async quoteCredits() {
      return {
        requiredE3D: '1',
        payment: {
          id: 'ethereum-e3d',
          chain: 'ethereum',
          token: 'E3D',
          requiredAmount: '1',
          tokenAddress: '0x6488861b401F427D13B6619C77C297366bCf6386',
          treasuryAddress: '0x1A8Ab4B4EaC001185fAD1b6E31D8C0675B9BEcbF',
        },
        paymentOptions: [],
      };
    }
  }
  await assert.rejects(
    () => buyCreditsWithDeps({
      e3dBaseUrl: 'https://e3d.example',
      agentServiceToken: 'e3d_svc_test',
      mapsCreditKey: '',
      wallet: '0x1111111111111111111111111111111111111111',
      delegatedPrivateKey: '0xkey',
      allowDelegatedTransactions: false,
      ethereumRpcUrl: 'https://rpc.example',
    }, {
      amount: '1000',
      send: true,
      yes: true,
      'payment-method': 'ethereum-e3d',
    }, {
      PaymentsClientClass: FakePaymentsClient,
      log: () => {},
    }),
    /E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true/
  );
});

test('buyCredits automated send transfers token then registers tx hash', async () => {
  const calls = [];
  const saved = [];
  let printed;
  class FakePaymentsClient {
    async quoteCredits(payload) {
      calls.push(['quote', payload]);
      return {
        requiredE3D: '1',
        appliedDiscountBps: 0,
        payment: {
          id: 'ethereum-e3d',
          chain: 'ethereum',
          token: 'E3D',
          requiredAmount: '1',
          tokenAddress: '0x6488861b401F427D13B6619C77C297366bCf6386',
          treasuryAddress: '0x1A8Ab4B4EaC001185fAD1b6E31D8C0675B9BEcbF',
        },
        paymentOptions: [{
          id: 'ethereum-e3d',
          chain: 'ethereum',
          token: 'E3D',
          requiredAmount: '1',
          tokenAddress: '0x6488861b401F427D13B6619C77C297366bCf6386',
          treasuryAddress: '0x1A8Ab4B4EaC001185fAD1b6E31D8C0675B9BEcbF',
        }],
      };
    }
    async purchaseCredits(payload) {
      calls.push(['purchase', payload]);
      return { status: 'ok', creditKey: 'e3d_maps_pay_auto', wallet: payload.wallet };
    }
  }

  await buyCreditsWithDeps({
    e3dBaseUrl: 'https://e3d.example',
    agentServiceToken: 'e3d_svc_test',
    mapsCreditKey: '',
    wallet: '0x1111111111111111111111111111111111111111',
    delegatedPrivateKey: '0xkey',
    allowDelegatedTransactions: true,
    ethereumRpcUrl: 'https://rpc.example',
  }, {
    amount: '1000',
    send: true,
    yes: true,
    'payment-method': 'ethereum-e3d',
  }, {
    PaymentsClientClass: FakePaymentsClient,
    saveCredentials: (record) => saved.push(record),
    printJson: (value) => { printed = value; },
    log: () => {},
    assertDelegatedTransactionsAllowed: (_config, tx, options) => {
      calls.push(['assert', { tx, options }]);
    },
    sendErc20Transfer: async (payload) => {
      calls.push(['transfer', payload]);
      return { hash: '0xabc123' };
    },
  });

  assert.deepEqual(calls.map(([name]) => name), ['quote', 'assert', 'transfer', 'purchase']);
  assert.equal(calls[2][1].chain, 'ethereum');
  assert.equal(calls[2][1].amount, '1');
  assert.equal(calls[3][1].txHash, '0xabc123');
  assert.equal(calls[3][1].paymentMethod, 'ethereum-e3d');
  assert.equal(saved[0].mapsCreditKey, 'e3d_maps_pay_auto');
  assert.equal(printed.creditKey, 'e3d_maps_pay_auto');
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

test('buildPod2VidJobRequest parses transcript files and webhook flag', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e3d-agent-pod2vid-'));
  const transcriptPath = path.join(dir, 'script.txt');
  fs.writeFileSync(transcriptPath, 'Speaker 1: hello\n');
  const payload = buildPod2VidJobRequest({
    transcript: transcriptPath,
    preset: 'transcript_short',
    webhook: 'https://agent.example.com/hooks/pod2vid',
    'subtitle-style': 'bold_mobile',
    'dry-run': true,
  });
  assert.equal(payload.input.kind, 'transcript');
  assert.match(payload.input.text, /Speaker 1: hello/);
  assert.equal(payload.webhookUrl, 'https://agent.example.com/hooks/pod2vid');
  assert.equal(payload.options.subtitleStyle, 'bold_mobile');
  assert.equal(payload.options.dryRun, true);
});

test('buildRevisionRequest limits Phase 5 revision types', () => {
  assert.deepEqual(buildRevisionRequest({
    type: 'subtitle_style',
    'subtitle-style': 'bold_mobile',
  }), {
    revisionType: 'subtitle_style',
    options: {
      subtitleStyle: 'bold_mobile',
    },
  });
  assert.throws(() => buildRevisionRequest({ type: 'voice' }), /Phase 5 supports revision types/);
});

test('Pod2VidClient uses expected endpoints and upgrades 402 errors', async () => {
  const originalFetch = global.fetch;
  const observed = [];
  global.fetch = async (url, options) => {
    observed.push({ url, options });
    if (url.endsWith('/jobs/pod2vid_job_1/artifacts/artifact_1')) {
      return {
        ok: true,
        arrayBuffer: async () => Buffer.from('artifact-bytes'),
      };
    }
    if (url.endsWith('/jobs/quote')) {
      return {
        ok: false,
        status: 402,
        text: async () => JSON.stringify({
          code: 'INSUFFICIENT_CREDITS',
          message: 'buy more credits',
          upgradePath: 'e3d-agent pod2vid buy-credits --amount 1000',
          getE3DUrl: 'https://e3d.ai/token',
        }),
      };
    }
    return {
      ok: true,
      text: async () => JSON.stringify({ ok: true, jobId: 'pod2vid_job_1', artifacts: [{ artifactId: 'artifact_1' }] }),
    };
  };

  const client = new Pod2VidClient({
    baseUrl: 'https://pod2vid.example',
    creditKey: 'e3d_pod2vid_pay_test',
    token: 'e3d_svc_test',
  });

  await assert.rejects(
    () => client.quoteJob({ preset: 'youtube' }),
    (err) => err.status === 402 && /buy-credits/.test(err.upgradePath)
  );
  await client.createJob({ preset: 'youtube' }, { idempotencyKey: 'abc123' });
  await client.reviseJob('pod2vid_job_1', { revisionType: 'subtitle_style', options: { subtitleStyle: 'bold_mobile' } }, { idempotencyKey: 'revise123' });
  await client.archiveJob('pod2vid_job_1', { include: ['video'], strict: false });
  const bytes = await client.downloadArtifact('pod2vid_job_1', 'artifact_1');

  assert.equal(observed[1].url, 'https://pod2vid.example/api/cast/jobs');
  assert.equal(observed[1].options.headers.authorization, 'Bearer e3d_pod2vid_pay_test');
  assert.equal(observed[1].options.headers['idempotency-key'], 'abc123');
  assert.equal(observed[2].url, 'https://pod2vid.example/api/cast/jobs/pod2vid_job_1/revise');
  assert.equal(observed[3].url, 'https://pod2vid.example/api/cast/jobs/pod2vid_job_1/archive-ipfs');
  assert.equal(bytes.toString('utf8'), 'artifact-bytes');
  global.fetch = originalFetch;
});

test('main runs pod2vid render --dry-run --wait against a mock server flow', async () => {
  const originalFetch = global.fetch;
  const originalLog = console.log;
  const lines = [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e3d-agent-pod2vid-render-'));
  const transcriptPath = path.join(dir, 'script.txt');
  fs.writeFileSync(transcriptPath, 'Speaker 1: render me\n');
  let statusPolls = 0;
  global.fetch = async (url, options) => {
    if (url === 'http://127.0.0.1:4311/api/cast/jobs') {
      const body = JSON.parse(options.body);
      assert.equal(body.webhookUrl, 'https://agent.example.com/hooks/pod2vid');
      assert.equal(body.options.dryRun, true);
      return {
        ok: true,
        text: async () => JSON.stringify({ jobId: 'pod2vid_job_mock', status: 'queued' }),
      };
    }
    if (url === 'http://127.0.0.1:4311/api/cast/jobs/pod2vid_job_mock') {
      statusPolls += 1;
      return {
        ok: true,
        text: async () => JSON.stringify({
          jobId: 'pod2vid_job_mock',
          status: statusPolls > 1 ? 'completed' : 'processing',
        }),
      };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };
  console.log = (line) => lines.push(line);

  await withEnv({
    E3D_POD2VID_BASE_URL: 'http://127.0.0.1:4311',
    E3D_POD2VID_CREDIT_KEY: 'e3d_pod2vid_pay_test',
    E3D_AGENT_SERVICE_TOKEN: 'e3d_svc_test',
  }, async () => {
    await main([
      'pod2vid',
      'render',
      '--transcript',
      transcriptPath,
      '--preset',
      'transcript_short',
      '--webhook',
      'https://agent.example.com/hooks/pod2vid',
      '--dry-run',
      '--wait',
      '--poll-ms',
      '1',
      '--timeout-ms',
      '100',
    ]);
  });

  const rendered = JSON.parse(lines.join('\n'));
  assert.equal(rendered.submitted.jobId, 'pod2vid_job_mock');
  assert.equal(rendered.final.status, 'completed');
  global.fetch = originalFetch;
  console.log = originalLog;
});

test('main runs pod2vid revise and archive against a mock server flow', async () => {
  const originalFetch = global.fetch;
  const originalLog = console.log;
  const lines = [];
  let statusPolls = 0;
  global.fetch = async (url, options) => {
    if (url === 'http://127.0.0.1:4312/api/cast/jobs/pod2vid_job_parent/revise') {
      const body = JSON.parse(options.body);
      assert.equal(body.revisionType, 'subtitle_style');
      assert.equal(body.options.subtitleStyle, 'bold_mobile');
      return {
        ok: true,
        text: async () => JSON.stringify({ jobId: 'pod2vid_job_revision', status: 'queued' }),
      };
    }
    if (url === 'http://127.0.0.1:4312/api/cast/jobs/pod2vid_job_revision') {
      statusPolls += 1;
      return {
        ok: true,
        text: async () => JSON.stringify({
          jobId: 'pod2vid_job_revision',
          status: statusPolls > 1 ? 'completed' : 'processing',
        }),
      };
    }
    if (url === 'http://127.0.0.1:4312/api/cast/jobs/pod2vid_job_parent/archive-ipfs') {
      return {
        ok: true,
        text: async () => JSON.stringify({
          jobId: 'pod2vid_job_parent',
          status: 'pinned',
          ipfs: {
            video: 'ipfs://video',
            manifest: 'ipfs://manifest',
          },
          gatewayUrls: {
            video: 'https://gateway.example/video',
          },
        }),
      };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };
  console.log = (line) => lines.push(line);

  await withEnv({
    E3D_POD2VID_BASE_URL: 'http://127.0.0.1:4312',
    E3D_POD2VID_CREDIT_KEY: 'e3d_pod2vid_pay_test',
  }, async () => {
    await main([
      'pod2vid',
      'revise',
      '--job',
      'pod2vid_job_parent',
      '--type',
      'subtitle_style',
      '--subtitle-style',
      'bold_mobile',
      '--wait',
      '--poll-ms',
      '1',
      '--timeout-ms',
      '100',
    ]);
    await main([
      'pod2vid',
      'archive',
      '--job',
      'pod2vid_job_parent',
    ]);
  });

  const reviseOutput = JSON.parse(lines[0]);
  const archiveOutput = JSON.parse(lines[1]);
  assert.equal(reviseOutput.final.status, 'completed');
  assert.equal(archiveOutput.status, 'pinned');
  assert.equal(archiveOutput.ipfs.video, 'ipfs://video');
  global.fetch = originalFetch;
  console.log = originalLog;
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
