# Headless Lifecycle

Onboarding happens once with WalletConnect or a delegated wallet:

1. Verify wallet ownership.
2. Receive an entitlement session token.
3. Issue an agent service token.
4. Issue or refresh a Maps API key.
5. Store credentials in `~/.config/e3d-agent/config.json` or an operator secrets manager.

Runtime uses `E3D_MAPS_API_KEY` for Maps API calls and `E3D_AGENT_SERVICE_TOKEN` for entitlement and credit checks. No wallet interaction is required until the service token expires or capabilities need refresh.
