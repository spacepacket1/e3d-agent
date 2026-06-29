# Maps Credits

Maps credit purchases are handled by E3D Product Payments, not by a Maps-owned purchase API. Manual mode first calls `POST /api/payments/credits/quote` for `product=maps`, prints the exact quoted wE3D amount plus chain, token, and treasury, then accepts a transaction hash and registers it with `POST /api/payments/credits/purchase`.

Successful purchases return a payment credit key such as `e3d_maps_pay_...`; store it as `E3D_MAPS_CREDIT_KEY` for later balance checks. Automated delegated-wallet purchases must require `E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true` and must print a pre-flight warning with transaction details.
