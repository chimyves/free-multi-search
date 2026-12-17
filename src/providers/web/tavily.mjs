import { fetchJson } from "../../core/http.mjs";
import { cleanText } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";
import { SNIPPET_MAX_CHARS } from "../../registry.mjs";

const URL = "https://api.tavily.com/search";

export async function search(query, options = {}) {
  const { maxResults = 5, timeRange = null, signal, timeoutMs = 12000 } = options;
  const body = { query, max_results: Math.min(Math.max(maxResults, 1), 20), search_depth: "basic" };
  if (timeRange) body.time_range = timeRange.label;
  const data = await fetchJson(URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "x-tavily-access-mode": "keyless"
    },
    body: JSON.stringify(body),
    timeoutMs,
    signal
  });
  const rows = Array.isArray(data && data.results) ? data.results : [];
  const sources = rows
    .filter((row) => row && row.url)
    .map((row) => {
      const source = { url: String(row.url) };
      if (row.title) source.title = String(row.title);
      if (row.content) source.snippet = cleanText(row.content, SNIPPET_MAX_CHARS);
      return source;
    });
  return { sources: uniqueSources(sources, maxResults) };
}
