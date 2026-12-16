import { normalizeUrl } from "./merge.mjs";

export function uniqueSources(list, maxResults) {
  const limit = Math.max(1, Math.floor(Number(maxResults) || 10));
  const out = [];
  const seen = new Set();
  for (const source of Array.isArray(list) ? list : []) {
    if (!source || !source.url) continue;
    const key = normalizeUrl(source.url) || String(source.url);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(source);
    if (out.length >= limit) break;
  }
  return out;
}
