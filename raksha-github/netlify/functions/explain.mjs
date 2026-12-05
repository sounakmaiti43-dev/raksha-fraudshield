/**
 * Optional Netlify function for a plain-language AI summary.
 *
 * Privacy boundary: the browser sends only a list of rule IDs, a score and a
 * band. It never sends the message text, a name, a phone number or a link.
 * If no API key is configured, the UI falls back to the on-device explanation.
 */

const ALLOWED_FLAGS = new Set([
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
  "prize",
  "refund-request",
  "family-emergency",
  "link",
  "suspicious-link",
  "click-here"
]);

const ALLOWED_BANDS = new Set(["high", "elevated", "caution", "low"]);

const SYSTEM_PROMPT = `You are a calm, plain-English scam-safety guide for people in India.
You receive ONLY labels of scam patterns found in a message, plus a signal score.
You never receive the message itself, so do not pretend to quote it.

Write 2 or 3 short sentences. Use simple words. No jargon.
Never say "100% scam", "definitely a scam", or promise safety.
Never ask the user to pay, install an app, share a code, or keep anything secret.
Give one concrete safe next step: stop replying, do not share OTP/PIN/password,
verify through an official app or a number already held, or call 1930 / the bank
if money or a code was already shared. Be warm and direct, never alarmist.`;

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    },
    body: JSON.stringify(body)
  };
}

function isSameOrigin(event) {
  const origin = event.headers?.origin || event.headers?.Origin;
  const host = event.headers?.host || event.headers?.Host;
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "method_not_allowed" });
  }

  if (!isSameOrigin(event)) {
    return json(403, { error: "origin_not_allowed" });
  }

  const rawBody = event.body || "";
  if (rawBody.length > 2000) {
    return json(413, { error: "payload_too_large" });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json(400, { error: "invalid_json" });
  }

  const rawFlags = Array.isArray(payload.flagIds) ? payload.flagIds : [];
  const flagIds = [...new Set(rawFlags)].filter(
    (id) => typeof id === "string" && ALLOWED_FLAGS.has(id)
  );
  if (flagIds.length > 12) {
    return json(400, { error: "too_many_flags" });
  }

  const score = Number.isFinite(Number(payload.score))
    ? Math.max(0, Math.min(100, Math.round(Number(payload.score))))
    : 0;
  const band = ALLOWED_BANDS.has(payload.band) ? payload.band : "caution";

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return json(503, { error: "ai_not_configured" });
  }

  const endpoint =
    process.env.AI_API_URL || "https://api.openai.com/v1/chat/completions";
  const model = process.env.AI_MODEL || "gpt-4o-mini";

  const userPayload = JSON.stringify({
    signalScore: score,
    band,
    warningTypes: flagIds
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 180,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPayload }
        ]
      })
    });

    if (!response.ok) {
      return json(502, { error: "ai_provider_error" });
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return json(502, { error: "empty_ai_response" });
    }

    return json(200, {
      explanation: text.trim().slice(0, 900)
    });
  } catch {
    return json(504, { error: "ai_timeout" });
  } finally {
    clearTimeout(timeout);
  }
}
