# Maps Credits

Maps credit purchases are handled by E3D Product Payments, not by a Maps-owned purchase API. Manual mode first calls `POST /api/payments/credits/quote` for `product=maps`, prints the exact quoted amount plus chain, token, payment method, and treasury, then accepts a transaction hash and registers it with `POST /api/payments/credits/purchase`.

Supported payment methods:

- `base-we3d`: pay with wE3D on Base. This is the x402-compatible path. The wallet must hold wE3D on Base and a small amount of ETH on Base for gas.
- `ethereum-e3d`: pay with E3D on Ethereum mainnet. This is a direct ERC-20 transfer path, not x402, but it issues the same Maps credits after the server verifies the transfer.

Examples:

```bash
e3d-agent maps buy-credits --amount 1000 --payment-method base-we3d
e3d-agent maps buy-credits --tx-hash 0x... --payment-method base-we3d

e3d-agent maps buy-credits --amount 1000 --payment-method ethereum-e3d
e3d-agent maps buy-credits --tx-hash 0x... --payment-method ethereum-e3d
```

Automated delegated-wallet purchase:

```bash
AGENT_WALLET_PRIVATE_KEY=0x... \
E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true \
ETHEREUM_RPC_URL=https://... \
e3d-agent maps buy-credits \
  --amount 1000 \
  --payment-method ethereum-e3d \
  --send \
  --yes
```

`--send` performs the ERC-20 transfer from the agent wallet, waits for confirmation, registers the tx hash, and saves the returned Maps payment credit key. It is refused unless both `AGENT_WALLET_PRIVATE_KEY` and `E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true` are present, and `--yes` confirms the printed pre-flight transaction warning.

Successful purchases return a payment credit key such as `e3d_maps_pay_...`; store it as `E3D_MAPS_CREDIT_KEY` for later balance checks. Automated delegated-wallet purchases must require `E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true` and must print a pre-flight warning with transaction details.

To get wE3D on Base, bridge/wrap E3D from Ethereum to Base using the project's supported bridge/wrapper flow, then fund the same agent wallet with a little Base ETH for gas. Sending Ethereum mainnet E3D directly to the Base treasury address will not create wE3D; it must be transferred on the chain named by the selected payment method.
