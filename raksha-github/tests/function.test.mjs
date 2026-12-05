import test from "node:test";
import assert from "node:assert/strict";
import { handler } from "../netlify/functions/explain.mjs";

delete process.env.AI_API_KEY;

const post = (body, headers = {}) =>
  handler({
    httpMethod: "POST",
    headers: { "content-type": "application/json", ...headers },
    body
  });

test("AI endpoint refuses non-POST requests", async () => {
  const response = await handler({ httpMethod: "GET", headers: {}, body: "" });
  assert.equal(response.statusCode, 405);
});

test("AI endpoint rejects malformed JSON", async () => {
  const response = await post("this is not json");
  assert.equal(response.statusCode, 400);
  assert.equal(JSON.parse(response.body).error, "invalid_json");
});

test("AI endpoint rejects oversized payloads before parsing", async () => {
  const response = await post("x".repeat(3000));
  assert.equal(response.statusCode, 413);
});

test("AI endpoint rejects cross-origin callers", async () => {
  const response = await post(JSON.stringify({ flagIds: ["payment"] }), {
    origin: "https://evil.example",
    host: "raksha.example"
  });
  assert.equal(response.statusCode, 403);
});

test("AI endpoint degrades safely when no key is configured", async () => {
  const response = await post(
    JSON.stringify({ flagIds: ["payment", "not-a-real-flag"], score: 88, band: "high" })
  );
  assert.equal(response.statusCode, 503);
  assert.equal(JSON.parse(response.body).error, "ai_not_configured");
  assert.doesNotMatch(response.body, /not-a-real-flag/);
});

test("AI endpoint caps an oversized flag list", async () => {
  const flagIds = [
    "digital-arrest",
    "authority-claim",
    "isolation",
    "secrecy",
    "credentials",
    "payment",
    "remote-access",
    "urgency",
    "courier",
    "kyc",
    "job-task",
    "investment",
    "prize"
  ];
  const response = await post(JSON.stringify({ flagIds, score: 50, band: "caution" }));
  assert.equal(response.statusCode, 400);
  assert.equal(JSON.parse(response.body).error, "too_many_flags");
});
