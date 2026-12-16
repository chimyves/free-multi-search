import { fetchJson } from "../../core/http.mjs";
import { cleanText, stripHtml } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";

const API = "https://qiita.com/api/v2/items";

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 12000 } = options;
  const url = API + "?query=" + encodeURIComponent(query) + "&per_page=" + maxResults;
  const data = await fetchJson(url, {
    headers: { accept: "application/json", "user-agent": "free-search-mcode/1.0.0" },
    timeoutMs,
    signal
  });
  const rows = Array.isArray(data) ? data : [];
  const sources = rows
    .filter((item) => item && item.url)
    .map((item) => {
      const source = { url: item.url, title: item.title || item.url };
      if (item.body) source.snippet = cleanText(stripHtml(item.body), 200);
      return source;
    });
  return { sources: uniqueSources(sources, maxResults) };
}
