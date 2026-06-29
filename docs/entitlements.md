# Entitlements

E3D is the source of truth for entitlement and discount policy. Agents should call `/api/entitlements/resolve` with an entitlement session token or agent service token.

Do not infer premium status from a wallet address alone. Wallet ownership is proven during onboarding, and runtime calls use issued bearer credentials.
