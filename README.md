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
e3d-agent maps buy-credits --amount 1000 --payment-method ethereum-e3d
E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true e3d-agent maps buy-credits --amount 1000 --payment-method ethereum-e3d --send --yes
e3d-agent maps notable --min-score 80
e3d-agent pod2vid credits
e3d-agent pod2vid buy-credits --amount 1000 --payment-method base-we3d
e3d-agent pod2vid render --transcript ./script.txt --preset transcript_short --webhook https://agent.example.com/hooks/pod2vid --wait --download ./output
e3d-agent pod2vid revise --job pod2vid_job_... --type subtitle_style --subtitle-style bold_mobile --wait --download ./output
e3d-agent pod2vid archive --job pod2vid_job_...
```

`maps buy-credits --amount` requests issued credits from E3D. The agent quotes the exact transfer first, prints the chain/token/treasury details, then registers the confirmed transfer through `/api/payments/credits/purchase`. Use `--payment-method base-we3d` for x402-compatible wE3D on Base, or `--payment-method ethereum-e3d` for direct E3D on Ethereum. Add `--send --yes` only when running with `AGENT_WALLET_PRIVATE_KEY` and `E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true`; this submits the ERC-20 transfer, waits for confirmation, registers the purchase, and stores the returned Maps payment credit key as `E3D_MAPS_CREDIT_KEY`.

## Paid Maps API Flow

Agents and scripts should use E3D Product Payments to buy product credits, then call the paid product API with the returned credit key. For Maps, the product is `maps` and successful purchases return an `e3d_maps_pay_...` key.

This repository does not publish a separate client SDK. The supported integration path is to use the in-repo `EntitlementsClient`, `E3DPaymentsClient`, and the runnable example at `examples/04-buy-maps-credits.ts`. Do not place private keys in client constructors; transaction signing belongs in WalletConnect, a wallet deep link, or another injected executor outside those HTTP clients.

Run entitlement discovery before paid actions so the E3D API can apply the current best discount:

```bash
node bin/e3d-agent.js entitlements
```

Buy Maps credits. The manual form prints the exact token amount, chain, token contract, and treasury address, then tells you how to register the confirmed transaction hash:

```bash
node bin/e3d-agent.js maps buy-credits \
  --amount 1000 \
  --wallet 0xYourWallet \
  --payment-method ethereum-e3d
```

For the server-side payment rail example, run:

```bash
node examples/04-buy-maps-credits.ts \
  --amount 1000 \
  --wallet 0xYourWallet \
  --payment-method ethereum-e3d
```

That example documents the supported order of operations:

1. Inspect entitlements with `EntitlementsClient`.
2. Obtain an authoritative quote with `E3DPaymentsClient`.
3. Execute the quoted transfer with an injected wallet executor, or provide `--tx-hash` from an externally confirmed wallet transfer.
4. Submit the purchase to `/api/payments/credits/purchase`.
5. Store the returned bearer key in secure local storage or `E3D_MAPS_CREDIT_KEY`.
6. Reissue Maps API keys after relevant on-chain state changes because capabilities are snapshotted at issuance.

The example intentionally refuses secret wallet credentials on its default path. If you embed it in your own runtime, inject an `executeTransfer` callback instead of adding signing material to `E3DPaymentsClient` or `EntitlementsClient`.

For fully headless delegated-wallet operation, use the explicit transaction opt-in path:

```bash
AGENT_WALLET_PRIVATE_KEY=0x... \
E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true \
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID \
node bin/e3d-agent.js maps buy-credits \
  --amount 1000 \
  --wallet 0xYourWallet \
  --payment-method ethereum-e3d \
  --send \
  --yes
```

The command stores the returned credit key in local agent credentials. Scripts can also pass it explicitly:

```bash
E3D_MAPS_CREDIT_KEY=e3d_maps_pay_... \
node bin/e3d-agent.js maps notable --min-score 80 --limit 5
```

That CLI call maps to the paid Maps API request:

```http
GET https://maps.e3d.ai/api/maps/notable?min_score=80&limit=5
Authorization: Bearer <E3D_MAPS_CREDIT_KEY>
```

Check remaining Maps credits with:

```bash
node bin/e3d-agent.js maps credits
```

This product-credit pattern is intended to extend to other E3D-hosted apps that use E3D payment services. Future products, such as `pod2vid.e3d.ai`, should quote and purchase credits through the shared E3D payment APIs, store the returned product credit key in the product-specific environment variable, and send it as `Authorization: Bearer <credit_key>` when calling that product API.

## Pod2Vid

Phase 5 adds first-class Pod2Vid support to the scaffold. The hosted product uses `product=pod2vid` for quotes and purchases, stores the returned payment key as `E3D_POD2VID_CREDIT_KEY`, and uses that bearer token for render, revision, archive, and artifact requests.

Typical flow:

```bash
e3d-agent entitlements
e3d-agent pod2vid buy-credits --amount 1000 --payment-method base-we3d
e3d-agent pod2vid quote --transcript ./script.txt --preset transcript_short
e3d-agent pod2vid render --transcript ./script.txt --preset transcript_short --webhook https://agent.example.com/hooks/pod2vid --wait --download ./output
e3d-agent pod2vid revise --job pod2vid_job_... --type subtitle_style --subtitle-style bold_mobile --wait --download ./output
e3d-agent pod2vid archive --job pod2vid_job_...
```

See `docs/pod2vid.md` and `openapi/e3d-pod2vid.yaml` for the command and endpoint details.

## Examples

- `examples/02-check-entitlements.ts` checks entitlements and calls a free Maps health endpoint.
- `examples/04-buy-maps-credits.ts` demonstrates entitlement discovery, authoritative quoting, external or injected transfer execution, purchase submission, and safe `E3D_MAPS_CREDIT_KEY` handling.
- `examples/05-query-maps-notable.ts` uses an existing Maps API key for a paid endpoint.
- `examples/06-headless-loop.ts` runs after onboarding with `E3D_MAPS_CREDIT_KEY` or `E3D_MAPS_API_KEY`, and optionally `E3D_AGENT_SERVICE_TOKEN`.
- `examples/07-notable-triggered-onchain.ts` shows the Maps-signal-to-Ethereum-action pattern with fail-closed transaction guards.
- `examples/08-pod2vid-render.ts` renders a transcript job and waits for completion.
- `examples/09-pod2vid-headless-publish.ts` shows a guarded headless render-to-publish flow.
- `examples/10-pod2vid-webhook.ts` submits a render with `webhookUrl`.
- `examples/11-pod2vid-revise.ts` creates a subtitle-style revision job.
- `examples/12-pod2vid-ipfs-archive.ts` archives a completed job to IPFS.

## Repository Layout

- `src/e3d/` entitlement, promotion, and payment clients.
- `src/maps/` Maps API client plus a thin deprecated credits wrapper.
- `src/wallet/` WalletConnect and delegated wallet helpers.
- `src/pod2vid/` Pod2Vid API client.
- `src/strategies/` reusable agent strategy helpers.
- `docs/` AI-readable operational guidance.
- `openapi/` machine-readable API references.
