# Phase 1 Summary

- Phase: 1
- Title: Runnable Payment-Rail Example and Documentation
- Provider: codex
- Model: gpt-5.4
- Completed: 2026-08-24T10:37:25-0700
- Exit status: 0

## Implementation Handoff

- Phase 1 completed within the allowed product files: `examples/04-buy-maps-credits.ts`, `README.md`, `tests/client-and-strategy.test.js`, and `tests/acceptance-check.js`.
- Replaced the manual Example 04 flow with an import-safe `buyMapsCreditsWithDeps` orchestration function and a `require.main === module` CLI entry.
- The example now uses `EntitlementsClient.resolve()` before payment, requests the quote through `E3DPaymentsClient.quoteCredits()`, selects a quote-provided payment option, and submits purchase evidence through `E3DPaymentsClient.purchaseCredits()`.
- The executor boundary lives only in the example: callers may inject `executeTransfer`, or pass `--tx-hash` / `txHash` from an externally confirmed wallet transfer.
- No private-key fallback was added. The example does not import or invoke `sendErc20Transfer`, does not read `AGENT_WALLET_PRIVATE_KEY`, and does not accept seed phrase or private-key inputs.
- Promotion codes are only forwarded when explicitly configured or discoverable from the entitlement response; the prior hardcoded `FIRST_100_AGENTS` default was removed.
- Purchase success logging is sanitized: the example confirms issuance, tells operators to store the returned bearer key in secure local storage or `E3D_MAPS_CREDIT_KEY`, and does not print any part of the returned key.
- README now identifies `EntitlementsClient`, `E3DPaymentsClient`, and `examples/04-buy-maps-credits.ts` as the supported integration path.
- README also states that this repo does not publish a separate SDK, that private keys do not belong in client constructors, and that Maps API keys should be reissued after relevant on-chain state changes.
- Added focused regression tests for the example’s orchestration order, injected executor payload, forwarded `txHash`, externally supplied `txHash` path, and actionable failure when neither executor nor `txHash` is provided.
- Updated acceptance checks to verify the README pointers and the example’s lack of executable secret-input identifiers or `sendErc20Transfer` usage, while stripping strings/comments so safety text is not falsely rejected.
- Verification run:
- `npm install`
- `npm test`
- `npm run check`
- Result: all passed.
- Unresolved follow-up: none for Phase 1. Later phases can build higher-level integrations on top of `buyMapsCreditsWithDeps` without moving signing into the HTTP clients.

## Verification
- passed: `npm install && npm test && npm run check`

## Worktree Snapshot
- ` M .codex-spec-runner/manifest.tsv`
- ` M README.md`
- ` M examples/04-buy-maps-credits.ts`
- ` M tests/acceptance-check.js`
- ` M tests/client-and-strategy.test.js`
- `?? .codex-spec-runner/context.md`
- `?? .codex-spec-runner/summaries/phase-1.md`
- `?? .e3d-pilot/`
