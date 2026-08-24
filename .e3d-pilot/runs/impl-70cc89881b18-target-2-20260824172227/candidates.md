---
selected: candidate-1
reason: approved idea implementation
focus: revenue
---

# Candidates

## Proposed Candidates

### Candidate 1: Keep agent payments as the server-side rail for the SDK
Duplicate: no
Dedup rationale: Fleet idea idea-70cc89881b18; e3d-sdk owns the published client SDKs.
Category: other
Analogy: Stripe SDK / Twilio SDK -- the payments library ships inside the developer integration surface, not as a separate portal.
Attraction (1-5): 4
Retention (1-5): 5
Effort: medium
Revenue (1-5|n/a): 5
Description: This repository already implements quote → on-chain transfer → /api/payments/credits/purchase → bearer-key. Do not add a second TypeScript/Python/Go SDK here (that is e3d-sdk PR #2). Scope is only: keep E3DPaymentsClient / entitlements as the HTTP authority, add or update a runnable example that injects an executor (no private keys in the SDK constructor), and point README at the existing payments client. Do not modify openapi/**. Do not publish npm/PyPI/Go modules from this repo.
