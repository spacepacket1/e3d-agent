# Troubleshooting

`SERVICE_TOKEN_EXPIRED`: run `e3d-agent wallet connect` again.

`CAPABILITIES_EXPIRED`: run `e3d-agent maps issue-key`.

Missing Maps API key: run onboarding, then `e3d-agent maps issue-key`, or set `E3D_MAPS_API_KEY` from your secrets manager.

WalletConnect dependency errors: run `npm install` in this repo.
