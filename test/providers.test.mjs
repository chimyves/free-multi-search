import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import * as exa from "../src/providers/web/exa.mjs";
import * as keenable from "../src/providers/web/keenable.mjs";
import * as anysearch from "../src/providers/web/anysearch.mjs";
import * as tavily from "../src/providers/web/tavily.mjs";
import * as parallel from "../src/providers/web/parallel.mjs";
import * as npmPlatform from "../src/providers/platform/npm.mjs";
import * as hn from "../src/providers/platform/hn.mjs";
import * as stackoverflow from "../src/providers/platform/stackoverflow.mjs";
import * as wikipedia from "../src/providers/platform/wikipedia.mjs";
import * as juejin from "../src/providers/platform/juejin.mjs";
import * as bilibili from "../src/providers/platform/bilibili.mjs";
import * as qiita from "../src/providers/platform/qiita.mjs";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { "content-type": "application/json" } });
}
function textResponse(text, status) {
  return new Response(text, { status: status || 200, headers: { "content-type": "text/plain" } });
}
function mock(handler) {
  globalThis.fetch = async (url, init) => handler(String(url), init || {});
}
function bodyOf(init) {
  return JSON.parse(init.body);
}
function mcpBody(text) {
  return { jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text }] } };
}

test("exa parses SSE MCP text blocks and filters by time window", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const freshText = ["Title: Fresh item", "URL: https://fresh.example/a", "Published: " + today, "Highlights:", "first highlight", "second line", ""].join("\n");
  const oldText = ["Title: Old item", "URL: https://old.example/b", "Published: 2020-01-01", "Highlights:", "old", ""].join("\n");
  const sse = "event: message\ndata: " + JSON.stringify({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: freshText + "\n" + oldText }] } }) + "\n\n";
  let seen = null;
  mock((url, init) => {
    seen = { url, body: bodyOf(init) };
    return textResponse(sse, 200);
  });
  const out = await exa.search("test query", { maxResults: 5, timeRange: { label: "week", days: 7 } });
  assert.equal(seen.url, "https://mcp.exa.ai/mcp");
  assert.equal(seen.body.method, "tools/call");
  assert.equal(seen.body.params.name, "web_search_exa");
  assert.equal(seen.body.params.arguments.numResults, 5);
  assert.equal(out.sources.length, 1);
  assert.equal(out.sources[0].title, "Fresh item");
  assert.equal(out.sources[0].publishedAt, today);
  assert.equal(out.sources[0].snippet, "first highlight second line");
});

test("keenable parses MCP text blocks and sends published_after", async () => {
  const text = ["Title: K1", "URL: https://k.example/1", "Published: 2026-12-15", "Snippets:", "line one", "line two", ""].join("\n");
  let seen = null;
  mock((url, init) => {
    seen = { url, body: bodyOf(init) };
    return jsonResponse(mcpBody(text));
  });
  const out = await keenable.search("query", { maxResults: 5, timeRange: { label: "week", days: 7 } });
  assert.equal(seen.url, "https://api.keenable.ai/mcp");
  assert.equal(seen.body.params.name, "search_web_pages");
  assert.equal(seen.body.params.arguments.published_after, "7d");
  assert.equal(out.sources.length, 1);
  assert.equal(out.sources[0].url, "https://k.example/1");
  assert.equal(out.sources[0].snippet, "line one line two");
  assert.equal(out.sources[0].publishedAt, "2026-12-15");
});

test("anysearch parses REST results", async () => {
  let seen = null;
  mock((url, init) => {
    seen = { url, body: bodyOf(init) };
    return jsonResponse({ code: 0, data: { results: [{ url: "https://a.example/1", title: "A1", snippet: "snip" }] } });
  });
  const out = await anysearch.search("query", { maxResults: 4 });
  assert.equal(seen.url, "https://api.anysearch.com/v1/search");
  assert.equal(seen.body.max_results, 4);
  assert.equal(out.sources[0].title, "A1");
  mock(() => jsonResponse({ code: 1, message: "bad" }));
  await assert.rejects(anysearch.search("query", {}), /API error: bad/);
});

