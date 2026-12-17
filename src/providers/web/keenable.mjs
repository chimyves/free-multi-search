import { mcpCallText } from "../../core/http.mjs";
import { cleanText, formatDate } from "../../core/text.mjs";
import { uniqueSources } from "../../core/sources.mjs";
import { SNIPPET_MAX_CHARS } from "../../registry.mjs";

const URL = "https://api.keenable.ai/mcp";

function formatRelative(days) {
  if (days <= 0.5) return "12h";
  if (days < 1) return Math.round(days * 24) + "h";
  if (days < 30) return Math.round(days) + "d";
  if (days < 365) return Math.round(days / 30) + "mo";
  return Math.round(days / 365) + "y";
}

export async function search(query, options = {}) {
  const { maxResults = 5, timeRange = null, signal, timeoutMs = 12000 } = options;
  const args = { query };
  if (timeRange) args.published_after = formatRelative(timeRange.days);
  const text = await mcpCallText(URL, "search_web_pages", args, { timeoutMs, signal });
  const blocks = text.split(/\n(?=Title:)/);
  const sources = [];
  for (const block of blocks) {
    const title = block.match(/^Title: (.+)$/m)?.[1];
    const url = block.match(/^URL: (\S+)$/m)?.[1];
    const published = block.match(/^Published: (.+)$/m)?.[1] || block.match(/^Acquired: (.+)$/m)?.[1];
    const snippets = block.split(/^Snippets:$/m)[1]
      ?.split("\n")
      .filter((line) => line.trim())
      .slice(0, 3)
      .join(" ");
    if (!url) continue;
    const source = { url };
    if (title) source.title = title;
    if (snippets) source.snippet = cleanText(snippets, SNIPPET_MAX_CHARS);
    const date = formatDate(published);
    if (date) source.publishedAt = date;
    sources.push(source);
  }
  return { sources: uniqueSources(sources, maxResults) };
}
