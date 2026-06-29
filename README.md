# e3d-agent

Reference scaffold for agents that use E3D entitlements, E3D Product Payments, and E3D Maps data without putting private keys on the default path.

## Quickstart

```bash
npm install
cp .env.example .env
```

Default onboarding uses WalletConnect:

```bash
WALLETCONNECT_PROJECT_ID=your_project_id npx e3d-agent wallet connect
npx e3d-agent entitlements
npx e3d-agent maps issue-key
npx e3d-agent maps notable --min-score 80
```

Fully headless deployments may use a dedicated delegated wallet after reading `docs/delegated-wallet.md`:

```bash
AGENT_WALLET_PRIVATE_KEY=0x... npx e3d-agent wallet connect --delegated
E3D_MAPS_CREDIT_KEY=e3d_maps_pay_... E3D_AGENT_SERVICE_TOKEN=e3d_svc_... npm run example:headless
```

Delegated wallet mode always prints a warning. Delegated transaction submission also requires `E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true` and still prints the chain, contract, method, destination, and amount before any transaction path proceeds.

## Common Commands

```bash
e3d-agent wallet connect
e3d-agent entitlements
e3d-agent promotions claim FIRST_100_AGENTS
e3d-agent maps issue-key
e3d-agent maps credits
e3d-agent maps buy-credits --amount 1000
e3d-agent maps notable --min-score 80
```

`maps buy-credits --amount` requests issued credits from E3D. The agent now quotes the exact wE3D transfer first, prints the chain/token/treasury details, then registers the confirmed transfer through `/api/payments/credits/purchase`. Successful purchases return a Maps payment credit key stored as `E3D_MAPS_CREDIT_KEY`.

## Examples

- `examples/02-check-entitlements.ts` checks entitlements and calls a free Maps health endpoint.
- `examples/05-query-maps-notable.ts` uses an existing Maps API key for a paid endpoint.
- `examples/06-headless-loop.ts` runs after onboarding with `E3D_MAPS_CREDIT_KEY` or `E3D_MAPS_API_KEY`, and optionally `E3D_AGENT_SERVICE_TOKEN`.
- `examples/07-notable-triggered-onchain.ts` shows the Maps-signal-to-Ethereum-action pattern with fail-closed transaction guards.

## Repository Layout

- `src/e3d/` entitlement, promotion, and payment clients.
- `src/maps/` Maps API client plus a thin deprecated credits wrapper.
- `src/wallet/` WalletConnect and delegated wallet helpers.
- `src/strategies/` reusable agent strategy helpers.
- `docs/` AI-readable operational guidance.
- `openapi/` machine-readable API references.
