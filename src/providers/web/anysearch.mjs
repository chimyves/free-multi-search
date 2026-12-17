import { fetchJson } from "../../core/http.mjs";
import { cleanText } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";
import { SNIPPET_MAX_CHARS } from "../../registry.mjs";

const URL = "https://api.anysearch.com/v1/search";

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 12000 } = options;
  const data = await fetchJson(URL, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query, max_results: maxResults }),
    timeoutMs,
    signal
  });
  if (!data || data.code !== 0) throw new Error("API error: " + String((data && (data.message || data.code)) || "unknown"));
  const rows = data.data && Array.isArray(data.data.results) ? data.data.results : [];
  const sources = rows
    .filter((row) => row && row.url)
    .map((row) => {
      const source = { url: String(row.url) };
      if (row.title) source.title = String(row.title);
      if (row.snippet) source.snippet = cleanText(row.snippet, SNIPPET_MAX_CHARS);
      return source;
    });
  return { sources: uniqueSources(sources, maxResults) };
}
