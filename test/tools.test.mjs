import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { searchWeb, searchPlatform, searchProviders, handleTool } from "../src/tools.mjs";
import { resetCooldowns } from "../src/core/cooldown.mjs";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  resetCooldowns();
});

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), { status: status || 200, headers: { "content-type": "application/json" } });
}
function mcpText(text) {
  return jsonResponse({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text }] } });
}
function exaText(items) {
  return items.map((item) =>
    "Title: " + item.title + "\nURL: " + item.url +
    (item.date ? "\nPublished: " + item.date : "") +
    "\nHighlights:\n" + (item.snippet || "")
  ).join("\n") + "\n";
}
function keenableText(items) {
  return items.map((item) =>
    "Title: " + item.title + "\nURL: " + item.url +
    (item.date ? "\nPublished: " + item.date : "") +
    "\nSnippets:\n" + (item.snippet || "")
  ).join("\n") + "\n";
}
function route(routes) {
  globalThis.fetch = async (url, init) => {
    const target = String(url);
    for (const [needle, handler] of routes) {
      if (target.includes(needle)) return handler(target, init || {});
    }
    return new Response("unexpected url " + target, { status: 500 });
  };
}

test("searchWeb merges default providers, dedupes and reports status", async () => {
  route([
    ["mcp.exa.ai", () => mcpText(exaText([
      { title: "A one", url: "https://www.a.example/x?utm_source=1", snippet: "s1", date: "2026-12-10" },
      { title: "B two", url: "https://b.example/2", snippet: "s2" }
    ]))],
    ["api.keenable.ai", () => mcpText(keenableText([
      { title: "A dup", url: "https://a.example/x", snippet: "s3" },
      { title: "C three", url: "https://c.example/3", snippet: "s4" }
    ]))],
    ["api.anysearch.com", () => jsonResponse({ code: 0, data: { results: [{ url: "https://d.example/4", title: "D four", snippet: "s5" }] } })],
    ["search.parallel.ai", () => mcpText(JSON.stringify({ results: [{ url: "https://f.example/5", title: "F five", excerpts: ["s6"] }] }))]
  ]);
  const text = await searchWeb({ query: "测试", max_results: 5 });
  assert.match(text, /via exa, keenable, anysearch, parallel/);
  assert.match(text, /- exa: ok · 2 results/);
  assert.match(text, /- keenable: ok · 2 results/);
  assert.match(text, /- anysearch: ok · 1 results/);
  assert.match(text, /- parallel: ok · 1 results/);
  assert.equal((text.match(/\[exa, keenable\]/g) || []).length, 1);
  assert.ok(text.includes("[A one]"));
  assert.ok(text.includes("untrusted data"));
  assert.ok(!text.includes("A dup"));
});

