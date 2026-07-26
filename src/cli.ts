'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const readline = require('readline/promises');
const { stdin: input, stdout: output } = require('process');
const { getRuntimeConfig, saveCredentials } = require('./config.ts');
const { EntitlementsClient } = require('./e3d/entitlements-client.ts');
const { E3DPaymentsClient } = require('./e3d/payments-client.ts');
const { PromotionsClient } = require('./e3d/promotions-client.ts');
const { MapsClient } = require('./maps/maps-client.ts');
const { Pod2VidClient } = require('./pod2vid/pod2vid-client.ts');
const {
  assertDelegatedTransactionsAllowed,
  signChallengeWithDelegatedWallet,
} = require('./wallet/delegated.ts');
const { sendErc20Transfer } = require('./wallet/erc20-transfer.ts');
const { openWalletConnectSession } = require('./wallet/walletconnect.ts');

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith('--')) {
      out._.push(item);
      continue;
    }
    const key = item.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function printJson(value) {
  console.log(JSON.stringify(value, null, 2));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireWallet(config, args) {
  const wallet = args.wallet || config.wallet;
  if (!wallet) throw new Error('Wallet is required. Run `e3d-agent wallet connect` or pass --wallet.');
  return wallet;
}

function productCreditKeyField(product) {
  if (product === 'cast') return 'pod2vidCreditKey';
  return 'mapsCreditKey';
}

function productDisplayName(product) {
  return product === 'cast' ? 'Cast' : 'Maps';
}

function creditKeyForProduct(config, product) {
  return config[productCreditKeyField(product)] || '';
}

function normalizePaymentMethod(value) {
  return String(value || '').trim().toLowerCase().replace(/_/g, '-');
}

function selectPaymentOption(quote, requestedMethod) {
  const options = Array.isArray(quote && quote.paymentOptions) ? quote.paymentOptions : [];
  const fallback = quote && quote.payment ? quote.payment : null;
  const requested = normalizePaymentMethod(requestedMethod);
  if (!requested) return fallback || options[0] || null;
  const candidates = fallback ? [...options, fallback] : options;
  const found = candidates.find((option) => (
    normalizePaymentMethod(option.id) === requested ||
    normalizePaymentMethod(option.chain) === requested ||
    normalizePaymentMethod(option.token) === requested ||
    normalizePaymentMethod(`${option.chain}-${option.token}`) === requested
  ));
  if (found) return found;
  const supported = options.map((option) => option.id).filter(Boolean).join(', ');
  throw new Error(`Unsupported payment method "${requestedMethod}". Supported methods: ${supported || '(none returned by server)'}.`);
}

function paymentAmountForOption(quote, option) {
  if (option && option.requiredAmount) return option.requiredAmount;
  if (option && option.token === 'E3D' && quote && quote.requiredE3D) return quote.requiredE3D;
  return quote && quote.requiredWE3D ? quote.requiredWE3D : '';
}

function rpcUrlForPaymentOption(config, option) {
  const chain = String(option && option.chain || '').toLowerCase();
  if (chain === 'ethereum') return config.ethereumRpcUrl;
  if (chain === 'base') return config.baseRpcUrl;
  return '';
}

function requireSelectedPaymentOption(selected) {
  if (!selected) throw new Error('No payment method returned by E3D payments quote.');
  if (!selected.tokenAddress) throw new Error('Selected payment method is missing tokenAddress.');
  if (!selected.treasuryAddress) throw new Error('Selected payment method is missing treasuryAddress.');
  return selected;
}

async function registerPurchaseResult({
  client,
  product = 'maps',
  wallet,
  txHash,
  paymentMethod,
  promotionCode,
  save,
  print,
}) {
  const result = await client.purchaseCredits({
    product,
    wallet,
    txHash,
    paymentMethod,
    promotionCode,
  });
  if (result && result.creditKey) {
    save({
      wallet: result.wallet || wallet,
      [productCreditKeyField(product)]: result.creditKey,
    });
  }
  print(result);
  return result;
}

async function connectWallet(config, args) {
  const client = new EntitlementsClient({ baseUrl: config.e3dBaseUrl });
  const delegated = Boolean(args.delegated || config.delegatedPrivateKey);
  let wallet = args.wallet || '';
  let signed;
  if (delegated) {
    signed = await signChallengeWithDelegatedWallet({
      privateKey: config.delegatedPrivateKey,
      message: 'E3D delegated wallet discovery',
    });
    wallet = wallet || signed.wallet;
    const challenge = await client.challenge({
      wallet,
      chain: 'ethereum',
      purpose: 'agent_onboarding',
      agentName: args.agentName || 'e3d-agent',
    });
    signed = await signChallengeWithDelegatedWallet({
      privateKey: config.delegatedPrivateKey,
      message: challenge.message,
    });
    signed.challenge = challenge;
  } else {
    const session = await openWalletConnectSession({ projectId: config.walletConnectProjectId });
    wallet = wallet || session.wallet;
    const challenge = await client.challenge({
      wallet,
      chain: 'ethereum',
      purpose: 'agent_onboarding',
      agentName: args.agentName || 'e3d-agent',
    });
    signed = { wallet, signature: await session.signMessage(challenge.message), challenge };
  }
  wallet = wallet || signed.wallet;
  const verified = await client.verify({
    challengeId: signed.challenge.challengeId,
    wallet,
    chain: 'ethereum',
    message: signed.challenge.message,
    signature: signed.signature,
  });
  console.log(`Wallet verified: ${verified.wallet || wallet}`);
  const service = await client.issueServiceToken({
    wallet,
    agentName: args.agentName || 'e3d-agent',
    ttlDays: Number(args.ttlDays || 90),
    sessionToken: verified.sessionToken,
  });
  const apiKey = await client.issueMapsApiKey({
    wallet,
    agentName: args.agentName || 'e3d-agent',
    token: verified.sessionToken,
  }).catch(() => null);
  const saved = saveCredentials({
    wallet,
    agentServiceToken: service.serviceToken,
    agentServiceTokenExpiresAt: service.expiresAt,
    mapsApiKey: apiKey && apiKey.apiKey,
  });
  console.log(`Agent service token issued (expires ${service.expiresAt}).`);
  console.log('Entitlement session saved.');
  printJson(saved);
}

async function buyCreditsWithDeps(config, args, deps = {}) {
  const product = deps.product || 'maps';
  const displayName = productDisplayName(product);
  const PaymentsClientClass = deps.PaymentsClientClass || E3DPaymentsClient;
  const save = deps.saveCredentials || saveCredentials;
  const log = deps.log || console.log;
  const print = deps.printJson || printJson;
  const transferErc20 = deps.sendErc20Transfer || sendErc20Transfer;
  const assertTxAllowed = deps.assertDelegatedTransactionsAllowed || assertDelegatedTransactionsAllowed;
  const client = new PaymentsClientClass({
    e3dBaseUrl: config.e3dBaseUrl,
    token: config.agentServiceToken,
    creditKey: creditKeyForProduct(config, product),
  });
  if (args['tx-hash']) {
    const wallet = requireWallet(config, args);
    const paymentMethod = args['payment-method'] || args.paymentMethod || args.method || '';
    const paymentChain = args['payment-chain'] || args.paymentChain || '';
    const result = await client.purchaseCredits({
      product,
      wallet,
      txHash: args['tx-hash'],
      paymentMethod,
      paymentChain,
      promotionCode: args.promotion || 'FIRST_100_AGENTS',
    });
    if (result && result.creditKey) {
      save({
        wallet: result.wallet || wallet,
        [productCreditKeyField(product)]: result.creditKey,
      });
    }
    print(result);
    return;
  }
  const amount = Number(args.amount || 1000);
  const wallet = requireWallet(config, args);
  const quote = await client.quoteCredits({
    product,
    wallet,
    requestedIssuedCredits: amount,
    promotionCode: args.promotion || 'FIRST_100_AGENTS',
  });
  const paymentMethod = args['payment-method'] || args.paymentMethod || args.method || '';
  const selected = selectPaymentOption(quote, paymentMethod);
  const requiredAmount = paymentAmountForOption(quote, selected);
  log(`${args.send ? 'Automated' : 'Manual'} ${displayName} credit purchase requested for ${amount} issued credits.`);
  if (Array.isArray(quote.paymentOptions) && quote.paymentOptions.length > 1) {
    log(`Payment methods: ${quote.paymentOptions.map((option) => `${option.id} (${option.token} on ${option.chain})`).join(', ')}`);
  }
  log(`Selected payment method: ${selected && selected.id ? selected.id : '(default)'}.`);
  log(`Send exactly ${requiredAmount} ${selected && selected.token ? selected.token : 'wE3D'} on ${selected && selected.chain ? selected.chain : 'base'}.`);
  log(`Treasury: ${selected && selected.treasuryAddress ? selected.treasuryAddress : '(unavailable)'}`);
  if (selected && selected.tokenAddress) {
    log(`Token address: ${selected.tokenAddress}`);
  }
  if (quote.appliedDiscountBps != null) {
    log(`Applied discount: ${quote.appliedDiscountBps} bps${quote.discountSource ? ` (${quote.discountSource})` : ''}.`);
  }
  const methodFlag = selected && selected.id ? ` --payment-method ${selected.id}` : '';
  if (args.send) {
    requireSelectedPaymentOption(selected);
    assertTxAllowed(config, {
      chain: selected.chain,
      contract: selected.tokenAddress,
      method: 'transfer',
      destination: selected.treasuryAddress,
      amount: `${requiredAmount} ${selected.token || 'token'}`,
    }, { yes: Boolean(args.yes) });
    const transfer = await transferErc20({
      privateKey: config.delegatedPrivateKey,
      chain: selected.chain,
      rpcUrl: rpcUrlForPaymentOption(config, selected),
      tokenAddress: selected.tokenAddress,
      to: selected.treasuryAddress,
      amount: requiredAmount,
      decimals: 18,
      confirmations: Number(args.confirmations || 1),
    });
    log(`Transfer confirmed: ${transfer.hash}`);
    return registerPurchaseResult({
      client,
      product,
      wallet,
      txHash: transfer.hash,
      paymentMethod: selected.id,
      promotionCode: args.promotion || 'FIRST_100_AGENTS',
      save,
      print,
    });
  }
  log(`After sending, run: e3d-agent ${product} buy-credits --tx-hash 0x... --wallet ${wallet}${methodFlag}`);
}

function readTextFile(filePath) {
  return fs.readFileSync(path.resolve(filePath), 'utf8');
}

function isLikelyUrl(value) {
  return /^https?:\/\//i.test(value) || /^file:\/\//i.test(value);
}

function boolFlag(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(normalized)) return true;
  if (['false', '0', 'no', 'n'].includes(normalized)) return false;
  return fallback;
}

