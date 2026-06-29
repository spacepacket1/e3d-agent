'use strict';

async function createWalletConnectPairing({ projectId }) {
  if (!projectId) throw new Error('WALLETCONNECT_PROJECT_ID is required for WalletConnect onboarding.');
  let SignClient;
  try {
    SignClient = (await import('@walletconnect/sign-client')).default;
  } catch (_err) {
    throw new Error('WalletConnect requires @walletconnect/sign-client. Run `npm install` in e3d-agent.');
  }
  const client = await SignClient.init({
    projectId,
    metadata: {
      name: 'e3d-agent',
      description: 'E3D agent entitlement onboarding',
      url: 'https://e3d.ai',
      icons: [],
    },
  });
  const { uri, approval } = await client.connect({
    requiredNamespaces: {
      eip155: {
        methods: ['personal_sign'],
        chains: ['eip155:1'],
        events: ['accountsChanged', 'chainChanged'],
      },
    },
  });
  return { client, uri, approval };
}

async function signChallengeWithWalletConnect({ projectId, message }) {
  const { client, uri, approval } = await createWalletConnectPairing({ projectId });
  console.log('Open this WalletConnect URI in MetaMask, Phantom, or a compatible wallet:');
  console.log(uri);
  console.log('Waiting for signature...');
  const session = await approval();
  const account = session.namespaces.eip155.accounts[0];
  const wallet = account.split(':').pop();
  const signature = await client.request({
    topic: session.topic,
    chainId: 'eip155:1',
    request: {
      method: 'personal_sign',
      params: [message, wallet],
    },
  });
  return { wallet, signature };
}

async function openWalletConnectSession({ projectId }) {
  const { client, uri, approval } = await createWalletConnectPairing({ projectId });
  console.log('Open this WalletConnect URI in MetaMask, Phantom, or a compatible wallet:');
  console.log(uri);
  console.log('Waiting for wallet session...');
  const session = await approval();
  const account = session.namespaces.eip155.accounts[0];
  const wallet = account.split(':').pop();
  return {
    wallet,
    async signMessage(message) {
      console.log('Waiting for signature...');
      const signature = await client.request({
        topic: session.topic,
        chainId: 'eip155:1',
        request: {
          method: 'personal_sign',
          params: [message, wallet],
        },
      });
      return signature;
    },
  };
}

module.exports = { createWalletConnectPairing, signChallengeWithWalletConnect, openWalletConnectSession };
