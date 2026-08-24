'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const exists = (file) => fs.existsSync(path.join(root, file));
const stripStringsAndComments = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/\/\/.*$/gm, ' ')
  .replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g, ' ');

for (const file of [
  'README.md',
  'AGENTS.md',
  'llms.txt',
  '.env.example',
  'src/cli.ts',
  'src/wallet/walletconnect.ts',
  'src/wallet/delegated.ts',
  'src/e3d/entitlements-client.ts',
  'src/e3d/payments-client.ts',
  'src/e3d/promotions-client.ts',
  'src/maps/maps-client.ts',
  'src/maps/credits-client.ts',
  'src/pod2vid/pod2vid-client.ts',
  'examples/02-check-entitlements.ts',
  'examples/04-buy-maps-credits.ts',
  'examples/05-query-maps-notable.ts',
  'examples/06-headless-loop.ts',
  'examples/08-pod2vid-render.ts',
  'examples/09-pod2vid-headless-publish.ts',
  'examples/10-pod2vid-webhook.ts',
  'examples/11-pod2vid-revise.ts',
  'examples/12-pod2vid-ipfs-archive.ts',
  'docs/pod2vid.md',
  'openapi/e3d-entitlements.yaml',
  'openapi/e3d-maps.yaml',
  'openapi/e3d-pod2vid.yaml',
]) {
  assert.ok(exists(file), `${file} exists`);
}

const env = read('.env.example');
assert.match(env, /# AGENT_WALLET_PRIVATE_KEY=/, 'delegated key is present but commented');
assert.match(env, /DANGER: delegated wallet mode/, 'delegated warning is explicit');
assert.match(env, /E3D_POD2VID_CREDIT_KEY=/, 'pod2vid credit key env var exists');
assert.doesNotMatch(env, /PRIVATE_KEY=0x[0-9a-fA-F]{64}/, 'no actual private key');
assert.doesNotMatch(env, /\b(MNEMONIC|SEED_PHRASE)=/, 'no seed phrase variable');

const readme = read('README.md');
assert.match(readme, /WalletConnect/i, 'README covers WalletConnect');
assert.match(readme, /delegated wallet/i, 'README covers delegated wallet');
assert.match(readme, /headless/i, 'README covers headless runtime');
assert.match(readme, /E3D_MAPS_CREDIT_KEY/, 'README covers stored Maps payment key');
assert.match(readme, /E3D_POD2VID_CREDIT_KEY/, 'README covers stored Pod2Vid payment key');
assert.match(readme, /\/api\/payments\/credits\/purchase/, 'README points at E3D payments purchase API');
assert.match(readme, /pod2vid/i, 'README covers Pod2Vid flow');
assert.match(readme, /E3DPaymentsClient/, 'README points to E3DPaymentsClient');
assert.match(readme, /EntitlementsClient/, 'README points to EntitlementsClient');
assert.match(readme, /examples\/04-buy-maps-credits\.ts/, 'README points to the runnable Maps-credit example');

const agents = read('AGENTS.md');
assert.match(agents, /Never ask a user for a seed phrase/, 'AGENTS warns about seed phrases');
assert.match(agents, /delegated wallet pattern only for fully headless/, 'AGENTS explains delegated applicability');
assert.match(agents, /Do not hardcode discount rules locally/, 'AGENTS tells agents to use E3D policy');
assert.match(agents, /\/api\/payments\/credits\/quote/, 'AGENTS points at E3D quote flow');

const freeExample = read('examples/02-check-entitlements.ts');
assert.match(freeExample, /freeHealth/, 'entitlements example calls a free Maps endpoint');

const paidExample = read('examples/05-query-maps-notable.ts');
assert.match(paidExample, /E3D_MAPS_API_KEY|mapsApiKey/, 'paid example uses existing Maps API key');
assert.match(paidExample, /notable/, 'paid example calls notable endpoint');

const buyMapsCreditsExample = read('examples/04-buy-maps-credits.ts');
const buyMapsCreditsCode = stripStringsAndComments(buyMapsCreditsExample);
assert.match(buyMapsCreditsExample, /buyMapsCreditsWithDeps/, 'Maps-credit example exports the named orchestration function');
assert.match(buyMapsCreditsCode, /\bEntitlementsClient\b/, 'Maps-credit example uses EntitlementsClient');
assert.match(buyMapsCreditsCode, /\bE3DPaymentsClient\b/, 'Maps-credit example uses E3DPaymentsClient');
assert.doesNotMatch(buyMapsCreditsCode, /\bSEED_PHRASE\b/, 'Maps-credit example has no seed phrase identifier');
assert.doesNotMatch(buyMapsCreditsCode, /\bMNEMONIC\b/, 'Maps-credit example has no mnemonic identifier');
assert.doesNotMatch(buyMapsCreditsCode, /\bAGENT_WALLET_PRIVATE_KEY\b/, 'Maps-credit example has no delegated private-key identifier');
assert.doesNotMatch(buyMapsCreditsCode, /\bprivateKey\b/, 'Maps-credit example has no executable privateKey property or parameter');
assert.doesNotMatch(buyMapsCreditsCode, /\bsendErc20Transfer\b/, 'Maps-credit example does not import or invoke sendErc20Transfer');

const headless = read('examples/06-headless-loop.ts');
assert.match(headless, /E3D_MAPS_API_KEY|mapsApiKey/, 'headless loop reads API key');
assert.doesNotMatch(headless, /wallet connect|WalletConnect|AGENT_WALLET_PRIVATE_KEY/, 'headless loop avoids wallet interaction');

const paymentsClient = read('src/e3d/payments-client.ts');
assert.match(paymentsClient, /payments\/credits\/quote/, 'payments client uses quote endpoint');
assert.match(paymentsClient, /payments\/credits\/purchase/, 'payments client uses purchase endpoint');
assert.match(paymentsClient, /payments\/credits\/balance/, 'payments client uses balance endpoint');

const pod2vidDoc = read('docs/pod2vid.md');
assert.match(pod2vidDoc, /pod2vid render/, 'Pod2Vid doc covers render command');
assert.match(pod2vidDoc, /archive/, 'Pod2Vid doc covers archive command');

const pod2vidOpenApi = read('openapi/e3d-pod2vid.yaml');
assert.match(pod2vidOpenApi, /\/api\/pod2vid\/jobs\/quote/, 'Pod2Vid OpenAPI covers quote endpoint');

console.log('acceptance checks passed');
