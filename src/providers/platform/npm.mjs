import { fetchJson } from "../../core/http.mjs";
import { cleanText } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";

const API = "https://registry.npmjs.com/-/v1/search";

export async function search(query, options = {}) {
  const { maxResults = 5, signal, timeoutMs = 12000 } = options;
  const url = API + "?text=" + encodeURIComponent(query) + "&size=" + maxResults;
  const data = await fetchJson(url, {
    headers: { accept: "application/json", "user-agent": "free-search-mcode/1.0.0" },
    timeoutMs,
    signal
  });
  const rows = Array.isArray(data && data.objects) ? data.objects : [];
  const sources = [];
  for (const row of rows) {
    const pkg = row && row.package;
    if (!pkg || !pkg.name) continue;
    const link = (pkg.links && pkg.links.npm) || ("https://www.npmjs.com/package/" + pkg.name);
    const source = { url: link, title: String(pkg.name) };
    const desc = pkg.description ? cleanText(pkg.description, 160) : "";
    if (pkg.version || desc) source.snippet = cleanText("v" + (pkg.version || "?") + (desc ? " — " + desc : ""), 200);
    sources.push(source);
  }
  return { sources: uniqueSources(sources, maxResults) };
}
