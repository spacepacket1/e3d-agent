'use strict';

function hasDelegatedWallet(config) {
  return Boolean(config && config.delegatedPrivateKey);
}

function warnDelegatedWallet() {
  console.warn('WARNING: delegated wallet mode. You are responsible for securing AGENT_WALLET_PRIVATE_KEY.');
}

async function getDelegatedAccount(privateKey) {
  if (!privateKey) throw new Error('AGENT_WALLET_PRIVATE_KEY is required for delegated mode');
  let viem;
  try {
    viem = await import('viem/accounts');
  } catch (_err) {
    throw new Error('Delegated signing requires the viem dependency. Run `npm install` in e3d-agent.');
  }
  return viem.privateKeyToAccount(privateKey);
}

async function signChallengeWithDelegatedWallet({ privateKey, message }) {
  warnDelegatedWallet();
  const account = await getDelegatedAccount(privateKey);
  console.log(`Signing challenge with delegated wallet: ${account.address}`);
  const signature = await account.signMessage({ message });
  return { wallet: account.address, signature };
}

function assertDelegatedTransactionsAllowed(config, tx, { yes = false } = {}) {
  warnDelegatedWallet();
  if (!config || !config.delegatedPrivateKey) {
    throw new Error('Delegated transactions require AGENT_WALLET_PRIVATE_KEY.');
  }
  if (!config.allowDelegatedTransactions) {
    throw new Error('Delegated transactions require E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true.');
  }
  const details = [
    'WARNING: About to submit transaction via delegated wallet.',
    `Chain: ${tx.chain || 'unknown'}`,
    `Contract: ${tx.contract || 'unknown'}`,
    `Method: ${tx.method || 'unknown'}`,
    `Destination: ${tx.destination || 'unknown'}`,
    `Amount: ${tx.amount || '0'}`,
  ];
  console.warn(details.join('\n'));
  if (!yes) throw new Error('Transaction confirmation required. Re-run with --yes after reviewing the warning.');
}

module.exports = {
  hasDelegatedWallet,
  warnDelegatedWallet,
  getDelegatedAccount,
  signChallengeWithDelegatedWallet,
  assertDelegatedTransactionsAllowed,
};
