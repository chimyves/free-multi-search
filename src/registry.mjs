export const SERVER_NAME = "free-search";
export const VERSION = "1.0.0";
export const DEFAULT_MAX_RESULTS = 8;
export const SNIPPET_MAX_CHARS = 220;

export const WEB_PROVIDERS = {
  exa: {
    label: "Exa",
    timeoutMs: 10000,
    languages: ["zh", "en"],
    timeRange: "client-filter",
    note: "Anonymous MCP endpoint (web_search_exa); no key. Time window filters returned dates client-side."
  },
  keenable: {
    label: "Keenable",
    timeoutMs: 12000,
    languages: ["zh", "en"],
    timeRange: "api",
    note: "Anonymous MCP endpoint (search_web_pages); no key. Fresh-news strength."
  },
  anysearch: {
    label: "AnySearch",
    timeoutMs: 12000,
    languages: ["zh", "en"],
    timeRange: "none",
    note: "Anonymous REST API; no key. Strong Chinese results; slower than others on Chinese queries."
  },
  tavily: {
    label: "Tavily",
    timeoutMs: 12000,
    languages: ["zh", "en"],
    timeRange: "api",
    note: "Anonymous access mode via x-tavily-access-mode: keyless; no key. Shared-IP keyless rate limit is easy to hit (HTTP 429)."
  },
  parallel: {
    label: "Parallel",
    timeoutMs: 15000,
    languages: ["zh", "en"],
    timeRange: "soft",
    note: "Anonymous MCP endpoint (web_search); no key. Works for Chinese and English queries; result language may vary."
  }
};

export const DEFAULT_WEB_PROVIDERS = ["exa", "keenable", "anysearch", "parallel"];

export const PLATFORMS = {
  npm: { label: "npm", timeoutMs: 12000, note: "registry.npmjs.com package search API." },
  hn: { label: "Hacker News", timeoutMs: 12000, note: "hn.algolia.com search API." },
  stackoverflow: { label: "Stack Overflow", timeoutMs: 12000, note: "Stack Exchange API; anonymous quota ~300/day (official, not verified here)." },
  wikipedia: { label: "Wikipedia", timeoutMs: 10000, supportsLang: true, note: "MediaWiki API; lang selects zh/en/ja wiki host." },
  juejin: { label: "掘金", timeoutMs: 10000, note: "Search API; may return more than max_results, adapter truncates." },
  bilibili: { label: "Bilibili", timeoutMs: 10000, note: "Anonymous search API; may trigger risk control (-412)." },
  qiita: { label: "Qiita", timeoutMs: 12000, note: "Qiita API v2; relevance can be loose." }
};

export const TIME_RANGES = { day: 1, week: 7, month: 30, year: 365 };
export const PLATFORM_LANG_ENUM = ["zh", "en", "ja"];

export function parseTimeRange(value) {
  if (value === undefined || value === null || value === "") return null;
  const key = String(value).trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(TIME_RANGES, key)) return null;
  return { label: key, days: TIME_RANGES[key] };
}
