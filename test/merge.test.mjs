import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl, domainOf, rankMerged, mergeResults } from "../src/core/merge.mjs";

test("normalizeUrl strips tracking params, hash, www and trailing slash", () => {
  assert.equal(normalizeUrl("https://www.Example.com/a/?utm_source=x&b=2&fbclid=1#frag"), "https://example.com/a?b=2");
  assert.equal(normalizeUrl("https://example.com/"), "https://example.com/");
  assert.equal(normalizeUrl("https://example.com/a?ref=docs&source=nav"), "https://example.com/a?ref=docs&source=nav");
  assert.equal(normalizeUrl("not a url"), "not a url");
});

test("domainOf groups subdomains and handles multi-part suffixes", () => {
  assert.equal(domainOf("https://blog.example.com/x"), "example.com");
  assert.equal(domainOf("https://download.example.com/y"), "example.com");
  assert.equal(domainOf("https://www.sina.com.cn/z"), "sina.com.cn");
  assert.equal(domainOf("https://localhost:3000/x"), "localhost");
});

test("mergeResults dedupes normalized URLs and records all providers", () => {
  const merged = mergeResults([
    { provider: "exa", sources: [{ url: "https://a.com/x?utm_source=1", title: "A", snippet: "s1", publishedAt: "2026-12-10" }] },
    { provider: "tavily", sources: [{ url: "https://www.a.com/x/", title: "A2", snippet: "s2" }] }
  ], { maxResults: 5 });
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].providers, ["exa", "tavily"]);
  assert.equal(merged[0].corroboration, 2);
  assert.equal(merged[0].publishedAt, "2026-12-10");
  assert.equal(merged[0].snippet, "s1");
});

test("rankMerged round-robins across domains and uses freshness when enabled", () => {
  const items = [
    { url: "u1", domain: "a.com", order: 0, corroboration: 1, publishedAt: "2026-12-01" },
    { url: "u2", domain: "a.com", order: 1, corroboration: 1, publishedAt: "2026-12-15" },
    { url: "u3", domain: "b.com", order: 0, corroboration: 1, publishedAt: "2026-12-14" }
  ];
  const fresh = rankMerged(items, { appliesFreshness: true }).map((item) => item.url);
  assert.deepEqual(fresh, ["u2", "u3", "u1"]);
  const plain = rankMerged(items, {}).map((item) => item.url);
  assert.deepEqual(plain, ["u1", "u3", "u2"]);
});

test("mergeResults respects maxResults and drops entries without url", () => {
  const sources = [];
  for (let i = 0; i < 10; i += 1) sources.push({ url: "https://d" + i + ".example/x", title: "T" + i });
  sources.push({ title: "no url" });
  const merged = mergeResults([{ provider: "exa", sources }], { maxResults: 3 });
  assert.equal(merged.length, 3);
  assert.ok(merged.every((item) => item.url));
});
