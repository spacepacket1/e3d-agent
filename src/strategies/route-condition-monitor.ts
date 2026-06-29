'use strict';

async function monitorRouteConditions({ loadRoute, routeIds = [], intervalMs = 60000, minDelta = 0, onChange, once = false } = {}) {
  const previous = new Map();
  async function tick() {
    for (const routeId of routeIds) {
      const current = await loadRoute(routeId);
      const old = previous.get(routeId);
      previous.set(routeId, current);
      if (!old) continue;
      const delta = Math.abs(Number(current.score || 0) - Number(old.score || 0));
      if (delta >= minDelta) await onChange({ routeId, current, previous: old, delta });
    }
  }
  await tick();
  if (once) return;
  const timer = setInterval(() => tick().catch((err) => console.error(err.message)), intervalMs);
  return () => clearInterval(timer);
}

module.exports = { monitorRouteConditions };
