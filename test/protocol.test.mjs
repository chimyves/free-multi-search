import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(here, "..", "server.mjs");

function startServer() {
  const child = spawn(process.execPath, [serverPath], {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, SEARCH_LANG: "zh" }
  });
  child.stdout.setEncoding("utf8");
  let buffer = "";
  const waiters = [];
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    let index;
    while ((index = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      let message;
      try { message = JSON.parse(line); } catch { continue; }
      const waiter = waiters.shift();
      if (waiter) waiter(message);
    }
  });
  return {
    child,
    send(message) { child.stdin.write(JSON.stringify(message) + "\n"); },
    request(message) {
      return new Promise((resolve) => {
        waiters.push(resolve);
        child.stdin.write(JSON.stringify(message) + "\n");
      });
    }
  };
}

test("initialize, tools/list expose the three tools and schemas", async () => {
  const server = startServer();
  try {
    const init = await server.request({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1.0.0" } }
    });
    assert.equal(init.result.serverInfo.name, "free-search");
    assert.equal(init.result.protocolVersion, "2025-06-18");
    assert.ok(init.result.capabilities.tools);
    server.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    const list = await server.request({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    assert.deepEqual(list.result.tools.map((tool) => tool.name), ["search_web", "search_platform", "search_providers"]);
    const platformTool = list.result.tools.find((tool) => tool.name === "search_platform");
    assert.deepEqual(platformTool.inputSchema.properties.platform.enum, ["npm", "hn", "stackoverflow", "wikipedia", "juejin", "bilibili", "qiita"]);
    const webTool = list.result.tools.find((tool) => tool.name === "search_web");
    assert.deepEqual(webTool.inputSchema.properties.providers.items.enum, ["exa", "keenable", "anysearch", "tavily", "parallel"]);
    assert.match(webTool.inputSchema.properties.max_results.description, /Default 8/);
    assert.match(webTool.description, /defaults to exa, keenable, anysearch, parallel/);
    assert.ok(JSON.stringify(list.result.tools).length < 1600, "tool schema too large: " + JSON.stringify(list.result.tools).length);
  } finally {
    server.child.kill();
  }
});

test("tools/call returns search_providers text and isError for invalid input", async () => {
  const server = startServer();
  try {
    const providersResult = await server.request({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "search_providers", arguments: {} }
    });
    assert.equal(providersResult.result.isError, false);
    assert.ok(providersResult.result.content[0].text.includes("exa"));
    assert.ok(providersResult.result.content[0].text.includes("GitHub is intentionally not included"));

    const errorResult = await server.request({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "search_web", arguments: { query: "" } }
    });
    assert.equal(errorResult.result.isError, true);
    assert.ok(errorResult.result.content[0].text.includes("query is required"));

    const ping = await server.request({ jsonrpc: "2.0", id: 5, method: "ping" });
    assert.deepEqual(ping.result, {});
  } finally {
    server.child.kill();
  }
});
