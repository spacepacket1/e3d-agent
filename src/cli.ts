'use strict';

const readline = require('readline/promises');
const { stdin: input, stdout: output } = require('process');
const { getRuntimeConfig, saveCredentials } = require('./config.ts');
const { EntitlementsClient } = require('./e3d/entitlements-client.ts');
const { PromotionsClient } = require('./e3d/promotions-client.ts');
const { MapsClient } = require('./maps/maps-client.ts');
const { CreditsClient } = require('./maps/credits-client.ts');
const { signChallengeWithDelegatedWallet } = require('./wallet/delegated.ts');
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

function requireWallet(config, args) {
  const wallet = args.wallet || config.wallet;
  if (!wallet) throw new Error('Wallet is required. Run `e3d-agent wallet connect` or pass --wallet.');
  return wallet;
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

async function buyCredits(config, args) {
  const client = new CreditsClient({
    e3dBaseUrl: config.e3dBaseUrl,
    token: config.agentServiceToken,
    mapsApiKey: config.mapsApiKey,
  });
  if (args['tx-hash']) {
    printJson(await client.registerPurchase({
      wallet: requireWallet(config, args),
      txHash: args['tx-hash'],
      promotionCode: args.promotion || 'FIRST_100_AGENTS',
    }));
    return;
  }
  const amount = Number(args.amount || 1000);
  console.log(`Manual credit purchase requested for ${amount} issued credits.`);
  console.log('Resolve current entitlements first, then send the discounted wE3D amount to the Maps treasury on Base.');
  console.log(`After sending, run: e3d-agent maps buy-credits --tx-hash 0x... --wallet ${requireWallet(config, args)}`);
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
    const client = new CreditsClient({ e3dBaseUrl: config.e3dBaseUrl, token: config.agentServiceToken, mapsApiKey: config.mapsApiKey });
    return printJson(await client.balance());
  }

  if (group === 'maps' && command === 'buy-credits') return buyCredits(config, args);

  if (group === 'maps' && command === 'notable') {
    const client = new MapsClient({ baseUrl: config.mapsBaseUrl, apiKey: config.mapsApiKey });
    return printJson(await client.notable({ minScore: Number(args['min-score'] || 80), limit: Number(args.limit || 25) }));
  }

  if (group === 'confirm') {
    const rl = readline.createInterface({ input, output });
    const answer = await rl.question('Proceed? [y/N] ');
    rl.close();
    console.log(/^y(es)?$/i.test(answer) ? 'yes' : 'no');
    return;
  }

  console.log('Usage: e3d-agent wallet connect | entitlements | promotions claim CODE | maps issue-key|credits|buy-credits|notable');
}

module.exports = { main, parseArgs };
