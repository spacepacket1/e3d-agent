'use strict';

/**
 * Low-level EVM signing utilities.
 *
 * These helpers wrap viem for raw private-key signing and address recovery.
 * They are intended for testing, key derivation, and custom strategy extensions.
 *
 * For interactive onboarding use walletconnect.ts.
 * For operator-managed key signing use delegated.ts.
 */

function normalizeEvmAddress(value) {
  const wallet = String(value || '').trim();
  return /^0x[0-9a-fA-F]{40}$/.test(wallet) ? wallet : '';
}

/**
 * Sign an EIP-191 personal message using a raw private key via viem.
 *
 * @param {string} message - Plain text message to sign
 * @param {string} privateKey - 0x-prefixed 32-byte private key hex string
 * @returns {Promise<{ wallet: string, signature: string }>}
 */
async function signMessageWithPrivateKey(message, privateKey) {
  let viem;
  try {
    viem = await import('viem/accounts');
  } catch (_err) {
    throw new Error('signMessageWithPrivateKey requires viem. Run `npm install` in e3d-agent.');
  }
  const account = viem.privateKeyToAccount(privateKey);
  const signature = await account.signMessage({ message });
  return { wallet: account.address, signature };
}

/**
 * Recover the signer address from a personal_sign signature.
 *
 * @param {string} message - Original plain text message that was signed
 * @param {string} signature - 0x-prefixed hex signature
 * @returns {Promise<string>} Recovered signer address (checksummed)
 */
async function recoverAddressFromSignature(message, signature) {
  let viem;
  try {
    viem = await import('viem');
  } catch (_err) {
    throw new Error('recoverAddressFromSignature requires viem. Run `npm install` in e3d-agent.');
  }
  const { recoverMessageAddress, hashMessage } = viem;
  if (recoverMessageAddress) {
    return recoverMessageAddress({ message, signature });
  }
  return viem.recoverAddress({ hash: hashMessage(message), signature });
}

module.exports = { normalizeEvmAddress, signMessageWithPrivateKey, recoverAddressFromSignature };