function buildPod2VidInput(args) {
  if (args.transcript) {
    return {
      kind: 'transcript',
      text: readTextFile(args.transcript),
    };
  }
  if (args.text) {
    return {
      kind: 'transcript',
      text: String(args.text),
    };
  }
  if (args['upload-id']) {
    return {
      kind: 'upload',
      uploadId: args['upload-id'],
    };
  }
  if (args.input) {
    if (isLikelyUrl(args.input)) {
      return {
        kind: 'url',
        url: String(args.input),
      };
    }
    return {
      kind: 'url',
      url: `file://${path.resolve(String(args.input))}`,
    };
  }
  throw new Error('Pod2Vid input is required. Pass --input, --transcript, --text, or --upload-id.');
}

function buildPod2VidOptions(args) {
  const options = {};
  if (args['speaker-a-name']) options.speakerAName = args['speaker-a-name'];
  if (args['speaker-b-name']) options.speakerBName = args['speaker-b-name'];
  if (args['subtitle-style']) options.subtitleStyle = args['subtitle-style'];
  if (args['visual-style']) options.visualStyle = args['visual-style'];
  if (args['voice-preset']) options.voicePreset = args['voice-preset'];
  if (args['generate-thumbnail'] != null) options.generateThumbnail = boolFlag(args['generate-thumbnail'], true);
  if (args['brand-end-card'] != null) options.brandEndCard = boolFlag(args['brand-end-card'], true);
  if (args['archive-to-ipfs'] != null) options.archiveToIpfs = boolFlag(args['archive-to-ipfs'], true);
  if (args.publish != null) options.publish = boolFlag(args.publish, true);
  if (args['dry-run']) options.dryRun = true;
  return options;
}

