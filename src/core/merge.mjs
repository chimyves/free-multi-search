const TRACKING_PARAMS = new Set([
  "fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid", "igshid",
  "spm", "scm", "ref_src", "ref_url", "si", "feature"
]);

const MULTI_PART_SUFFIXES = new Set([
  "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn", "ac.cn",
  "com.hk", "org.hk", "net.hk", "edu.hk", "gov.hk",
  "com.tw", "org.tw", "net.tw", "edu.tw", "gov.tw",
  "co.jp", "or.jp", "ne.jp", "ac.jp", "go.jp",
  "co.kr", "or.kr", "ne.kr", "go.kr", "re.kr",
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "net.uk", "sch.uk",
  "com.au", "net.au", "org.au", "edu.au", "gov.au",
  "co.nz", "net.nz", "org.nz", "govt.nz", "ac.nz",
  "co.za", "org.za", "net.za", "gov.za",
  "co.in", "net.in", "org.in", "gov.in", "ac.in",
  "com.sg", "com.my", "com.ph", "com.pk", "com.vn", "co.th", "co.id",
  "com.br", "com.mx", "com.ar", "com.tr", "com.ua", "com.pl", "com.ru",
  "co.il", "com.sa", "com.eg", "com.ng", "co.ke"
]);

export function normalizeUrl(raw) {
  const input = String(raw == null ? "" : raw).trim();
  if (!input) return "";
  let url;
  try {
    url = new URL(input);
  } catch {
    return input.toLowerCase();
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return input.toLowerCase();
  url.hash = "";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "").replace(/\.+$/, "");
  const params = new URLSearchParams();
  for (const [key, value] of url.searchParams.entries()) {
    const lower = key.toLowerCase();
    if (lower.startsWith("utm_") || TRACKING_PARAMS.has(lower)) continue;
    params.append(key, value);
  }
  const search = params.toString();
  let pathname = url.pathname.replace(/\/+$/, "");
  if (pathname === "") pathname = "/";
  return url.protocol + "//" + url.hostname + (url.port ? ":" + url.port : "") + pathname + (search ? "?" + search : "");
}

export function domainOf(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
  host = host.replace(/^www\./, "").replace(/\.+$/, "");
  if (!host) return "";
  if (!host.includes(".") || host.includes(":") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return host;
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join(".");
  return MULTI_PART_SUFFIXES.has(last2) ? parts.slice(-3).join(".") : last2;
}

function publishedTs(value) {
  const ts = Date.parse(String(value == null ? "" : value));
  return Number.isFinite(ts) ? ts : 0;
}

export function rankMerged(items, options = {}) {
  const appliesFreshness = Boolean(options.appliesFreshness);
  const list = Array.isArray(items) ? items.slice() : [];
  if (list.length <= 1) return list;

  const withinKey = (x) => [
    appliesFreshness ? -publishedTs(x && x.publishedAt) : 0,
    Number(x && x.order) || 0,
    -(Number(x && x.corroboration) || 0)
  ];
  const cmp = (a, b) => {
    const ka = withinKey(a);
    const kb = withinKey(b);
    for (let i = 0; i < ka.length; i += 1) {
      if (ka[i] !== kb[i]) return ka[i] - kb[i];
    }
    return 0;
  };

  const byDomain = new Map();
  for (const item of list) {
    const key = String((item && item.domain) || "");
    if (!byDomain.has(key)) byDomain.set(key, []);
    byDomain.get(key).push(item);
  }
  const groups = Array.from(byDomain.values());
  for (const group of groups) group.sort(cmp);
  groups.sort((a, b) => cmp(a[0], b[0]));

  const out = [];
  const longest = groups.reduce((max, group) => Math.max(max, group.length), 0);
  for (let round = 0; round < longest; round += 1) {
    for (const group of groups) {
      if (round < group.length) out.push(group[round]);
    }
  }
  return out;
}

export function mergeResults(results, options = {}) {
  const maxResults = Math.max(1, Math.floor(Number(options.maxResults) || 8));
  const freshness = Boolean(options.appliesFreshness);
  const seen = new Map();
  const merged = [];
  for (const result of Array.isArray(results) ? results : []) {
    const list = Array.isArray(result && result.sources) ? result.sources : [];
    list.forEach((source, order) => {
      if (!source || !source.url) return;
      const key = normalizeUrl(source.url);
      if (!key) return;
      const existing = seen.get(key);
      if (existing) {
        if (!existing.providers.includes(result.provider)) existing.providers.push(result.provider);
        existing.corroboration += 1;
        if (!existing.publishedAt && source.publishedAt) existing.publishedAt = source.publishedAt;
        if (!existing.snippet && source.snippet) existing.snippet = source.snippet;
        return;
      }
      const entry = {
        url: source.url,
        title: source.title || source.url,
        snippet: source.snippet || "",
        publishedAt: source.publishedAt || "",
        providers: [result.provider],
        domain: domainOf(source.url),
        order,
        corroboration: 1
      };
      seen.set(key, entry);
      merged.push(entry);
    });
  }
  return rankMerged(merged, { appliesFreshness: freshness }).slice(0, maxResults);
}
