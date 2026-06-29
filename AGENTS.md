# Agent Instructions

This repo is a scaffold. Fork it and implement custom strategies in `src/strategies/`.

The purpose of the scaffold is to connect E3D Maps routing, congestion, and capital-flow intelligence to Ethereum on-chain actions. The auth, credit, entitlement, and Maps clients are infrastructure; import them rather than duplicating them.

Safety rules:

- Never ask a user for a seed phrase.
- Never ask for a private key on the default path.
- Never write private keys to files unless implementing the explicitly documented delegated wallet pattern in `docs/delegated-wallet.md`.
- Use WalletConnect or wallet deep links for wallet signatures on the default path.
- Use the delegated wallet pattern only for fully headless operation after explicit operator opt-in.
- Use E3D entitlement APIs as the policy source. Do not hardcode discount rules locally.
- Store issued API keys in local secure storage or environment variables.
- Treat E3D as the authority for Maps credit purchases. Quote with `/api/payments/credits/quote`, purchase with `/api/payments/credits/purchase`, and store returned payment keys as `E3D_MAPS_CREDIT_KEY`.
- Use `Authorization: Bearer` for Maps API calls.
- Run `e3d-agent entitlements` before paid actions to discover the current best discount.
- Re-issue Maps API keys after on-chain state changes because capabilities are snapshotted at issuance.
- For Ethereum interactions in custom strategies, use viem or ethers.js and keep the delegated wallet transaction safeguards.
- Do not duplicate auth, payment, credit management, or Maps client logic. Import from `src/e3d/`, `src/maps/`, and `src/strategies/`.
