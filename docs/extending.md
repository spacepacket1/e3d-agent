# Extending

Add custom strategy modules under `src/strategies/` and wire them from a new file under `examples/` or your own entry point.

Use `MapsClient` to read Maps signals and place Ethereum actions inside the strategy callback. For on-chain work, use viem or ethers.js.

Transaction safety controls required for custom strategies:

- dry-run or simulation before submission;
- contract allowlists;
- chain ID checks;
- max spend and slippage limits;
- idempotency keys so one signal cannot submit duplicate transactions;
- delegated wallet warnings and opt-in checks.

Long-running strategies should handle credit exhaustion and `CAPABILITIES_EXPIRED` by exiting cleanly with an instruction to re-issue the Maps API key.
