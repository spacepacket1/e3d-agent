'use strict';

function assertAddress(value, label) {
  const text = String(value || '').trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(text)) {
    throw new Error(`${label} must be a valid EVM address`);
  }
  return text;
}

function chainIdForPaymentChain(chain) {
  const normalized = String(chain || '').trim().toLowerCase();
  if (normalized === 'ethereum' || normalized === 'eth' || normalized === 'mainnet') return 1;
  if (normalized === 'base') return 8453;
  throw new Error(`Unsupported transfer chain: ${chain || '(empty)'}`);
}

async function loadViem() {
  try {
    const viem = await import('viem');
    const accounts = await import('viem/accounts');
    return { viem, accounts };
  } catch (_err) {
    throw new Error('Automated ERC-20 transfers require the viem dependency. Run `npm install` in e3d-agent.');
  }
}

async function sendErc20Transfer({
  privateKey,
  chain,
  rpcUrl,
  tokenAddress,
  to,
  amount,
  decimals = 18,
  confirmations = 1,
} = {}) {
  if (!privateKey) throw new Error('AGENT_WALLET_PRIVATE_KEY is required for automated transfers');
  const token = assertAddress(tokenAddress, 'tokenAddress');
  const recipient = assertAddress(to, 'to');
  if (!rpcUrl) throw new Error(`RPC URL is required for ${chain || 'selected chain'}`);

  const { viem, accounts } = await loadViem();
  const account = accounts.privateKeyToAccount(privateKey);
  const chainId = chainIdForPaymentChain(chain);
  const chainConfig = {
    id: chainId,
    name: chainId === 1 ? 'Ethereum' : 'Base',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  };
  const transport = viem.http(rpcUrl);
  const walletClient = viem.createWalletClient({ account, chain: chainConfig, transport });
  const publicClient = viem.createPublicClient({ chain: chainConfig, transport });
  const value = viem.parseUnits(String(amount), Number(decimals));

  const hash = await walletClient.writeContract({
    address: token,
    abi: viem.erc20Abi,
    functionName: 'transfer',
    args: [recipient, value],
  });

  const receipt = await publicClient.waitForTransactionReceipt({
    hash,
    confirmations: Math.max(1, Number(confirmations || 1)),
  });

  if (!receipt || receipt.status !== 'success') {
    throw new Error(`ERC-20 transfer failed or reverted: ${hash}`);
  }

  return {
    hash,
    from: account.address,
    to: recipient,
    tokenAddress: token,
    chain,
    chainId,
    amount: String(amount),
    receipt,
  };
}

module.exports = {
  chainIdForPaymentChain,
  sendErc20Transfer,
};
