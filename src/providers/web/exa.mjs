import { mcpCallText } from "../../core/http.mjs";
import { cleanText, formatDate } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";
import { SNIPPET_MAX_CHARS } from "../../registry.mjs";

const URL = "https://mcp.exa.ai/mcp";
const DAY_MS = 86400000;

function withinTimeWindow(publishedAt, timeRange) {
  if (!timeRange) return true;
  const date = Date.parse(String(publishedAt || ""));
  if (!Number.isFinite(date)) return true;
  const days = Number(timeRange.days);
  if (!Number.isFinite(days) || days <= 0) return true;
  return date >= Date.now() - days * DAY_MS - DAY_MS;
}

export async function search(query, options = {}) {
  const { maxResults = 5, timeRange = null, signal, timeoutMs = 10000 } = options;
  const text = await mcpCallText(URL, "web_search_exa", { query, numResults: maxResults }, { timeoutMs, signal });
  const blocks = text.split(/\n(?=Title:)/);
  const sources = [];
  for (const block of blocks) {
    const title = block.match(/^Title: (.+)$/m)?.[1];
    const url = block.match(/^URL: (\S+)$/m)?.[1];
    const published = block.match(/^Published: (.+)$/m)?.[1];
    const highlights = block.split(/^Highlights:$/m)[1]
      ?.split("\n")
      .filter((line) => line.trim() && !line.trim().startsWith("..."))
      .slice(0, 3)
      .join(" ");
    if (!url) continue;
    const source = { url };
    if (title) source.title = title;
    if (highlights) source.snippet = cleanText(highlights, SNIPPET_MAX_CHARS);
    const date = formatDate(published);
    if (date) source.publishedAt = date;
    if (withinTimeWindow(source.publishedAt, timeRange)) sources.push(source);
  }
  return { sources: uniqueSources(sources, maxResults) };
}
