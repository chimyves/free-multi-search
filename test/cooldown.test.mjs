import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyFailure,
  markFailure,
  cooldownRemaining,
  clearCooldown,
  resetCooldowns,
  formatRemaining,
  COOLDOWN_MS
} from "../src/core/cooldown.mjs";

test("classifyFailure maps statuses and messages", () => {
  assert.equal(classifyFailure({ status: 429, message: "HTTP 429 too many" }), "rate");
  assert.equal(classifyFailure(new Error("HTTP 429 rate limit")), "rate");
  assert.equal(classifyFailure({ status: 403, message: "HTTP 403" }), "auth");
  assert.equal(classifyFailure({ status: 502, message: "HTTP 502" }), "server");
  assert.equal(classifyFailure(new Error("timed out after 100ms")), "transient");
  assert.equal(classifyFailure(new Error("network error: ECONNRESET")), "transient");
  assert.equal(classifyFailure(new Error("invalid JSON response")), "invalid");
  assert.equal(classifyFailure({ status: 404, message: "HTTP 404" }), "other");
});

test("markFailure sets and expires cooldowns", () => {
  resetCooldowns();
  const now = 1000000;
  assert.equal(markFailure("exa", "rate", now), COOLDOWN_MS.rate);
  assert.equal(cooldownRemaining("exa", now + 1000), COOLDOWN_MS.rate - 1000);
  assert.equal(cooldownRemaining("exa", now + COOLDOWN_MS.rate), 0);
  assert.equal(formatRemaining(65000), "1m 5s");
  assert.equal(formatRemaining(400), "1s");
  markFailure("exa", "auth", now);
  assert.equal(cooldownRemaining("exa", now + 100), COOLDOWN_MS.auth - 100);
  clearCooldown("exa");
  assert.equal(cooldownRemaining("exa", now), 0);
  assert.equal(markFailure("exa", "other", now), 0);
});
