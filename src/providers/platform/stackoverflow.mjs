import { fetchJson } from "../../core/http.mjs";
import { uniqueSources } from "../../core/sources.mjs";

const API = "https://api.stackexchange.com/2.3/search/advanced";

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 12000 } = options;
  const url = API + "?order=desc&sort=relevance&q=" + encodeURIComponent(query) +
    "&site=stackoverflow&pagesize=" + maxResults + "&filter=!nNPvSNVZJS";
  const data = await fetchJson(url, {
    headers: { accept: "application/json", "user-agent": "free-search-mcode/1.0.0" },
    timeoutMs,
    signal
  });
  if (data && data.error_message) throw new Error("API error: " + data.error_message);
  const rows = Array.isArray(data && data.items) ? data.items : [];
  const sources = rows
    .filter((item) => item && item.link)
    .map((item) => {
      const source = { url: item.link, title: item.title || item.link };
      if (item.score !== undefined || item.answer_count !== undefined) {
        source.snippet = (item.is_answered ? "✓ answered" : "unanswered") + " · score " + (item.score || 0) + " · " + (item.answer_count || 0) + " answers";
      }
      return source;
    });
  return { sources: uniqueSources(sources, maxResults) };
}
