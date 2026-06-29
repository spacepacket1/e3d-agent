'use strict';

async function watchNotableSignals({ mapsClient, minScore = 80, intervalMs = 60000, filter, onSignal, once = false } = {}) {
  if (!mapsClient) throw new Error('watchNotableSignals requires mapsClient');
  const seen = new Set();
  async function tick() {
    const payload = await mapsClient.notable({ minScore });
    const signals = Array.isArray(payload) ? payload : (payload.signals || payload.items || []);
    for (const signal of signals) {
      const id = signal.id || signal.signal_id || JSON.stringify(signal);
      if (seen.has(id)) continue;
      if (filter && !filter(signal)) continue;
      seen.add(id);
      await onSignal(signal);
    }
  }
  await tick();
  if (once) return;
  const timer = setInterval(() => tick().catch((err) => console.error(err.message)), intervalMs);
  return () => clearInterval(timer);
}

module.exports = { watchNotableSignals };
