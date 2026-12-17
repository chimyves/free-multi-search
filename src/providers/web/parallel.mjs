import { mcpCallText } from "../../core/http.mjs";
import { cleanText } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";
import { SNIPPET_MAX_CHARS } from "../../registry.mjs";

const URL = "https://search.parallel.ai/mcp";
const SESSION = (() => {
  let id = "";
  for (let i = 0; i < 32; i += 1) id += Math.floor(Math.random() * 16).toString(16);
  return id;
})();

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

function balancedJsonObjects(text) {
  const spans = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === "\"") inString = false;
      continue;
    }
    if (ch === "\"") inString = true;
    else if (ch === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === "}") {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && start >= 0) {
          spans.push(text.slice(start, i + 1));
          start = -1;
        }
      }
    }
  }
  return spans;
}

function extractPayload(text) {
  const candidates = [text, ...balancedJsonObjects(text)];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && Array.isArray(parsed.results)) return parsed;
    } catch {
      // try next candidate
    }
  }
  return null;
}

export async function search(query, options = {}) {
  const { maxResults = 5, timeRange = null, signal, timeoutMs = 15000 } = options;
  let objective = query;
  if (timeRange) objective = query + " (prefer results published after " + isoDaysAgo(timeRange.days) + ")";
  const text = await mcpCallText(
    URL,
    "web_search",
    { objective, search_queries: [query], session_id: SESSION },
    { timeoutMs, signal, headers: { "user-agent": "free-search-mcode/1.0.0" } }
  );
  const payload = extractPayload(text);
  if (!payload) throw new Error("malformed search results");
  const sources = payload.results
    .filter((row) => row && row.url)
    .map((row) => {
      const source = { url: String(row.url) };
      if (row.title) source.title = String(row.title);
      const excerpt = Array.isArray(row.excerpts) ? row.excerpts.find((e) => String(e || "").trim()) : "";
      if (excerpt) source.snippet = cleanText(excerpt, SNIPPET_MAX_CHARS);
      if (row.publish_date) source.publishedAt = String(row.publish_date);
      return source;
    });
  return { sources: uniqueSources(sources, maxResults) };
}
