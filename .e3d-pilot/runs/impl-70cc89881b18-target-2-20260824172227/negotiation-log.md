---
run_id: impl-70cc89881b18-target-2-20260824172227
---

# Negotiation Log

## Round 1

### Draft Before Round

```text
# Demonstrate the Existing E3D Agent Payment Rail

## Overview

Keep this repository focused on the existing server-side E3D payment infrastructure. Improve the runnable Maps-credit purchase example and README so integrators use `E3DPaymentsClient`, entitlement discovery, and an injected transaction executor without supplying private keys to an SDK constructor.

This work must not introduce another TypeScript, Python, or Go SDK and must not modify the OpenAPI specifications.

## Goals

- Demonstrate the existing quote → injected on-chain transfer → credit purchase → bearer-key flow.
- Make entitlement discovery the source of current discount information before payment.
- Keep transaction signing outside `E3DPaymentsClient` by injecting the repository’s existing executor abstraction.
- Clearly direct README users to the existing payment and entitlement clients.
- Add regression coverage for the example and its wallet-safety properties.

## Non-Goals

- Publishing an npm, PyPI, or Go module.
- Creating a second client SDK or duplicating payment, entitlement, credit, or authentication logic.
- Changing E3D API contracts or files under `openapi/`.
- Implementing a new wallet, signing, quote, purchase, or entitlement client.
- Hardcoding discount rules, payment prices, API keys, seed phrases, or private keys.
- Adding fully headless delegated-wallet setup.

## Existing Files

- `src/e3d/payments-client.ts` is the existing HTTP authority for payment quote and purchase operations.
- `src/e3d/entitlements-client.ts` is the existing HTTP authority for entitlement and discount discovery.
- `src/maps/credits-client.ts` contains existing Maps credit integration behavior.
- `src/wallet/erc20-transfer.ts` and `src/wallet/walletconnect.ts` provide existing transaction execution and wallet-signing infrastructure.
- `examples/04-buy-maps-credits.ts` is the existing runnable Maps-credit purchase example to update.
- `README.md` is the primary integration guide.
- `tests/client-and-strategy.test.js` contains client and strategy regression tests.
- `tests/acceptance-check.js` contains repository-level acceptance checks.
- `docs/maps-credits.md`, `docs/entitlements.md`, `docs/walletconnect.md`, and `docs/no-private-keys.md` document the relevant workflows and safety model.

## Shared Constraints

- Keep the complete change within 4 files and well below 4000 changed lines.
- Do not modify `.codex-spec-runner/**`, `.claude/**`, `.git/**`, `openapi/**`, or `package-lock.json`.
- Do not create or publish another SDK or package.
- Reuse the clients and wallet abstractions already exported by this repository.
- Never request, accept, log, embed, or persist a seed phrase or private key on the default path.
- Do not add private-key constructor parameters to `E3DPaymentsClient` or any other HTTP client.
- Use WalletConnect, a wallet deep link, or an injected executor for default-path signatures.
- Keep E3D entitlement responses authoritative; do not reproduce discount policy locally.
- Keep E3D payment endpoints authoritative for quotes and Maps-credit purchases.
- Use bearer authentication for Maps API access.
- Do not expose issued payment keys or other secrets in logs.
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
<!-- runner:verify=npm install && npm test -->

### Requirements

- Update `examples/04-buy-maps-credits.ts` into a runnable demonstration of the existing server-side payment rail.
- Use the repository’s existing exported client and wallet APIs rather than duplicating HTTP requests, signing logic, endpoint paths, response types, or discount calculations.
- Query the entitlement authority before starting the paid operation and present the returned current entitlement or discount information without hardcoded policy.
- Request the Maps-credit quote through `E3DPaymentsClient`.
- Supply transaction execution through the existing executor/callback boundary expected by the payment flow. The example must not pass a seed phrase or private key into an SDK or HTTP-client constructor.
- Complete the quoted on-chain transfer through that injected executor, submit the resulting transaction evidence through the existing credit-purchase operation, and handle the returned bearer payment key.
- Avoid printing the full returned payment key. Provide a safe confirmation and explain that the value belongs in secure local storage or the `E3D_MAPS_CREDIT_KEY` environment variable.
- Keep required configuration explicit and fail with actionable messages when non-secret configuration or the external wallet executor is unavailable.
- Do not silently fall back to a local private key.
- Make the example safe to import during tests: execution should occur only through its command-line entry point, while any reusable orchestration function should be exported if consistent with repository conventions.
- Update `README.md` to point developers to `E3DPaymentsClient`, the entitlement client, and `examples/04-buy-maps-credits.ts` as the supported integration path.
- Document the flow in this order: inspect entitlements, obtain an authoritative quote, execute the transfer with an injected wallet executor, submit the purchase, store the returned bearer key, and reissue Maps API keys after relevant on-chain state changes.
- State clearly in the README that this repository does not publish a separate client SDK and that integrators should not place private keys in client constructors.
- Update `tests/client-and-strategy.test.js` with focused regression coverage for the example’s orchestration using injected fakes or mocks. Assert the entitlement, quote, executor, and purchase sequence and verify that transaction evidence is forwarded to the purchase call.
- Ensure the regression test performs no real network request, wallet signature, transfer, or purchase.
- Update `tests/acceptance-check.js` with stable acceptance checks that confirm the README points to the existing payment client and runnable example, and that the example does not introduce seed-phrase or private-key input.
- Keep checks behavioral or structural enough to tolerate harmless formatting changes; do not assert large source snapshots.
- Make all requested changes only in the four paths declared by `pilot:touches`.

### Acceptance Criteria

- `examples/04-buy-maps-credits.ts` demonstrates entitlement discovery followed by quote, injected transaction execution, purchase submission, and safe bearer-key handling.
- The example uses existing repository clients and transaction abstractions with no duplicated payment or entitlement implementation.
- No seed phrase or private key is requested, embedded, logged, persisted, or accepted by a client constructor.
- The default example path requires an externally supplied wallet executor and has no private-key fallback.
- README users can identify the existing payment client, entitlement client, runnable example, secure key-storage expectation, and API-key reissuance requirement.
- Automated tests verify call ordering, executor injection, transaction-evidence forwarding, and the absence of real external effects.
- No protected path, lockfile, OpenAPI file, or package-publishing configuration is changed.
- `npm install && npm test` completes successfully.

```

### Reviewer 1: grok-build

Status: revise

Reason: Pin the example's injected-executor contract, exported test surface, verify command, and no-hardcoded-discount rules so the four-file change stays implementable and private-key-free.

Replacement Spec:

```spec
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
- Hardcoding discount rules, payment prices, promotion codes, API keys, seed phrases, or private keys.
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
- Do not expose issued payment keys or other secrets in logs.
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
- Do not pass a promotion code unless it is supplied by non-secret configuration or by the entitlement/quote payload. Do not hardcode `FIRST_100_AGENTS`.
- Supply transaction execution through an injected `executeTransfer` callback owned by the example. This callback is the executor/callback boundary. Do not add an executor parameter to `E3DPaymentsClient`. Do not import or invoke `sendErc20Transfer` on the default path. Do not read `AGENT_WALLET_PRIVATE_KEY` or delegated-wallet helpers.
- `executeTransfer` receives quote-derived transfer details (chain, token, token address, treasury address, required amount, payment method id) and must return transaction evidence that includes `txHash` (or `hash`). The orchestration then submits that evidence through `paymentsClient.purchaseCredits`.
- Command-line entry: instantiate the real `EntitlementsClient` and `E3DPaymentsClient` from non-secret runtime config (service token, wallet, base URL). Do not construct an executor from a private key. If a caller injects `executeTransfer`, use it. Else if `--tx-hash` (or equivalent) is supplied, treat that value as already-signed external-wallet evidence and skip calling `executeTransfer`. Else fail with an actionable message that the operator must inject `executeTransfer` when embedding the function, or pass a confirmed `--tx-hash` from an external wallet, and that this example does not accept a seed phrase or private key.
- Do not silently fall back to a local private key when the executor is missing.
- Keep required non-secret configuration explicit and fail with actionable messages when the service token, wallet, or other required non-secret config is unavailable.
- After purchase, avoid printing the full returned payment key. Provide a safe confirmation (for example a redacted prefix) and explain that the value belongs in secure local storage or the `E3D_MAPS_CREDIT_KEY` environment variable. Do not `JSON.stringify` the raw purchase result if it contains `creditKey`.
- Update `README.md` to point developers to `E3DPaymentsClient`, `EntitlementsClient`, and `examples/04-buy-maps-credits.ts` as the supported integration path.
- Document the flow in this order: inspect entitlements, obtain an authoritative quote, execute the transfer with an injected wallet executor (or an externally confirmed tx hash), submit the purchase, store the returned bearer key, and reissue Maps API keys after relevant on-chain state changes.
- State clearly in the README that this repository does not publish a separate client SDK and that integrators should not place private keys in client constructors.
- Preserve existing README coverage already asserted by acceptance checks: WalletConnect, delegated wallet, headless runtime, `E3D_MAPS_CREDIT_KEY`, `E3D_POD2VID_CREDIT_KEY`, `/api/payments/credits/purchase`, and Pod2Vid. Add the new guidance; do not strip those topics.
- Update `tests/client-and-strategy.test.js` with focused regression coverage for `buyMapsCreditsWithDeps` using injected fake clients and a fake `executeTransfer`. Assert this call order: entitlement discovery, quote, executor, purchase. Assert the executor is invoked with quote-derived transfer details and that the returned `txHash` is forwarded to `purchaseCredits`. Assert that a missing executor without `txHash` throws an actionable error and does not attempt a private-key send.
- Ensure the regression test performs no real network request, wallet signature, transfer, or purchase.
- Update `tests/acceptance-check.js` with stable acceptance checks that confirm: the README names `E3DPaymentsClient` and `examples/04-buy-maps-credits.ts`; the example exists; the example uses `EntitlementsClient` and `E3DPaymentsClient`; the example does not match seed-phrase or private-key input (`seed phrase`, `SEED_PHRASE`, `MNEMONIC`, `AGENT_WALLET_PRIVATE_KEY`, `privateKey` constructor usage). Keep checks behavioral or structural enough to tolerate harmless formatting changes; do not assert large source snapshots.
- Make all requested changes only in the four paths declared by `pilot:touches`.

### Acceptance Criteria

- `examples/04-buy-maps-credits.ts` demonstrates entitlement discovery followed by quote, injected transaction execution (or externally supplied tx hash), purchase submission, and safe bearer-key handling.
- The example uses existing repository clients with no duplicated payment or entitlement implementation and no default `sendErc20Transfer` / private-key path.
- `buyMapsCreditsWithDeps` is exported and is safe to import from tests without executing the paid flow.
- No seed phrase or private key is requested, embedded, logged, persisted, or accepted by a client constructor.
- The default example path requires an injected `executeTransfer` or an externally confirmed `--tx-hash` and has no private-key fallback.
- README users can identify the existing payment client, entitlement client, runnable example, secure key-storage expectation, API-key reissuance requirement, and the fact that this repo does not publish a separate SDK.
- Automated tests verify call ordering, executor injection, transaction-evidence forwarding, and the absence of real external effects.
- Acceptance checks confirm README pointers and the example's lack of seed-phrase or private-key input.
- No protected path, lockfile, OpenAPI file, or package-publishing configuration is changed.
- `npm install && npm test && npm run check` completes successfully.
```

Raw Response:

```text
I'll review the draft against the listed files and constraints so the verdict matches what's actually implementable.The spec limits edits to four files, so I'm checking the payment client, example, and tests to see whether that constraint is actually implementable.The spec’s four-file scope is sound, but the executor contract, CLI entry, and verify command would let an implementer wire the private-key transfer helper or skip acceptance checks. Tightening those before approval.---STATUS---
status: revise
reason: Pin the example's injected-executor contract, exported test surface, verify command, and no-hardcoded-discount rules so the four-file change stays implementable and private-key-free.

```spec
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
- Hardcoding discount rules, payment prices, promotion codes, API keys, seed phrases, or private keys.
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
- Do not expose issued payment keys or other secrets in logs.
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
- Do not pass a promotion code unless it is supplied by non-secret configuration or by the entitlement/quote payload. Do not hardcode `FIRST_100_AGENTS`.
- Supply transaction execution through an injected `executeTransfer` callback owned by the example. This callback is the executor/callback boundary. Do not add an executor parameter to `E3DPaymentsClient`. Do not import or invoke `sendErc20Transfer` on the default path. Do not read `AGENT_WALLET_PRIVATE_KEY` or delegated-wallet helpers.
- `executeTransfer` receives quote-derived transfer details (chain, token, token address, treasury address, required amount, payment method id) and must return transaction evidence that includes `txHash` (or `hash`). The orchestration then submits that evidence through `paymentsClient.purchaseCredits`.
- Command-line entry: instantiate the real `EntitlementsClient` and `E3DPaymentsClient` from non-secret runtime config (service token, wallet, base URL). Do not construct an executor from a private key. If a caller injects `executeTransfer`, use it. Else if `--tx-hash` (or equivalent) is supplied, treat that value as already-signed external-wallet evidence and skip calling `executeTransfer`. Else fail with an actionable message that the operator must inject `executeTransfer` when embedding the function, or pass a confirmed `--tx-hash` from an external wallet, and that this example does not accept a seed phrase or private key.
- Do not silently fall back to a local private key when the executor is missing.
- Keep required non-secret configuration explicit and fail with actionable messages when the service token, wallet, or other required non-secret config is unavailable.
- After purchase, avoid printing the full returned payment key. Provide a safe confirmation (for example a redacted prefix) and explain that the value belongs in secure local storage or the `E3D_MAPS_CREDIT_KEY` environment variable. Do not `JSON.stringify` the raw purchase result if it contains `creditKey`.
- Update `README.md` to point developers to `E3DPaymentsClient`, `EntitlementsClient`, and `examples/04-buy-maps-credits.ts` as the supported integration path.
- Document the flow in this order: inspect entitlements, obtain an authoritative quote, execute the transfer with an injected wallet executor (or an externally confirmed tx hash), submit the purchase, store the returned bearer key, and reissue Maps API keys after relevant on-chain state changes.
- State clearly in the README that this repository does not publish a separate client SDK and that integrators should not place private keys in client constructors.
- Preserve existing README coverage already asserted by acceptance checks: WalletConnect, delegated wallet, headless runtime, `E3D_MAPS_CREDIT_KEY`, `E3D_POD2VID_CREDIT_KEY`, `/api/payments/credits/purchase`, and Pod2Vid. Add the new guidance; do not strip those topics.
- Update `tests/client-and-strategy.test.js` with focused regression coverage for `buyMapsCreditsWithDeps` using injected fake clients and a fake `executeTransfer`. Assert this call order: entitlement discovery, quote, executor, purchase. Assert the executor is invoked with quote-derived transfer details and that the returned `txHash` is forwarded to `purchaseCredits`. Assert that a missing executor without `txHash` throws an actionable error and does not attempt a private-key send.
- Ensure the regression test performs no real network request, wallet signature, transfer, or purchase.
- Update `tests/acceptance-check.js` with stable acceptance checks that confirm: the README names `E3DPaymentsClient` and `examples/04-buy-maps-credits.ts`; the example exists; the example uses `EntitlementsClient` and `E3DPaymentsClient`; the example does not match seed-phrase or private-key input (`seed phrase`, `SEED_PHRASE`, `MNEMONIC`, `AGENT_WALLET_PRIVATE_KEY`, `privateKey` constructor usage). Keep checks behavioral or structural enough to tolerate harmless formatting changes; do not assert large source snapshots.
- Make all requested changes only in the four paths declared by `pilot:touches`.

### Acceptance Criteria

- `examples/04-buy-maps-credits.ts` demonstrates entitlement discovery followed by quote, injected transaction execution (or externally supplied tx hash), purchase submission, and safe bearer-key handling.
- The example uses existing repository clients with no duplicated payment or entitlement implementation and no default `sendErc20Transfer` / private-key path.
- `buyMapsCreditsWithDeps` is exported and is safe to import from tests without executing the paid flow.
- No seed phrase or private key is requested, embedded, logged, persisted, or accepted by a client constructor.
- The default example path requires an injected `executeTransfer` or an externally confirmed `--tx-hash` and has no private-key fallback.
- README users can identify the existing payment client, entitlement client, runnable example, secure key-storage expectation, API-key reissuance requirement, and the fact that this repo does not publish a separate SDK.
- Automated tests verify call ordering, executor injection, transaction-evidence forwarding, and the absence of real external effects.
- Acceptance checks confirm README pointers and the example's lack of seed-phrase or private-key input.
- No protected path, lockfile, OpenAPI file, or package-publishing configuration is changed.
- `npm install && npm test && npm run check` completes successfully.
```
```

### Reviewer 2: claude

Status: approved

Reason: Spec is internally consistent, tightly scoped to 4 files, and fully specifies the executor-injection contract, test coverage, and acceptance checks needed to implement it safely.

Raw Response:

```text
---STATUS---
status: approved
reason: Spec is internally consistent, tightly scoped to 4 files, and fully specifies the executor-injection contract, test coverage, and acceptance checks needed to implement it safely.
```

### Reviewer 3: codex

Status: revise

Reason: The draft conflicts by requiring the example to mention “seed phrase or private key” while acceptance checks forbid those phrases, and by permitting a key prefix in logs while prohibiting exposure of issued keys.

Replacement Spec:

```spec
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
- Hardcoding discount rules, payment prices, promotion codes, API keys, seed phrases, or private keys.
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
- Do not expose issued payment keys or other secrets in logs, including prefixes or suffixes derived from those values.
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
- Do not pass a promotion code unless it is supplied by non-secret configuration or by the entitlement/quote payload. Do not hardcode `FIRST_100_AGENTS`.
- Supply transaction execution through an injected `executeTransfer` callback owned by the example. This callback is the executor/callback boundary. Do not add an executor parameter to `E3DPaymentsClient`. Do not import or invoke `sendErc20Transfer` on the default path. Do not read `AGENT_WALLET_PRIVATE_KEY` or delegated-wallet helpers.
- `executeTransfer` receives quote-derived transfer details (chain, token, token address, treasury address, required amount, payment method id) and must return transaction evidence that includes `txHash` (or `hash`). The orchestration then submits that evidence through `paymentsClient.purchaseCredits`.
- Command-line entry: instantiate the real `EntitlementsClient` and `E3DPaymentsClient` from non-secret runtime config (service token, wallet, base URL). Do not construct an executor from a private key. If a caller injects `executeTransfer`, use it. Else if `--tx-hash` (or equivalent) is supplied, treat that value as already-signed external-wallet evidence and skip calling `executeTransfer`. Else fail with an actionable message that the operator must inject `executeTransfer` when embedding the function or pass a confirmed `--tx-hash` from an external wallet. The message must also state that secret wallet credentials are not accepted by this example, without requiring any particular forbidden phrase.
- Do not silently fall back to a local private key when the executor is missing.
- Keep required non-secret configuration explicit and fail with actionable messages when the service token, wallet, or other required non-secret config is unavailable.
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
- The default example path requires an injected `executeTransfer` or an externally confirmed `--tx-hash` and has no private-key fallback.
- No part of an issued payment key is written to logs; successful purchase output only confirms issuance and gives secure-storage guidance.
- README users can identify the existing payment client, entitlement client, runnable example, secure key-storage expectation, API-key reissuance requirement, and the fact that this repo does not publish a separate SDK.
- Automated tests verify call ordering, executor injection, transaction-evidence forwarding, and the absence of real external effects.
- Acceptance checks confirm README pointers and the example's lack of executable seed-phrase or private-key inputs without rejecting explanatory safety text.
- No protected path, lockfile, OpenAPI file, or package-publishing configuration is changed.
- `npm install && npm test && npm run check` completes successfully.
```

Raw Response:

```text
---STATUS---
status: revise
reason: The draft conflicts by requiring the example to mention “seed phrase or private key” while acceptance checks forbid those phrases, and by permitting a key prefix in logs while prohibiting exposure of issued keys.
```spec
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
- Hardcoding discount rules, payment prices, promotion codes, API keys, seed phrases, or private keys.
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
- Do not expose issued payment keys or other secrets in logs, including prefixes or suffixes derived from those values.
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
- Do not pass a promotion code unless it is supplied by non-secret configuration or by the entitlement/quote payload. Do not hardcode `FIRST_100_AGENTS`.
- Supply transaction execution through an injected `executeTransfer` callback owned by the example. This callback is the executor/callback boundary. Do not add an executor parameter to `E3DPaymentsClient`. Do not import or invoke `sendErc20Transfer` on the default path. Do not read `AGENT_WALLET_PRIVATE_KEY` or delegated-wallet helpers.
- `executeTransfer` receives quote-derived transfer details (chain, token, token address, treasury address, required amount, payment method id) and must return transaction evidence that includes `txHash` (or `hash`). The orchestration then submits that evidence through `paymentsClient.purchaseCredits`.
- Command-line entry: instantiate the real `EntitlementsClient` and `E3DPaymentsClient` from non-secret runtime config (service token, wallet, base URL). Do not construct an executor from a private key. If a caller injects `executeTransfer`, use it. Else if `--tx-hash` (or equivalent) is supplied, treat that value as already-signed external-wallet evidence and skip calling `executeTransfer`. Else fail with an actionable message that the operator must inject `executeTransfer` when embedding the function or pass a confirmed `--tx-hash` from an external wallet. The message must also state that secret wallet credentials are not accepted by this example, without requiring any particular forbidden phrase.
- Do not silently fall back to a local private key when the executor is missing.
- Keep required non-secret configuration explicit and fail with actionable messages when the service token, wallet, or other required non-secret config is unavailable.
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
- The default example path requires an injected `executeTransfer` or an externally confirmed `--tx-hash` and has no private-key fallback.
- No part of an issued payment key is written to logs; successful purchase output only confirms issuance and gives secure-storage guidance.
- README users can identify the existing payment client, entitlement client, runnable example, secure key-storage expectation, API-key reissuance requirement, and the fact that this repo does not publish a separate SDK.
- Automated tests verify call ordering, executor injection, transaction-evidence forwarding, and the absence of real external effects.
- Acceptance checks confirm README pointers and the example's lack of executable seed-phrase or private-key inputs without rejecting explanatory safety text.
- No protected path, lockfile, OpenAPI file, or package-publishing configuration is changed.
- `npm install && npm test && npm run check` completes successfully.
```
```

### Reviewer 4: devin

Status: approved

Reason: Spec is internally consistent, safety constraints are comprehensive and measurable, acceptance criteria map 1-to-1 to requirements, and all changes are bounded to the four declared pilot:touches paths.

Raw Response:

```text
---STATUS---
status: approved
reason: Spec is internally consistent, safety constraints are comprehensive and measurable, acceptance criteria map 1-to-1 to requirements, and all changes are bounded to the four declared pilot:touches paths.
```

### Reviewer 5: local

Status: approved

Reason: (no reason provided by reviewer)

Raw Response:

```text
---STATUS---
status: approved
```

Round Result: not converged

At least one reviewer requested revision in round 1.

## Round 2

### Draft Before Round

```text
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
- Hardcoding discount rules, payment prices, promotion codes, API keys, seed phrases, or private keys.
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
- Do not expose issued payment keys or other secrets in logs, including prefixes or suffixes derived from those values.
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
- Do not pass a promotion code unless it is supplied by non-secret configuration or by the entitlement/quote payload. Do not hardcode `FIRST_100_AGENTS`.
- Supply transaction execution through an injected `executeTransfer` callback owned by the example. This callback is the executor/callback boundary. Do not add an executor parameter to `E3DPaymentsClient`. Do not import or invoke `sendErc20Transfer` on the default path. Do not read `AGENT_WALLET_PRIVATE_KEY` or delegated-wallet helpers.
- `executeTransfer` receives quote-derived transfer details (chain, token, token address, treasury address, required amount, payment method id) and must return transaction evidence that includes `txHash` (or `hash`). The orchestration then submits that evidence through `paymentsClient.purchaseCredits`.
- Command-line entry: instantiate the real `EntitlementsClient` and `E3DPaymentsClient` from non-secret runtime config (service token, wallet, base URL). Do not construct an executor from a private key. If a caller injects `executeTransfer`, use it. Else if `--tx-hash` (or equivalent) is supplied, treat that value as already-signed external-wallet evidence and skip calling `executeTransfer`. Else fail with an actionable message that the operator must inject `executeTransfer` when embedding the function or pass a confirmed `--tx-hash` from an external wallet. The message must also state that secret wallet credentials are not accepted by this example, without requiring any particular forbidden phrase.
- Do not silently fall back to a local private key when the executor is missing.
- Keep required non-secret configuration explicit and fail with actionable messages when the service token, wallet, or other required non-secret config is unavailable.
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
- The default example path requires an injected `executeTransfer` or an externally confirmed `--tx-hash` and has no private-key fallback.
- No part of an issued payment key is written to logs; successful purchase output only confirms issuance and gives secure-storage guidance.
- README users can identify the existing payment client, entitlement client, runnable example, secure key-storage expectation, API-key reissuance requirement, and the fact that this repo does not publish a separate SDK.
- Automated tests verify call ordering, executor injection, transaction-evidence forwarding, and the absence of real external effects.
- Acceptance checks confirm README pointers and the example's lack of executable seed-phrase or private-key inputs without rejecting explanatory safety text.
- No protected path, lockfile, OpenAPI file, or package-publishing configuration is changed.
- `npm install && npm test && npm run check` completes successfully.

```

### Reviewer 1: grok-build

Status: approved

Reason: The spec is implementable against existing client APIs, scoped to the four allowed files, and encodes the entitlement-quote-executor-purchase flow with testable wallet-safety constraints.

Raw Response:

```text
I'll review the draft against the repository so the verdict is based on what the clients, example, and tests actually do.I'll check the example, payments client, tests, and README against the spec so any remaining gaps are concrete.---STATUS---
status: approved
reason: The spec is implementable against existing client APIs, scoped to the four allowed files, and encodes the entitlement-quote-executor-purchase flow with testable wallet-safety constraints.
```

### Reviewer 2: claude

Status: approved

Reason: Spec is internally consistent, appropriately scoped to 4 files, enforces the no-private-key/no-duplicate-SDK constraints with concrete testable acceptance criteria, and leaves reasonable hedges for exact existing method names.

Raw Response:

```text
---STATUS---
status: approved
reason: Spec is internally consistent, appropriately scoped to 4 files, enforces the no-private-key/no-duplicate-SDK constraints with concrete testable acceptance criteria, and leaves reasonable hedges for exact existing method names.
```

### Reviewer 3: codex

Status: revise

Reason: The draft incorrectly classifies the service token as non-secret, conflicting with its own requirement not to expose secrets.

Replacement Spec:

```spec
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
```

Raw Response:

```text
---STATUS---
status: revise
reason: The draft incorrectly classifies the service token as non-secret, conflicting with its own requirement not to expose secrets.
```spec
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
```
```

### Reviewer 4: devin

Status: approved

Reason: Spec is internally consistent, covers all AGENTS.md safety rules, correctly scopes changes to four files, and has unambiguous testable acceptance criteria with no conflicting constraints.

Raw Response:

```text
---STATUS---
status: approved
reason: Spec is internally consistent, covers all AGENTS.md safety rules, correctly scopes changes to four files, and has unambiguous testable acceptance criteria with no conflicting constraints.
```

### Reviewer 5: local

Status: approved

Reason: (no reason provided by reviewer)

Raw Response:

```text
---STATUS---
status: approved
```

Round Result: not converged

At least one reviewer requested revision in round 2.

## Round 3

### Draft Before Round

```text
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

```

### Reviewer 1: grok-build

Status: approved

Reason: Four-file spec matches existing EntitlementsClient/E3DPaymentsClient APIs, keeps signing out of HTTP clients, and is testable without SDK, OpenAPI, or private-key-path changes.

Raw Response:

```text
I'll review the draft against the repo so the approval or revision is based on the actual payment-rail files and constraints.I'll inspect the payment clients, example, tests, and README next to check whether the draft matches the real APIs and safety rules.---STATUS---
status: approved
reason: Four-file spec matches existing EntitlementsClient/E3DPaymentsClient APIs, keeps signing out of HTTP clients, and is testable without SDK, OpenAPI, or private-key-path changes.
```

### Reviewer 2: claude

Status: approved

Reason: Spec is scoped, coherent, addresses prior concerns (no default private-key path, entitlement-first, safe key handling, acceptance checks tolerant of safety text) with clear file-touch and verification constraints.

Raw Response:

```text
---STATUS---
status: approved
reason: Spec is scoped, coherent, addresses prior concerns (no default private-key path, entitlement-first, safe key handling, acceptance checks tolerant of safety text) with clear file-touch and verification constraints.
```

### Reviewer 3: codex

Status: approved

Reason: The draft is coherent, implementation-ready, safety-aligned, and provides specific behavioral and acceptance criteria within a tightly bounded scope.

Raw Response:

```text
---STATUS---
status: approved
reason: The draft is coherent, implementation-ready, safety-aligned, and provides specific behavioral and acceptance criteria within a tightly bounded scope.
```

### Reviewer 4: devin

Status: approved

Reason: Spec is internally consistent, security constraints are complete, injected-executor boundary is precisely specified, test isolation and acceptance-check false-positive guards are adequate, and scope is bounded to four files.

Raw Response:

```text
---STATUS---
status: approved
reason: Spec is internally consistent, security constraints are complete, injected-executor boundary is precisely specified, test isolation and acceptance-check false-positive guards are adequate, and scope is bounded to four files.
```

### Reviewer 5: local

Status: approved

Reason: (no reason provided by reviewer)

Raw Response:

```text
---STATUS---
status: approved
```

## Final Outcome

Converged in round 3.