function buildPod2VidJobRequest(args) {
  return {
    input: buildPod2VidInput(args),
    preset: args.preset || 'youtube',
    options: buildPod2VidOptions(args),
    ...(args.webhook ? { webhookUrl: args.webhook } : {}),
  };
}

function buildRevisionRequest(args) {
  const revisionType = args.type;
  if (!revisionType) throw new Error('Revision type is required. Pass --type thumbnail|metadata|subtitle_style.');
  if (!['thumbnail', 'metadata', 'subtitle_style'].includes(revisionType)) {
    throw new Error('Phase 5 supports revision types: thumbnail, metadata, subtitle_style.');
  }
  const options = {};
  if (revisionType === 'subtitle_style') {
    if (!args['subtitle-style']) throw new Error('subtitle_style revisions require --subtitle-style.');
    options.subtitleStyle = args['subtitle-style'];
  }
  if (revisionType === 'thumbnail' && args.prompt) options.prompt = args.prompt;
  if (revisionType === 'metadata') {
    if (args.title) options.title = args.title;
    if (args.description) options.description = args.description;
  }
  return { revisionType, options };
}

function pod2vidIdempotencyKey(prefix, payload) {
  return crypto.createHash('sha256').update(`${prefix}:${JSON.stringify(payload)}`).digest('hex');
}

