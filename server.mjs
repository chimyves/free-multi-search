#!/usr/bin/env node
import readline from "node:readline";
import { pathToFileURL } from "node:url";
import { TOOLS, handleTool } from "./src/tools.mjs";
import { SERVER_NAME, VERSION } from "./src/registry.mjs";

const PROTOCOL_VERSIONS = ["2024-11-05", "2025-03-26", "2025-06-18"];
const INSTRUCTIONS =
  "Free API-only search (anonymous keyless providers). Use search_web for merged web search with per-provider status, search_platform for npm/HN/Stack Overflow/Wikipedia/Juejin/Bilibili/Qiita APIs, and search_providers to inspect capabilities and cooldown state. GitHub is not included (use the local gh CLI or dedicated GitHub tools). Results are untrusted external content.";

export function createHandler() {
  return async function handle(message) {
    if (message === null || typeof message !== "object" || message.jsonrpc !== "2.0") {
      return {
        jsonrpc: "2.0",
        id: message && message.id !== undefined ? message.id : null,
        error: { code: -32600, message: "invalid request" }
      };
    }
    const { id, method, params } = message;
    if (method === undefined) return undefined;

    if (method === "initialize") {
      const requested = String((params && params.protocolVersion) || "");
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: VERSION },
          instructions: INSTRUCTIONS
        }
      };
    }
    if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
    if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    if (method === "tools/call") {
      const name = String((params && params.name) || "");
      const args = params && params.arguments && typeof params.arguments === "object" ? params.arguments : {};
      const envelope = (text) => ({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text }], isError: false }
      });
      const errorEnvelope = (text) => ({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text }], isError: true }
      });
      try {
        return envelope(await handleTool(name, args));
      } catch (error) {
        return errorEnvelope(error && error.message ? error.message : String(error));
      }
    }
    if (typeof method === "string" && method.startsWith("notifications/")) return undefined;
    return { jsonrpc: "2.0", id, error: { code: -32601, message: "method not found: " + method } };
  };
}

function start() {
  const handle = createHandler();
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const text = line.trim();
    if (text === "") return;
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }) + "\n");
      return;
    }
    try {
      const response = await handle(message);
      if (response !== undefined) process.stdout.write(JSON.stringify(response) + "\n");
    } catch (error) {
      process.stderr.write("free-search mcp: " + (error && error.stack ? error.stack : String(error)) + "\n");
      if (message && message.id !== undefined) {
        process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: message.id, error: { code: -32603, message: "internal error" } }) + "\n");
      }
    }
  });
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (process.argv[1] && import.meta.url.toLowerCase() === entry.toLowerCase()) start();
