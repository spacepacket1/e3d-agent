# WalletConnect

WalletConnect is the default onboarding path. The CLI prints a plain `wc:` URI so headless terminals can still display the pairing value.

Flow:

1. Pair with the wallet.
2. Read the wallet address from the approved session.
3. Request an E3D challenge for that wallet.
4. Ask the wallet to sign the challenge.
5. Submit the signature to E3D for an entitlement session.
6. Issue an agent service token and Maps API key.