function pod2vidArtifactsList(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.artifacts)) return payload.artifacts;
  return [];
}

function artifactFilename(artifact, fallbackIndex) {
  return artifact.filename || artifact.name || artifact.artifactId || artifact.id || `artifact-${fallbackIndex}`;
}

async function downloadPod2VidArtifacts(client, jobId, downloadDir, listedArtifacts) {
  const artifacts = listedArtifacts || pod2vidArtifactsList(await client.listArtifacts(jobId));
  fs.mkdirSync(path.resolve(downloadDir), { recursive: true });
  const saved = [];
  for (let index = 0; index < artifacts.length; index += 1) {
    const artifact = artifacts[index];
    const artifactId = artifact.artifactId || artifact.id;
    if (!artifactId) continue;
    const filePath = path.join(path.resolve(downloadDir), artifactFilename(artifact, index + 1));
    const bytes = await client.downloadArtifact(jobId, artifactId);
    fs.writeFileSync(filePath, bytes);
    saved.push(filePath);
  }
  return saved;
}

function jobIsTerminal(job) {
  const status = String(job && job.status || '').toLowerCase();
  return ['completed', 'failed', 'cancelled', 'canceled', 'archived', 'pinned'].includes(status);
}

async function waitForPod2VidJob(client, jobId, args) {
  const timeoutMs = Number(args.timeoutMs || args['timeout-ms'] || 120000);
  const pollMs = Number(args.pollMs || args['poll-ms'] || 1000);
  const startedAt = Date.now();
  while (true) {
    const job = await client.getJob(jobId);
    if (jobIsTerminal(job)) return job;
    if ((Date.now() - startedAt) >= timeoutMs) {
      throw new Error(`Timed out waiting for Pod2Vid job ${jobId}.`);
    }
    await sleep(pollMs);
  }
}

function createPod2VidClient(config) {
  return new Pod2VidClient({
    baseUrl: config.pod2vidBaseUrl,
    token: config.agentServiceToken,
    creditKey: config.pod2vidCreditKey,
  });
}

async function pod2vidQuote(config, args) {
  const client = createPod2VidClient(config);
  return printJson(await client.quoteJob(buildPod2VidJobRequest(args)));
}

async function pod2vidRender(config, args) {
  const client = createPod2VidClient(config);
  const payload = buildPod2VidJobRequest(args);
  const created = await client.createJob(payload, {
    idempotencyKey: args['idempotency-key'] || pod2vidIdempotencyKey('render', payload),
  });
  if (!args.wait) return printJson(created);
  const jobId = created.jobId || created.id;
  const job = await waitForPod2VidJob(client, jobId, args);
  const output = { submitted: created, final: job };
  if (args.download) {
    output.downloadedFiles = await downloadPod2VidArtifacts(client, jobId, args.download);
  }
  return printJson(output);
}

async function pod2vidStatus(config, args) {
  const jobId = args.job;
  if (!jobId) throw new Error('Job ID is required. Pass --job pod2vid_job_...');
  const client = createPod2VidClient(config);
  return printJson(await client.getJob(jobId));
}

async function pod2vidArtifacts(config, args) {
  const jobId = args.job;
  if (!jobId) throw new Error('Job ID is required. Pass --job pod2vid_job_...');
  const client = createPod2VidClient(config);
  const listed = await client.listArtifacts(jobId);
  const output = { artifacts: pod2vidArtifactsList(listed) };
  if (args.download) {
    output.downloadedFiles = await downloadPod2VidArtifacts(client, jobId, args.download, output.artifacts);
  }
  return printJson(output);
}

async function pod2vidRevise(config, args) {
  const jobId = args.job;
  if (!jobId) throw new Error('Job ID is required. Pass --job pod2vid_job_...');
  const client = createPod2VidClient(config);
  const payload = buildRevisionRequest(args);
  const created = await client.reviseJob(jobId, payload, {
    idempotencyKey: args['idempotency-key'] || pod2vidIdempotencyKey('revise', { jobId, payload }),
  });
  if (!args.wait) return printJson(created);
  const revisionJobId = created.jobId || created.id;
  const job = await waitForPod2VidJob(client, revisionJobId, args);
  const output = { submitted: created, final: job };
  if (args.download) {
    output.downloadedFiles = await downloadPod2VidArtifacts(client, revisionJobId, args.download);
  }
  return printJson(output);
}