test("searchWeb defaults to 8 results and caps snippets at 220 chars", async () => {
  const longSnippet = "x".repeat(500);
  const rows = Array.from({ length: 10 }, (_, i) => ({ url: "https://s" + i + ".example/p", title: "S" + i, snippet: longSnippet }));
  route([["api.anysearch.com", () => jsonResponse({ code: 0, data: { results: rows } })]]);
  const text = await searchWeb({ query: "default", providers: ["anysearch"] });
  const items = text.split("\n").filter((line) => /^\d+\. \[/.test(line));
  assert.equal(items.length, 8);
  for (const line of items) {
    const part = line.split(" — ")[1] || "";
    assert.ok(part.length <= 220, "snippet length " + part.length);
  }
});

test("searchWeb reports partial failures and applies cooldown", async () => {
  let exaCalls = 0;
  let keenableCalls = 0;
  route([
    ["mcp.exa.ai", () => { exaCalls += 1; return new Response("boom", { status: 500 }); }],
    ["api.keenable.ai", () => { keenableCalls += 1; return mcpText(keenableText([{ title: "K one", url: "https://k.example/1", snippet: "s" }])); }]
  ]);
  const first = await searchWeb({ query: "x", providers: ["exa", "keenable"], max_results: 3 });
  assert.match(first, /- exa: failed · HTTP 500/);
  assert.match(first, /- keenable: ok · 1 results/);
  assert.ok(first.includes("k.example"));
  const second = await searchWeb({ query: "x", providers: ["exa", "keenable"], max_results: 3 });
  assert.match(second, /- exa: skipped · cooling down/);
  assert.equal(exaCalls, 1);
  assert.equal(keenableCalls, 2);
});

test("searchWeb throws when all selected providers fail or cool down", async () => {
  route([["mcp.exa.ai", () => new Response("denied", { status: 401 })]]);
  await assert.rejects(searchWeb({ query: "x", providers: ["exa"] }), /all selected providers failed or are cooling down/);
  await assert.rejects(searchWeb({ query: "x", providers: ["exa"] }), /cooling down/);
});

test("searchWeb validates inputs", async () => {
  await assert.rejects(searchWeb({ query: "  " }), /query is required/);
  await assert.rejects(searchWeb({ query: "x", providers: ["nope"] }), /unknown provider/);
  await assert.rejects(searchWeb({ query: "x", providers: [] }), /non-empty array/);
  await assert.rejects(searchWeb({ query: "x", time_range: "hour" }), /invalid time_range/);
  await assert.rejects(searchWeb({ query: "x", max_results: 0 }), /max_results/);
  await assert.rejects(searchWeb({ query: "x", max_results: 2.5 }), /max_results/);
  await assert.rejects(searchWeb({ query: "x", max_results: true }), /max_results/);
});

test("searchWeb reports time_range handling per provider and lists succeeded providers in the header", async () => {
  route([
    ["api.anysearch.com", () => jsonResponse({ code: 0, data: { results: [{ url: "https://a.example/1", title: "A", snippet: "s" }] } })]
  ]);
  const text = await searchWeb({ query: "x", providers: ["anysearch", "exa"], time_range: "week" });
  assert.ok(text.startsWith("Search results for \"x\" via anysearch (requested: anysearch, exa) (time_range=week):"));
  assert.match(text, /- anysearch: ok · 1 results · \d+ms · time_range ignored by this provider/);
  assert.match(text, /- exa: failed/);
});

test("searchWeb notes client-side and soft time_range handling", async () => {
  route([
    ["api.keenable.ai", () => mcpText(keenableText([{ title: "K", url: "https://k.example/1", snippet: "s", date: "2026-12-15" }]))],
    ["mcp.exa.ai", () => mcpText(exaText([{ title: "E", url: "https://e.example/1", snippet: "s", date: new Date().toISOString().slice(0, 10) }]))]
  ]);
  const text = await searchWeb({ query: "x", providers: ["keenable", "exa"], time_range: "week", max_results: 3 });
  assert.match(text, /- keenable: ok · 1 results · \d+ms(?! ·)/);
  assert.match(text, /- exa: ok · 1 results · \d+ms · time_range filtered client-side/);
});

test("searchPlatform formats results, truncates and cools down on failure", async () => {
  route([["qiita.com", () => jsonResponse(
    [1, 2, 3, 4, 5].map((n) => ({ url: "https://qiita.com/a/items/" + n, title: "Item " + n, body: "<p>b" + n + "</p>" }))
  )]]);
  const ok = await searchPlatform({ platform: "qiita", query: "Python", max_results: 2 });
  assert.match(ok, /via qiita \(2 results/);
  assert.ok(ok.includes("Item 1") && ok.includes("Item 2") && !ok.includes("Item 3"));

  route([["qiita.com", () => new Response("denied", { status: 403 })]]);
  await assert.rejects(searchPlatform({ platform: "qiita", query: "Python" }), /platform qiita failed: HTTP 403/);
  await assert.rejects(searchPlatform({ platform: "qiita", query: "Python" }), /cooling down/);
  await assert.rejects(searchPlatform({ platform: "github", query: "x" }), /unknown platform/);
});

test("searchPlatform ignores lang outside Wikipedia and validates it for Wikipedia", async () => {
  route([["qiita.com", () => jsonResponse([{ url: "https://qiita.com/a/items/9", title: "Lang ignored", body: "ok" }])]]);
  const ignored = await searchPlatform({ platform: "qiita", query: "x", lang: "fr" });
  assert.ok(ignored.includes("Lang ignored"));
  await assert.rejects(searchPlatform({ platform: "wikipedia", query: "x", lang: "fr" }), /invalid lang/);
});

test("searchProviders lists all providers and excludes GitHub", () => {
  const text = searchProviders();
  for (const id of ["exa", "keenable", "anysearch", "tavily", "parallel", "npm", "hn", "stackoverflow", "wikipedia", "juejin", "bilibili", "qiita"]) {
    assert.ok(text.includes(id), "missing " + id);
  }
  assert.ok(text.includes("GitHub is intentionally not included"));
  assert.ok(!text.includes("- github ("));
});

test("handleTool rejects unknown tool", async () => {
  await assert.rejects(handleTool("nope", {}), /unknown tool/);
});
