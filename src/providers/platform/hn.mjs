import { fetchJson } from "../../core/http.mjs";
import { uniqueSources } from "../../core/sources.mjs";

const API = "https://hn.algolia.com/api/v1/search";

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 12000 } = options;
  const url = API + "?query=" + encodeURIComponent(query) + "&hitsPerPage=" + maxResults;
  const data = await fetchJson(url, {
    headers: { accept: "application/json", "user-agent": "free-search-mcode/1.0.0" },
    timeoutMs,
    signal
  });
  const rows = Array.isArray(data && data.hits) ? data.hits : [];
  const sources = [];
  for (const hit of rows) {
    const title = hit.title || hit.story_title;
    if (!title) continue;
    const link = hit.url || ("https://news.ycombinator.com/item?id=" + hit.objectID);
    const source = { url: link, title: String(title) };
    if (hit.points !== undefined || hit.num_comments !== undefined) {
      source.snippet = "HN discussion · " + (hit.points || 0) + " points · " + (hit.num_comments || 0) + " comments";
    }
    sources.push(source);
  }
  return { sources: uniqueSources(sources, maxResults) };
}
