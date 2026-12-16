const store = new Map();

export const COOLDOWN_MS = {
  rate: 10 * 60 * 1000,
  auth: 30 * 60 * 1000,
  server: 60 * 1000,
  transient: 60 * 1000,
  invalid: 60 * 1000
};

export function classifyFailure(error) {
  const status = error && typeof error.status === "number" ? error.status : null;
  const message = String(error && error.message ? error.message : error == null ? "" : error);
  if (status === 429 || /HTTP 429|rate.?limit|too many requests/i.test(message)) return "rate";
  if (status === 401 || status === 403 || /HTTP (401|403)|unauthori[sz]ed|forbidden|authentication/i.test(message)) return "auth";
  if ((status !== null && status >= 500) || /HTTP 5\d\d/i.test(message)) return "server";
  if (/timed out|timeout|aborted|\babort\b|network error|fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|socket/i.test(message)) return "transient";
  if (/invalid JSON|malformed|invalid MCP|parse|unexpected/i.test(message)) return "invalid";
  return "other";
}

export function markFailure(id, kind, now = Date.now()) {
  const duration = COOLDOWN_MS[kind];
  if (!duration) return 0;
  store.set(id, { until: now + duration, kind });
  return duration;
}

export function cooldownRemaining(id, now = Date.now()) {
  const entry = store.get(id);
  if (!entry) return 0;
  const remaining = entry.until - now;
  if (remaining <= 0) {
    store.delete(id);
    return 0;
  }
  return remaining;
}

export function clearCooldown(id) {
  store.delete(id);
}

export function resetCooldowns() {
  store.clear();
}

export function formatRemaining(ms) {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 60) return seconds + "s";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? minutes + "m" : minutes + "m " + rest + "s";
}
