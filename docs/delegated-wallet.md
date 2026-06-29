# Delegated Wallet

Delegated wallet mode is an advanced custody pattern for fully headless agents.

Use a dedicated wallet. Do not reuse a main wallet. Store the private key only in the operator environment or secrets manager. E3D never receives the key; the scaffold uses it locally to sign E3D challenge messages.

Setting `AGENT_WALLET_PRIVATE_KEY` does not authorize transactions. Transaction submission requires a second explicit opt-in:

```bash
E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true
```

Any delegated transaction path must print the chain, contract, method, destination, and value or token amount before submission. Custom strategies must also use allowlists, chain ID checks, simulation, max spend limits, and idempotency keys.
