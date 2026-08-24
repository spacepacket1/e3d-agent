# Demonstrate the Existing E3D Agent Payment Rail

## Overview

Keep this repository focused on the existing server-side E3D payment infrastructure. Improve the runnable Maps-credit purchase example and README so integrators use `E3DPaymentsClient`, entitlement discovery, and an injected transaction executor without supplying private keys to an SDK constructor.

This work must not introduce another TypeScript, Python, or Go SDK and must not modify the OpenAPI specifications.

## Goals

- Demonstrate the existing quote → injected on-chain transfer → credit purchase → bearer-key flow.
- Make entitlement discovery the source of current discount information before payment.
- Keep transaction signing outside `E3DPaymentsClient` by injecting an executor callback into the example, not into any HTTP client.
- Clearly direct README users to the existing payment and entitlement clients.
- Add regression coverage for the example and its wallet-safety properties.

## Non-Goals

- Publishing an npm, PyPI, or Go module.
- Creating a second client SDK or duplicating payment, entitlement, credit, or authentication logic.
- Changing E3D API contracts or files under `openapi/`.
- Implementing a new wallet, signing, quote, purchase, or entitlement client.
- Hardcoding discount rules, payment prices, promotion codes, API keys, service tokens, seed phrases, or private keys.
- Adding fully headless delegated-wallet setup.
- Calling `sendErc20Transfer` or reading `AGENT_WALLET_PRIVATE_KEY` on the example's default path.

## Existing Files

- `src/e3d/payments-client.ts` is the existing HTTP authority for payment quote and purchase operations. It has no signing or executor parameters; do not add any.
- `src/e3d/entitlements-client.ts` is the existing HTTP authority for entitlement and discount discovery. Use the exported `EntitlementsClient`.
- `src/maps/credits-client.ts` contains existing Maps credit integration behavior.
- `src/wallet/erc20-transfer.ts` and `src/wallet/walletconnect.ts` provide existing transaction execution and wallet-signing infrastructure. Read them for context. The example must not default to `sendErc20Transfer` because that helper requires a private key.
- `examples/04-buy-maps-credits.ts` is the existing runnable Maps-credit purchase example to update.
- `README.md` is the primary integration guide.
- `tests/client-and-strategy.test.js` contains client and strategy regression tests.
- `tests/acceptance-check.js` contains repository-level acceptance checks.
- `docs/maps-credits.md`, `docs/entitlements.md`, `docs/walletconnect.md`, and `docs/no-private-keys.md` document the relevant workflows and safety model.

## Shared Constraints

- Keep the complete change within 4 files and well below 4000 changed lines.
- Do not modify `.codex-spec-runner/**`, `.claude/**`, `.git/**`, `openapi/**`, or `package-lock.json`.
- Do not create or publish another SDK or package.
- Reuse the clients already exported by this repository. Do not reimplement quote, purchase, entitlement resolve, or HTTP helpers.
- Never request, accept, log, embed, or persist a seed phrase or private key on the default path.
- Do not add private-key constructor parameters to `E3DPaymentsClient` or any other HTTP client.
- Use WalletConnect, a wallet deep link, or an injected executor for default-path signatures. The example itself must not construct a signer from a private key.
- Keep E3D entitlement responses authoritative; do not reproduce discount policy locally and do not default `promotionCode` to `FIRST_100_AGENTS` or any other hardcoded promo.
- Keep E3D payment endpoints authoritative for quotes and Maps-credit purchases.
- Use bearer authentication for Maps API access.
- Treat service tokens, issued payment keys, and other credentials as secrets. Read them only from appropriate runtime configuration, never hardcode them, and never expose them in logs.
- Do not expose issued payment keys in logs, including prefixes or suffixes derived from those values.
- Preserve current public APIs unless a narrowly scoped, backward-compatible correction is required by existing behavior.
- Run entitlement discovery before initiating the paid workflow.
- Explain that Maps API keys must be reissued after relevant on-chain state changes because capabilities are snapshotted at issuance.

