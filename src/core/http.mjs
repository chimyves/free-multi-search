import { Buffer } from "node:buffer";

export class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export async function fetchText(url, options = {}) {
  const {
    method = "GET",
    headers = {},
    body,
    timeoutMs = 12000,
    signal,
    maxBytes = 2 * 1024 * 1024
  } = options;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signals = [timeoutSignal];
  if (signal) signals.push(signal);
  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body,
      redirect: "follow",
      signal: AbortSignal.any(signals)
    });
  } catch (error) {
    if (signal && signal.aborted) throw new Error("aborted");
    if (timeoutSignal.aborted) throw new Error("timed out after " + timeoutMs + "ms");
    throw new Error("network error: " + (error && error.message ? error.message : String(error)));
  }
  let text;
  try {
    text = await response.text();
  } catch (error) {
    if (signal && signal.aborted) throw new Error("aborted");
    if (timeoutSignal.aborted) throw new Error("timed out after " + timeoutMs + "ms");
    throw new Error("network error: " + (error && error.message ? error.message : String(error)));
  }
  if (typeof text === "string" && Buffer.byteLength(text, "utf8") > maxBytes) throw new Error("response too large");
  if (!response.ok) {
    const detail = String(text || "").replace(/\s+/g, " ").trim().slice(0, 160);
    throw new HttpError("HTTP " + response.status + (detail ? " " + detail : ""), response.status);
  }
  return { text, status: response.status, headers: response.headers, url: response.url };
}

export async function fetchJson(url, options = {}) {
  const { text } = await fetchText(url, options);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("invalid JSON response");
  }
}

function tryParseJson(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function parseMcpEnvelope(rawText) {
  if (typeof rawText !== "string" || rawText.length === 0) return null;
  const direct = tryParseJson(rawText);
  if (direct) return direct;

  const events = rawText.split(/\r?\n\r?\n/);
  const payloads = [];
  for (const event of events) {
    const lines = [];
    for (const line of event.split(/\r?\n/)) {
      if (line.startsWith("data:")) lines.push(line.slice(5).replace(/^ /, ""));
    }
    if (lines.length > 0) payloads.push(lines.join("\n"));
  }
  if (payloads.length === 0) {
    for (const line of rawText.split(/\r?\n/)) {
      if (line.startsWith("data:")) payloads.push(line.slice(5).replace(/^ /, ""));
    }
  }
  let fallback = null;
  for (const payload of payloads) {
    const parsed = tryParseJson(payload);
    if (!parsed) continue;
    if (parsed.result !== undefined || parsed.error !== undefined) return parsed;
    fallback = fallback || parsed;
  }
  return fallback;
}

let nextRequestId = 1;

export async function mcpCallText(url, toolName, args, options = {}) {
  const { timeoutMs = 15000, signal, headers = {} } = options;
  const payload = {
    jsonrpc: "2.0",
    id: nextRequestId++,
    method: "tools/call",
    params: { name: toolName, arguments: args }
  };
  const { text } = await fetchText(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...headers
    },
    body: JSON.stringify(payload),
    timeoutMs,
    signal
  });
  const envelope = parseMcpEnvelope(text);
  if (!envelope) throw new Error("invalid MCP response");
  if (envelope.error) throw new Error("MCP error: " + (envelope.error.message || "unknown"));
  const result = envelope.result;
  const content = result && Array.isArray(result.content) ? result.content : null;
  if (!content) throw new Error("malformed MCP result");
  const blocks = content
    .filter((block) => block && block.type === "text" && typeof block.text === "string")
    .map((block) => block.text);
  if (result.isError) throw new Error("MCP tool error: " + (blocks.join(" ").slice(0, 200) || "tool call failed"));
  return blocks.join("\n");
}
