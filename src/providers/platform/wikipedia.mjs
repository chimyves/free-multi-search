import { fetchJson } from "../../core/http.mjs";
import { cleanText, stripHtml } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";

const LANGS = ["zh", "en", "ja"];

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 10000 } = options;
  const lang = LANGS.includes(options.lang) ? options.lang : "zh";
  const host = lang + ".wikipedia.org";
  const url = "https://" + host + "/w/api.php?action=query&list=search&srsearch=" +
    encodeURIComponent(query) + "&format=json&srlimit=" + maxResults;
  const data = await fetchJson(url, {
    headers: { accept: "application/json", "user-agent": "free-search-mcode/1.0.0" },
    timeoutMs,
    signal
  });
  const rows = data && data.query && Array.isArray(data.query.search) ? data.query.search : [];
  const sources = rows.map((row) => {
    const source = {
      url: "https://" + host + "/wiki/" + encodeURIComponent(String(row.title).replace(/ /g, "_")),
      title: row.title
    };
    if (row.snippet) source.snippet = cleanText(stripHtml(row.snippet), 200);
    return source;
  });
  return { sources: uniqueSources(sources, maxResults) };
}