## Phase 1 - Runnable Payment-Rail Example and Documentation

<!-- runner:model=codex:gpt-5.4 -->
<!-- pilot:touches=examples/04-buy-maps-credits.ts -->
<!-- pilot:touches=README.md -->
<!-- pilot:touches=tests/client-and-strategy.test.js -->
<!-- pilot:touches=tests/acceptance-check.js -->
<!-- runner:read=src/e3d/payments-client.ts -->
<!-- runner:read=src/e3d/entitlements-client.ts -->
<!-- runner:read=src/maps/credits-client.ts -->
<!-- runner:read=src/wallet/erc20-transfer.ts -->
<!-- runner:read=src/wallet/walletconnect.ts -->
<!-- runner:read=docs/maps-credits.md -->
<!-- runner:read=docs/entitlements.md -->
<!-- runner:read=docs/walletconnect.md -->
<!-- runner:read=docs/no-private-keys.md -->
<!-- runner:verify=npm install && npm test && npm run check -->

### Requirements

- Update `examples/04-buy-maps-credits.ts` into a runnable demonstration of the existing server-side payment rail.
- Use the repository’s existing exported client APIs (`EntitlementsClient`, `E3DPaymentsClient`) rather than duplicating HTTP requests, signing logic, endpoint paths, response types, or discount calculations.
- Export a named orchestration function `buyMapsCreditsWithDeps` from the example. Tests must import that function and inject fakes. Side effects (network calls, purchase, process exit) must run only from the command-line entry point (`require.main === module` or equivalent), so requiring the file during tests does not execute the paid flow.
- `buyMapsCreditsWithDeps` must accept at least: existing or fake `entitlementsClient` and `paymentsClient` instances, an optional `executeTransfer` callback, optional already-produced `txHash` evidence, non-secret inputs such as wallet and requested credit amount, and a logger. It must not accept a seed phrase or private key.
- Query `entitlementsClient.resolve` (or the existing equivalent entitlement-discovery method) before starting the paid operation. Present the returned current entitlement or discount information without hardcoded policy.
- Request the Maps-credit quote through `paymentsClient.quoteCredits` / `E3DPaymentsClient`. Select a payment option from the quote response. Do not invent token amounts, treasury addresses, or discount basis points.
- Do not pass a promotion code unless it is supplied by explicit non-secret configuration or by an authoritative entitlement response. Do not hardcode `FIRST_100_AGENTS`.
- Supply transaction execution through an injected `executeTransfer` callback owned by the example. This callback is the executor/callback boundary. Do not add an executor parameter to `E3DPaymentsClient`. Do not import or invoke `sendErc20Transfer` on the default path. Do not read `AGENT_WALLET_PRIVATE_KEY` or delegated-wallet helpers.
- `executeTransfer` receives quote-derived transfer details (chain, token, token address, treasury address, required amount, payment method id) and must return transaction evidence that includes `txHash` (or `hash`). The orchestration then submits that evidence through `paymentsClient.purchaseCredits`.
- Command-line entry: instantiate the real `EntitlementsClient` and `E3DPaymentsClient` using runtime configuration for the secret service token and non-secret values such as wallet and base URL. Read the service token from an appropriate secret-bearing environment variable or existing repository-supported secure runtime source; do not hardcode or log it. Do not construct an executor from a private key. If a caller injects `executeTransfer`, use it. Else if `--tx-hash` (or equivalent) is supplied, treat that value as already-signed external-wallet evidence and skip calling `executeTransfer`. Else fail with an actionable message that the operator must inject `executeTransfer` when embedding the function or pass a confirmed `--tx-hash` from an external wallet. The message must also state that secret wallet credentials are not accepted by this example, without requiring any particular forbidden phrase.
- Do not silently fall back to a local private key when the executor is missing.
- Keep required configuration explicit and fail with actionable messages when the service token, wallet, or other required configuration is unavailable. Error messages must identify missing configuration without revealing configured secret values.
- After purchase, do not print any part of the returned payment key. Provide a confirmation that a key was issued without including key-derived characters, and explain that the value belongs in secure local storage or the `E3D_MAPS_CREDIT_KEY` environment variable. Do not serialize or log the raw purchase result if it contains `creditKey`.
- Update `README.md` to point developers to `E3DPaymentsClient`, `EntitlementsClient`, and `examples/04-buy-maps-credits.ts` as the supported integration path.
- Document the flow in this order: inspect entitlements, obtain an authoritative quote, execute the transfer with an injected wallet executor (or an externally confirmed tx hash), submit the purchase, store the returned bearer key, and reissue Maps API keys after relevant on-chain state changes.
- State clearly in the README that this repository does not publish a separate client SDK and that integrators should not place private keys in client constructors.
- Preserve existing README coverage already asserted by acceptance checks: WalletConnect, delegated wallet, headless runtime, `E3D_MAPS_CREDIT_KEY`, `E3D_POD2VID_CREDIT_KEY`, `/api/payments/credits/purchase`, and Pod2Vid. Add the new guidance; do not strip those topics.
- Update `tests/client-and-strategy.test.js` with focused regression coverage for `buyMapsCreditsWithDeps` using injected fake clients and a fake `executeTransfer`. Assert this call order: entitlement discovery, quote, executor, purchase. Assert the executor is invoked with quote-derived transfer details and that the returned `txHash` is forwarded to `purchaseCredits`. Assert that a missing executor without `txHash` throws an actionable error and does not attempt a private-key send.
- Ensure the regression test performs no real network request, wallet signature, transfer, or purchase.
- Update `tests/acceptance-check.js` with stable acceptance checks that confirm: the README names `E3DPaymentsClient` and `examples/04-buy-maps-credits.ts`; the example exists; the example uses `EntitlementsClient` and `E3DPaymentsClient`; the example does not reference known secret-input identifiers such as `SEED_PHRASE`, `MNEMONIC`, `AGENT_WALLET_PRIVATE_KEY`, or a `privateKey` property/parameter, and does not import or invoke `sendErc20Transfer`. These checks must distinguish executable identifiers and APIs from explanatory safety text so documentation or actionable error messages are not rejected merely for naming prohibited credential types. Keep checks behavioral or structural enough to tolerate harmless formatting changes; do not assert large source snapshots.
- Make all requested changes only in the four paths declared by `pilot:touches`.

