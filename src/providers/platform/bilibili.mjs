import { fetchJson } from "../../core/http.mjs";
import { cleanText, stripHtml } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";

const API = "https://api.bilibili.com/x/web-interface/search/all/v2";

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 10000 } = options;
  const url = API + "?keyword=" + encodeURIComponent(query);
  const data = await fetchJson(url, {
    headers: {
      accept: "application/json",
      "user-agent": "free-search-mcode/1.0.0",
      referer: "https://www.bilibili.com"
    },
    timeoutMs,
    signal
  });
  if (!data || data.code !== 0) throw new Error("API error: " + String((data && (data.message || data.code)) || "unknown"));
  const sections = data.data && Array.isArray(data.data.result) ? data.data.result : [];
  const sources = [];
  for (const section of sections) {
    const rows = section && Array.isArray(section.data) ? section.data : [];
    for (const item of rows) {
      if (!item || !item.arcurl) continue;
      const source = { url: item.arcurl };
      const title = item.title ? stripHtml(item.title) : item.bvid;
      if (title) source.title = String(title);
      if (item.desc) source.snippet = cleanText(stripHtml(item.desc), 200);
      sources.push(source);
      if (sources.length >= maxResults) break;
    }
    if (sources.length >= maxResults) break;
  }
  return { sources: uniqueSources(sources, maxResults) };
}
