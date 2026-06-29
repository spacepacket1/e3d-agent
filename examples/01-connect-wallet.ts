#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

/**
 * Example 01: Connect a wallet and complete the E3D onboarding flow.
 *
 * This example shows every step of the one-time interactive onboarding:
 *   1. Open a WalletConnect v2 session (scan the URI with MetaMask, Rainbow, etc.)
 *   2. Create an EVM ownership challenge on the e3d server
 *   3. Sign the challenge message via WalletConnect (personal_sign)
 *   4. Verify the signature and obtain a short-lived entitlement session token
 *   5. Exchange the session token for a 90-day agent service token
 *   6. Issue a Maps API key with capabilities snapshotted at issuance
 *   7. Persist all credentials to ~/.config/e3d-agent/config.json (mode 0600)
 *
 * After this runs once you can use the stored credentials headlessly:
 *   node examples/06-headless-loop.ts
 *
 * Run:
 *   WALLETCONNECT_PROJECT_ID=<your-id> node examples/01-connect-wallet.ts
 */

const { getRuntimeConfig, saveCredentials } = require('../src/config.ts');
const { EntitlementsClient } = require('../src/e3d/entitlements-client.ts');
const { openWalletConnectSession } = require('../src/wallet/walletconnect.ts');

(async () => {
  const config = getRuntimeConfig();
  const agentName = process.env.E3D_AGENT_NAME || 'e3d-agent';

  if (!config.walletConnectProjectId) {
    console.error('WALLETCONNECT_PROJECT_ID is required.');
    console.error('Get a free project ID at https://cloud.walletconnect.com/');
    process.exit(1);
  }

  const ent = new EntitlementsClient({ baseUrl: config.e3dBaseUrl });

  // Step 1: Open WalletConnect session.
  // The pairing URI is printed to stdout — scan it with a wallet app.
  const session = await openWalletConnectSession({ projectId: config.walletConnectProjectId });
  const wallet = session.wallet;
  console.log(`\nConnected: ${wallet}`);

  // Step 2: Request a server-side challenge for this wallet.
  const challenge = await ent.challenge({
    wallet,
    chain: 'ethereum',
    purpose: 'agent_onboarding',
    agentName,
  });
  console.log(`Challenge: ${challenge.challengeId} (expires ${challenge.expiresAt})`);

  // Step 3: Sign the challenge message in the user's wallet (fires personal_sign).
  const signature = await session.signMessage(challenge.message);

  // Step 4: Verify the signature. Returns a 1-hour entitlement session token.
  const verified = await ent.verify({
    challengeId: challenge.challengeId,
    wallet,
    chain: 'ethereum',
    message: challenge.message,
    signature,
  });
  if (!verified.verified) throw new Error('Signature verification failed');
  console.log(`Verified — session token issued (expires ${verified.sessionExpiresAt})`);

  // Step 5: Exchange the session token for a 90-day agent service token.
  // The service token is stored by the agent; no wallet interaction needed at runtime.
  const svc = await ent.issueServiceToken({
    wallet,
    agentName,
    ttlDays: 90,
    sessionToken: verified.sessionToken,
  });
  console.log(`Agent service token issued (expires ${svc.expiresAt})`);

  // Step 6: Issue a Maps API key. Capabilities are snapshotted at issuance and
  // stored by e3d-maps; the key itself never expires but capabilities may.
  const mapsKey = await ent.issueMapsApiKey({
    wallet,
    agentName,
    token: verified.sessionToken,
  }).catch((err) => {
    console.warn(`Maps API key skipped: ${err.message}`);
    return null;
  });
  if (mapsKey) {
    console.log(`Maps API key issued — capabilities expire ${mapsKey.capabilitiesExpiresAt}`);
  }

  // Step 7: Persist credentials.
  saveCredentials({
    wallet,
    agentServiceToken: svc.serviceToken,
    agentServiceTokenExpiresAt: svc.expiresAt,
    mapsApiKey: mapsKey && mapsKey.apiKey,
  });
  console.log('\nCredentials saved to ~/.config/e3d-agent/config.json');
  console.log('Run node examples/06-headless-loop.ts to start the headless agent.');
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
