# Pod2Vid

Pod2Vid uses the same E3D Product Payments flow as Maps, but with `product=pod2vid` and a product credit key returned as `E3D_POD2VID_CREDIT_KEY`.

Recommended sequence:

```bash
e3d-agent entitlements
e3d-agent pod2vid buy-credits --amount 1000 --payment-method base-we3d
e3d-agent pod2vid render --transcript ./script.txt --preset transcript_short --wait --download ./output
```

Common commands:

```bash
e3d-agent pod2vid credits
e3d-agent pod2vid buy-credits --amount 1000 --payment-method base-we3d
e3d-agent pod2vid quote --transcript ./script.txt --preset transcript_short
e3d-agent pod2vid render --transcript ./script.txt --preset transcript_short --webhook https://agent.example.com/hooks/pod2vid --wait --download ./output
e3d-agent pod2vid status --job pod2vid_job_...
e3d-agent pod2vid artifacts --job pod2vid_job_... --download ./output
e3d-agent pod2vid revise --job pod2vid_job_... --type subtitle_style --subtitle-style bold_mobile --wait --download ./output
e3d-agent pod2vid archive --job pod2vid_job_...
```

Notes:

- `buy-credits` still uses `POST /api/payments/credits/quote` and `POST /api/payments/credits/purchase`; only the `product` changes.
- `render` accepts `--input`, `--transcript`, `--text`, or `--upload-id`.
- `--webhook` passes a `webhookUrl` through to the hosted Pod2Vid API.
- `--wait` polls job status until a terminal state, then optionally downloads artifacts.
- Phase 5 supports revision types `thumbnail`, `metadata`, and `subtitle_style`.
- Delegated-wallet automated purchases keep the same safeguards as Maps: `AGENT_WALLET_PRIVATE_KEY`, `E3D_AGENT_ALLOW_DELEGATED_TRANSACTIONS=true`, `--send`, and `--yes`.
