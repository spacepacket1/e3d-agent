'use strict';

async function ensureMapsCredits({ creditsClient, minCredits = 500, buyAmount = 2000, wallet, txHash, onLow } = {}) {
  const balance = await (creditsClient.getBalance
    ? creditsClient.getBalance({ product: 'maps' })
    : creditsClient.balance());
  const current = Number(balance.credits || balance.credit_balance || balance.balance || balance.availableCredits || 0);
  if (current >= minCredits) return { ok: true, credits: current, action: 'none' };
  if (txHash) {
    return creditsClient.purchaseCredits
      ? creditsClient.purchaseCredits({ product: 'maps', wallet, txHash })
      : creditsClient.registerPurchase({ wallet, txHash });
  }
  if (onLow) return onLow({ current, buyAmount, wallet });
  console.log(`Maps credits below threshold: ${current} < ${minCredits}.`);
  console.log(`Buy ${buyAmount} issued credits with \`e3d-agent maps buy-credits --amount ${buyAmount}\`.`);
  return { ok: false, credits: current, action: 'manual_purchase_required', buyAmount };
}

const ERC20_TRANSFER_ABI = [{
  name: 'transfer',
  type: 'function',
  inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }],
  outputs: [{ name: '', type: 'bool' }],
  stateMutability: 'nonpayable',
}];

async function autoReplenishMapsCredits({ creditsClient, buyAmount = 2000, wallet, config, saveCredentials, promotionCode } = {}) {
  if (!creditsClient) throw new Error('autoReplenishMapsCredits requires creditsClient');
  if (!wallet) throw new Error('autoReplenishMapsCredits requires wallet');
  if (!config) throw new Error('autoReplenishMapsCredits requires config');

  const { assertDelegatedTransactionsAllowed, getDelegatedAccount } = require('../wallet/delegated.ts');

  const quote = await creditsClient.quoteCredits({ product: 'maps', wallet, requestedIssuedCredits: buyAmount, promotionCode });
  const { requiredWE3D, payment } = quote;

  assertDelegatedTransactionsAllowed(config, {
    chain: payment.chain,
    contract: payment.tokenAddress,
    method: 'transfer(address,uint256)',
    destination: payment.treasuryAddress,
    amount: `${requiredWE3D} ${payment.token}`,
  }, { yes: true });

  const { createPublicClient, createWalletClient, http, parseUnits } = await import('viem');
  const viemChains = await import('viem/chains');
  const chainsByChainId = Object.fromEntries(
    Object.values(viemChains)
      .filter((c) => c && typeof c === 'object' && 'id' in c)
      .map((c) => [c.id, c])
  );
  const chain = chainsByChainId[payment.chainId];
  if (!chain) throw new Error(`Unsupported payment chain: ${payment.chain} (chainId ${payment.chainId})`);

  const account = await getDelegatedAccount(config.delegatedPrivateKey);
  const transport = config.rpcUrl ? http(config.rpcUrl) : http();
  const publicClient = createPublicClient({ chain, transport });
  const walletClient = createWalletClient({ chain, transport, account });

  const rawAmount = parseUnits(String(requiredWE3D), 18);
  const { request } = await publicClient.simulateContract({
    address: payment.tokenAddress,
    abi: ERC20_TRANSFER_ABI,
    functionName: 'transfer',
    args: [payment.treasuryAddress, rawAmount],
    account,
  });

  console.log(`Auto-replenish: transferring ${requiredWE3D} ${payment.token} on ${payment.chain}...`);
  const hash = await walletClient.writeContract(request);
  console.log(`Auto-replenish transfer submitted: ${hash}`);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`Auto-replenish transfer reverted: ${hash}`);

  const result = await creditsClient.purchaseCredits({ product: 'maps', wallet, txHash: hash, promotionCode });
  console.log(`Auto-replenish complete: ${result.issuedCredits} credits issued.`);

  if (result.creditKey && saveCredentials) saveCredentials({ wallet, mapsCreditKey: result.creditKey });

  return { ok: true, credits: result.issuedCredits || buyAmount, action: 'replenished', txHash: hash };
}

module.exports = { ensureMapsCredits, autoReplenishMapsCredits };