test("tavily sends keyless header and time_range", async () => {
  let seen = null;
  mock((url, init) => {
    seen = { url, headers: init.headers, body: bodyOf(init) };
    return jsonResponse({ results: [{ url: "https://t.example/1", title: "T1", content: "content text" }] });
  });
  const out = await tavily.search("query", { maxResults: 6, timeRange: { label: "month", days: 30 } });
  assert.equal(seen.url, "https://api.tavily.com/search");
  assert.equal(seen.headers["x-tavily-access-mode"], "keyless");
  assert.equal(seen.body.time_range, "month");
  assert.equal(seen.body.max_results, 6);
  assert.equal(out.sources[0].snippet, "content text");
});

test("parallel parses MCP JSON payload and sends freshness hint", async () => {
  const text = JSON.stringify({ results: [{ url: "https://p.example/1", title: "P1", excerpts: ["excerpt text"], publish_date: "2026-12-12" }] });
  let seen = null;
  mock((url, init) => {
    seen = { url, body: bodyOf(init) };
    return jsonResponse(mcpBody(text));
  });
  const out = await parallel.search("quantum computing", { maxResults: 5, timeRange: { label: "week", days: 7 } });
  assert.equal(seen.url, "https://search.parallel.ai/mcp");
  assert.equal(seen.body.params.name, "web_search");
  assert.ok(seen.body.params.arguments.objective.includes("prefer results published after"));
  assert.equal(out.sources[0].snippet, "excerpt text");
  assert.equal(out.sources[0].publishedAt, "2026-12-12");
});

test("platform adapters parse their API shapes", async () => {
  mock((url) => jsonResponse({ objects: [{ package: { name: "mcp-server", version: "1.2.3", description: "A server", links: { npm: "https://www.npmjs.com/package/mcp-server" } } }] }));
  const npmOut = await npmPlatform.search("mcp", { maxResults: 3 });
  assert.equal(npmOut.sources[0].title, "mcp-server");
  assert.ok(npmOut.sources[0].snippet.includes("v1.2.3"));

  mock(() => jsonResponse({ hits: [{ title: "Story", url: "https://example.com/s", points: 10, num_comments: 2, objectID: "1" }, { story_title: "Ask HN", objectID: "2" }] }));
  const hnOut = await hn.search("story", { maxResults: 3 });
  assert.equal(hnOut.sources.length, 2);
  assert.equal(hnOut.sources[1].url, "https://news.ycombinator.com/item?id=2");
  assert.ok(hnOut.sources[0].snippet.includes("10 points"));

  mock(() => jsonResponse({ items: [{ link: "https://stackoverflow.com/q/1", title: "Q1", score: 5, answer_count: 2, is_answered: true }] }));
  const soOut = await stackoverflow.search("q", { maxResults: 3 });
  assert.equal(soOut.sources[0].url, "https://stackoverflow.com/q/1");
  assert.ok(soOut.sources[0].snippet.includes("answered"));

  let wikiUrl = "";
  mock((url) => {
    wikiUrl = url;
    return jsonResponse({ query: { search: [{ title: "Artificial intelligence", snippet: "<span class=\"searchmatch\">AI</span> overview" }] } });
  });
  const wikiOut = await wikipedia.search("AI", { maxResults: 3, lang: "en" });
  assert.ok(wikiUrl.includes("en.wikipedia.org"));
  assert.ok(wikiOut.sources[0].url.includes("en.wikipedia.org/wiki/"));
  assert.equal(wikiOut.sources[0].snippet, "AI overview");

  const many = [];
  for (let i = 1; i <= 10; i += 1) many.push({ result_model: { article_info: { article_id: "id" + i, title: "T" + i, brief_content: "b" + i } } });
  mock(() => jsonResponse({ err_no: 0, data: many }));
  const juejinOut = await juejin.search("AI", { maxResults: 3 });
  assert.equal(juejinOut.sources.length, 3);
  assert.equal(juejinOut.sources[0].url, "https://juejin.cn/post/id1");

  mock(() => jsonResponse({ code: 0, data: { result: [{ data: [{ arcurl: "https://www.bilibili.com/video/BV1", title: "<em class=\"keyword\">AI</em> 教程", desc: "描述" }] }] } }));
  const biliOut = await bilibili.search("AI", { maxResults: 3 });
  assert.equal(biliOut.sources[0].title, "AI 教程");
  assert.equal(biliOut.sources[0].snippet, "描述");

  mock(() => jsonResponse([{ url: "https://qiita.com/a/items/1", title: "Qiita 1", body: "<p>Hello</p>" }]));
  const qiitaOut = await qiita.search("Python", { maxResults: 3 });
  assert.equal(qiitaOut.sources[0].snippet, "Hello");
});
