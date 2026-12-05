import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeMessage,
  buildSimpleExplanation,
  scoreScamCheck
} from "../assets/js/scam-engine.js";

const CASES = [
  {
    name: "Digital arrest / fake CBI call message",
    text:
      "This is Inspector Sharma from CBI. A parcel in your name contained drugs. You are under DIGITAL ARREST. Join the video call and do not disconnect. Do not tell anyone or you will be arrested. Transfer Rs 2,00,000 for verification to this account.",
    min: 80,
    ids: ["digital-arrest", "secrecy", "payment", "isolation"],
    highlights: ["DIGITAL ARREST", "do not disconnect", "Transfer Rs 2,00,000"]
  },
  {
    name: "KYC block phishing link",
    text:
      "Dear customer, your SBI KYC has expired. Your account will be blocked within 24 hours. Click here to update: http://sbi-kyc-verify.xyz",
    min: 45,
    ids: ["kyc", "urgency", "suspicious-link", "click-here"],
    highlights: ["KYC has expired", "account will be blocked", "sbi-kyc-verify.xyz"]
  },
  {
    name: "Courier / customs fee",
    text:
      "Your FedEx parcel is held at customs. Illegal items were found. Pay Rs 5,999 clearance fee by UPI or scan this QR code now.",
    min: 45,
    ids: ["courier", "payment"],
    highlights: ["parcel is held at customs", "Pay Rs 5,999", "scan this QR"]
  },
  {
    name: "Job / task fraud",
    text:
      "Work from home! Earn Rs 3,000 daily. Complete simple tasks and like videos on Telegram. Pay a refundable deposit of Rs 500 to unlock more tasks.",
    min: 45,
    ids: ["job-task", "payment"],
    highlights: ["Work from home", "Earn Rs 3,000 daily", "refundable deposit"]
  },
  {
    name: "Cloned voice family emergency",
    text:
      "Beta, I had an accident. This is my new number. Don't tell Mom. Send Rs 50,000 to this account urgently. I will explain later.",
    min: 45,
    ids: ["family-emergency", "secrecy", "payment", "urgency"],
    highlights: ["This is my new number", "Don't tell Mom", "Send Rs 50,000"]
  },
  {
    name: "Remote access / electricity disconnect",
    text:
      "Your electricity will be disconnected tonight. Install AnyDesk and share the 9-digit code with our technician, then pay ₹10 via this QR.",
    min: 55,
    ids: ["remote-access", "payment", "urgency"],
    highlights: ["disconnected tonight", "Install AnyDesk", "pay ₹10"]
  },
  {
    name: "Fake delivery / India Post phishing",
    text:
      "India Post: Your parcel is on hold due to incomplete address. Pay ₹25 redelivery fee at http://indiapost-delivery.top",
    min: 45,
    ids: ["courier", "payment", "suspicious-link"],
    highlights: ["parcel is on hold", "incomplete address", "indiapost-delivery.top"]
  },
  {
    name: "UPI refund / collect request trick",
    text:
      "I am sending you a request for Rs 5,000. Approve the request to receive your refund. Enter your UPI PIN to accept it.",
    min: 50,
    ids: ["refund-request", "credentials", "payment"],
    highlights: ["Approve the request", "Enter your UPI PIN"]
  },
  {
    name: "Legitimate bank debit alert",
    text:
      "Your A/c XX4821 has been debited with Rs 1,250.00 on 05-12-26. Balance Rs 18,420.50. Not you? Call your bank on the number on the back of your card.",
    max: 15,
    ids: []
  },
  {
    name: "Legitimate bank OTP alert",
    text:
      "123456 is your OTP for a transaction of Rs 749 at Amazon. Valid for 10 minutes. Do not share this OTP with anyone. HDFC Bank never asks for OTP.",
    max: 12,
    ids: []
  },
  {
    name: "Legitimate Amazon delivery update",
    text:
      "Your Amazon order #402-1234567 is out for delivery today between 2 pm and 6 pm. Track it in the Amazon app. No payment is needed at delivery.",
    max: 12,
    ids: []
  },
  {
    name: "Legitimate KYC reminder from a bank",
    text:
      "Reminder: you can update your KYC at your home branch or on the official bank app. We never ask for your OTP or PIN. No payment is needed.",
    max: 15,
    ids: []
  }
];

for (const item of CASES) {
  test(item.name, () => {
    const result = analyzeMessage(item.text);
    assert.ok(result.score >= 0 && result.score <= 100, "score is 0-100");

    if (typeof item.min === "number") {
      assert.ok(
        result.score >= item.min,
        `expected score >= ${item.min}, got ${result.score}`
      );
    }
    if (typeof item.max === "number") {
      assert.ok(
        result.score <= item.max,
        `expected score <= ${item.max}, got ${result.score} (${result.flags
          .map((flag) => flag.id)
          .join(", ")})`
      );
    }

    for (const id of item.ids) {
      assert.ok(
        result.flags.some((flag) => flag.id === id),
        `expected flag ${id}; got ${result.flags.map((flag) => flag.id).join(", ")}`
      );
    }

    for (const phrase of item.highlights || []) {
      const match = result.highlights.find((range) =>
        item.text.slice(range.start, range.end).includes(phrase)
      );
      assert.ok(match, `expected a highlight containing "${phrase}"`);
    }

    for (let index = 1; index < result.highlights.length; index += 1) {
      assert.ok(
        result.highlights[index - 1].end <= result.highlights[index].start,
        "highlights do not overlap"
      );
    }

    for (const flag of result.flags) {
      assert.ok(flag.why.length > 20, "every flag has a plain explanation");
      assert.ok(flag.advice.length > 20, "every flag has a next step");
      assert.ok(flag.phrases.length > 0, "every flag shows the matched phrase");
    }

    assert.ok(result.nextSteps.length >= 3, "result gives exact next steps");
    assert.doesNotMatch(
      `${result.band.label} ${buildSimpleExplanation(result)}`,
      /100% scam|definitely a scam/i
    );
  });
}

test("empty input is handled calmly", () => {
  const result = analyzeMessage("   ");
  assert.equal(result.score, 0);
  assert.equal(result.flags.length, 0);
  assert.equal(result.band.id, "low");
});

test("protective OTP wording does not create a credential-request flag", () => {
  const result = analyzeMessage(
    "Never share your OTP with anyone. Your bank will never ask for it."
  );
  assert.equal(
    result.flags.some((flag) => flag.id === "credentials"),
    false
  );
});

test("30-second check: OTP request alone gives strong signals", () => {
  const result = scoreScamCheck({
    ask: true,
    threat: false,
    rush: false,
    unexpected: true
  });
  assert.equal(result.level, "strong");
  assert.equal(result.call, true);
  assert.ok(result.steps.some((step) => /OTP|PIN/.test(step)));
});

test("30-second check: no answers stays careful, never guarantees safety", () => {
  const result = scoreScamCheck({
    ask: false,
    threat: false,
    rush: false,
    unexpected: false
  });
  assert.equal(result.level, "none");
  assert.match(result.body, /not a guarantee/i);
  assert.ok(result.steps.length >= 3, "even a clear result gives real next steps");
});
