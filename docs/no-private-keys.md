# No Private Keys

The default path uses WalletConnect. The operator approves wallet signatures in a wallet app, and the agent receives only issued E3D credentials.

Do not add `PRIVATE_KEY`, `ETH_PRIVATE_KEY`, `MNEMONIC`, or `SEED_PHRASE` support. The only private-key variable allowed in this scaffold is `AGENT_WALLET_PRIVATE_KEY`, and only for the delegated wallet pattern documented separately.
