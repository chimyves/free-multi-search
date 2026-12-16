// Live smoke test: real network calls; not part of the offline node --test suite.
import { handleTool } from "../src/tools.mjs";
import { resetCooldowns } from "../src/core/cooldown.mjs";
import { WEB_ADAPTERS, PLATFORM_ADAPTERS } from "../src/providers/index.mjs";

const OPTIONAL_WEB = new Set(["tavily"]);
const webTargets = [
  { label: "zh", query: "2026年 AI Agent 框架 对比" },
  { label: "en", query: "OpenAI latest news December 2026" }
];
const platformQueries = {
  npm: "mcp server",
  hn: "AI agent",
  stackoverflow: "python asyncio",
  wikipedia: "人工智能",
  juejin: "AI Agent",
  bilibili: "AI Agent 教程",
  qiita: "Python"
};

let failed = 0;
async function run(label, fn) {
  const started = Date.now();
  try {
    const out = await fn();
    console.log("OK   " + label + " " + (Date.now() - started) + "ms :: " + out);
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    const isOptional = label.startsWith("web/tavily/");
    if (isOptional) console.log("WARN " + label + " " + (Date.now() - started) + "ms (optional provider) :: " + message);
    else {
      failed += 1;
      console.log("FAIL " + label + " " + (Date.now() - started) + "ms :: " + message);
    }
  }
}

for (const target of webTargets) {
  for (const [id, adapter] of Object.entries(WEB_ADAPTERS)) {
    await run("web/" + id + "/" + target.label, async () => {
      const result = await adapter.search(target.query, { maxResults: 5, timeRange: null, lang: "zh", timeoutMs: 15000 });
      const sources = Array.isArray(result && result.sources) ? result.sources : [];
      if (sources.length === 0) throw new Error("0 results");
      return sources.length + " results · " + String(sources[0].title || sources[0].url).slice(0, 70);
    });
  }
}

for (const [id, adapter] of Object.entries(PLATFORM_ADAPTERS)) {
  await run("platform/" + id, async () => {
    const result = await adapter.search(platformQueries[id], { maxResults: 3, lang: "zh", timeoutMs: 15000 });
    const sources = Array.isArray(result && result.sources) ? result.sources : [];
    if (sources.length === 0) throw new Error("0 results");
    return sources.length + " results · " + String(sources[0].title || sources[0].url).slice(0, 70);
  });
}

resetCooldowns();
await run("tool/search_web/default", async () => {
  const text = await handleTool("search_web", { query: "2026年 AI Agent 框架 对比", max_results: 5 });
  return text.split("\n").slice(0, 9).join(" | ").replace(/\s+/g, " ").slice(0, 320);
});
await run("tool/search_platform/wikipedia", async () => {
  const text = await handleTool("search_platform", { platform: "wikipedia", query: "人工智能", max_results: 2 });
  return text.split("\n").slice(0, 6).join(" | ").replace(/\s+/g, " ").slice(0, 220);
});

console.log(failed === 0 ? "\nLIVE SMOKE PASSED" : "\nLIVE SMOKE FAILED: " + failed + " target(s)");
process.exitCode = failed === 0 ? 0 : 1;
