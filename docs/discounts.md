# Discounts

Discount policy lives in E3D. The agent reads `discountSource`, `nonStackingDiscounts`, `recommendedActions`, and `capabilitiesExpiresAt` from entitlement responses.

Use `src/strategies/maximize-discounts.ts` to decide whether to claim promotions or refresh a Maps API key. Do not hardcode discount precedence in custom strategies.
