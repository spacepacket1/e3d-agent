'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const DEFAULT_E3D_BASE_URL = 'https://e3d.ai';
const DEFAULT_MAPS_BASE_URL = 'https://maps.e3d.ai';
const DEFAULT_POD2VID_BASE_URL = 'https://cast.e3d.ai';
const DEFAULT_ETHEREUM_RPC_URL = 'https://ethereum.publicnode.com';
const DEFAULT_BASE_RPC_URL = 'https://mainnet.base.org';

function readDotEnv(filePath = path.join(process.cwd(), '.env')) {
  if (!fs.existsSync(filePath)) return {};
  const parsed = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    parsed[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
  return parsed;
}

function env(name, fallback) {
  const dotEnv = readDotEnv();
  return process.env[name] || dotEnv[name] || fallback;
}

function getConfigPath() {
  return path.join(os.homedir(), '.config', 'e3d-agent', 'config.json');
}

function loadStore(configPath = getConfigPath()) {
  if (!fs.existsSync(configPath)) return {};
  return JSON.parse(fs.readFileSync(configPath, 'utf8'));
}

function saveCredentials(record, configPath = getConfigPath()) {
  if (!record || !record.wallet) throw new Error('saveCredentials requires wallet');
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const store = loadStore(configPath);
  store[String(record.wallet).toLowerCase()] = {
    ...store[String(record.wallet).toLowerCase()],
    ...record,
    savedAt: new Date().toISOString(),
  };
  fs.writeFileSync(configPath, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 });
  return store[String(record.wallet).toLowerCase()];
}

function findStoredCredentials(configPath = getConfigPath()) {
  const store = loadStore(configPath);
  const entries = Object.values(store);
  return entries.length ? entries[entries.length - 1] : {};
}

function getRuntimeConfig() {
  const stored = findStoredCredentials();
  return {
    e3dBaseUrl: env('E3D_BASE_URL', DEFAULT_E3D_BASE_URL).replace(/\/+$/, ''),
    mapsBaseUrl: env('E3D_MAPS_BASE_URL', DEFAULT_MAPS_BASE_URL).replace(/\/+$/, ''),
    pod2vidBaseUrl: env('E3D_POD2VID_BASE_URL', DEFAULT_POD2VID_BASE_URL).replace(/\/+$/, ''),
    mapsApiKey: env('E3D_MAPS_API_KEY', stored.mapsApiKey || ''),
    mapsCreditKey: env('E3D_MAPS_CREDIT_KEY', stored.mapsCreditKey || ''),
    pod2vidCreditKey: env('E3D_POD2VID_CREDIT_KEY', stored.pod2vidCreditKey || ''),
    agentServiceToken: env('E3D_AGENT_SERVICE_TOKEN', stored.agentServiceToken || ''),
    ethereumRpcUrl: env('ETHEREUM_RPC_URL', DEFAULT_ETHEREUM_RPC_URL),
    baseRpcUrl: env('BASE_RPC_URL', DEFAULT_BASE_RPC_URL),
    walletConnectProjectId: env('WALLETCONNECT_PROJECT_ID', ''),
    delegatedPrivateKey: env('AGENT_WALLET_PRIVATE_KEY', ''),
    allowDelegatedTransactions: env('E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS', 'false') === 'true',
    rpcUrl: env('E3D_AGENT_RPC_URL', ''),
    wallet: stored.wallet || '',
    configPath: getConfigPath(),
  };
}

module.exports = {
  DEFAULT_E3D_BASE_URL,
  DEFAULT_MAPS_BASE_URL,
  DEFAULT_POD2VID_BASE_URL,
  DEFAULT_ETHEREUM_RPC_URL,
  DEFAULT_BASE_RPC_URL,
  getRuntimeConfig,
  saveCredentials,
  loadStore,
  findStoredCredentials,
  readDotEnv,
};