async function pod2vidArchive(config, args) {
  const jobId = args.job;
  if (!jobId) throw new Error('Job ID is required. Pass --job pod2vid_job_...');
  const client = createPod2VidClient(config);
  return printJson(await client.archiveJob(jobId, {
    include: ['video', 'thumbnail', 'captions', 'manifest', 'metadata', 'social_copy'],
    strict: boolFlag(args.strict, false),
  }));
}

async function main(argv) {
  const args = parseArgs(argv);
  const [group, command, subcommand] = args._;
  const config = getRuntimeConfig();

  if (group === 'wallet' && command === 'connect') return connectWallet(config, args);

  if (group === 'entitlements') {
    const client = new EntitlementsClient({ baseUrl: config.e3dBaseUrl, token: config.agentServiceToken });
    return printJson(await client.resolve({ wallet: args.wallet || config.wallet }));
  }

  if (group === 'promotions' && command === 'claim') {
    const client = new PromotionsClient({ baseUrl: config.e3dBaseUrl, token: config.agentServiceToken });
    return printJson(await client.claim({
      code: subcommand || 'FIRST_100_AGENTS',
      wallet: requireWallet(config, args),
      agentName: args.agentName || 'e3d-agent',
    }));
  }

  if (group === 'maps' && command === 'issue-key') {
    const client = new EntitlementsClient({ baseUrl: config.e3dBaseUrl, token: config.agentServiceToken });
    const result = await client.issueMapsApiKey({ wallet: requireWallet(config, args), agentName: args.agentName || 'e3d-agent' });
    saveCredentials({ wallet: result.wallet || requireWallet(config, args), mapsApiKey: result.apiKey });
    return printJson(result);
  }

  if (group === 'maps' && command === 'credits') {
    const client = new E3DPaymentsClient({
      e3dBaseUrl: config.e3dBaseUrl,
      token: config.agentServiceToken,
      creditKey: config.mapsCreditKey,
    });
    return printJson(await client.getBalance({ product: 'maps' }));
  }

  if (group === 'maps' && command === 'buy-credits') return buyCreditsWithDeps(config, args);

  if (group === 'maps' && command === 'notable') {
    const mapsKey = config.mapsCreditKey || config.mapsApiKey;
    const client = new MapsClient({ baseUrl: config.mapsBaseUrl, apiKey: mapsKey });
    return printJson(await client.notable({ minScore: Number(args['min-score'] || 80), limit: Number(args.limit || 25) }));
  }

  if (group === 'pod2vid' && command === 'credits') {
    const client = new E3DPaymentsClient({
      e3dBaseUrl: config.e3dBaseUrl,
      token: config.agentServiceToken,
      creditKey: config.pod2vidCreditKey,
    });
    return printJson(await client.getBalance({ product: 'cast' }));
  }

  if (group === 'pod2vid' && command === 'buy-credits') {
    return buyCreditsWithDeps(config, args, { product: 'cast' });
  }

  if (group === 'pod2vid' && command === 'quote') return pod2vidQuote(config, args);
  if (group === 'pod2vid' && command === 'render') return pod2vidRender(config, args);
  if (group === 'pod2vid' && command === 'status') return pod2vidStatus(config, args);
  if (group === 'pod2vid' && command === 'artifacts') return pod2vidArtifacts(config, args);
  if (group === 'pod2vid' && command === 'revise') return pod2vidRevise(config, args);
  if (group === 'pod2vid' && command === 'archive') return pod2vidArchive(config, args);

  if (group === 'confirm') {
    const rl = readline.createInterface({ input, output });
    const answer = await rl.question('Proceed? [y/N] ');
    rl.close();
    console.log(/^y(es)?$/i.test(answer) ? 'yes' : 'no');
    return;
  }

  console.log('Usage: e3d-agent wallet connect | entitlements | promotions claim CODE | maps issue-key|credits|buy-credits|notable | pod2vid credits|buy-credits|quote|render|status|artifacts|revise|archive');
  console.log('Payment methods: e3d-agent maps buy-credits --amount 1000 --payment-method base-we3d|ethereum-e3d');
  console.log('Pod2Vid: e3d-agent pod2vid render --transcript ./script.txt --preset transcript_short --webhook https://agent.example.com/hooks/pod2vid --wait --download ./output');
  console.log('Automated send: E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true e3d-agent maps buy-credits --send --yes --payment-method ethereum-e3d');
}

module.exports = {
  main,
  parseArgs,
  buyCreditsWithDeps,
  selectPaymentOption,
  buildPod2VidJobRequest,
  buildRevisionRequest,
  waitForPod2VidJob,
};
