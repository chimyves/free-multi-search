import { fetchJson } from "../../core/http.mjs";
import { cleanText } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";

const API = "https://api.juejin.cn/search_api/v1/search";

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 10000 } = options;
  const url = API + "?query=" + encodeURIComponent(query) + "&id_type=0&cursor=0&limit=" + maxResults;
  const data = await fetchJson(url, {
    headers: { accept: "application/json", "user-agent": "free-search-mcode/1.0.0" },
    timeoutMs,
    signal
  });
  if (!data || data.err_no !== 0) throw new Error("API error: " + String((data && (data.err_msg || data.err_no)) || "unknown"));
  const rows = Array.isArray(data.data) ? data.data : [];
  const sources = [];
  for (const row of rows) {
    const info = row && row.result_model && row.result_model.article_info;
    if (!info || !info.article_id) continue;
    const source = { url: "https://juejin.cn/post/" + info.article_id, title: info.title || String(info.article_id) };
    if (info.brief_content) source.snippet = cleanText(info.brief_content, 200);
    sources.push(source);
  }
  return { sources: uniqueSources(sources, maxResults) };
}