### Acceptance Criteria

- `examples/04-buy-maps-credits.ts` demonstrates entitlement discovery followed by quote, injected transaction execution (or externally supplied tx hash), purchase submission, and safe bearer-key handling.
- The example uses existing repository clients with no duplicated payment or entitlement implementation and no default `sendErc20Transfer` / private-key path.
- `buyMapsCreditsWithDeps` is exported and is safe to import from tests without executing the paid flow.
- No seed phrase or private key is requested, embedded, logged, persisted, or accepted by a client constructor.
- Service tokens and returned bearer keys are treated as secrets, sourced from appropriate runtime configuration, and never hardcoded or logged.
- The default example path requires an injected `executeTransfer` or an externally confirmed `--tx-hash` and has no private-key fallback.
- No part of an issued payment key is written to logs; successful purchase output only confirms issuance and gives secure-storage guidance.
- README users can identify the existing payment client, entitlement client, runnable example, secure key-storage expectation, API-key reissuance requirement, and the fact that this repo does not publish a separate SDK.
- Automated tests verify call ordering, executor injection, transaction-evidence forwarding, and the absence of real external effects.
- Acceptance checks confirm README pointers and the example's lack of executable seed-phrase or private-key inputs without rejecting explanatory safety text.
- No protected path, lockfile, OpenAPI file, or package-publishing configuration is changed.
- `npm install && npm test && npm run check` completes successfully.
