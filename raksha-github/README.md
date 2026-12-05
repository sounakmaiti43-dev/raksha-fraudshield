# Raksha — a scam shield for India

> Spot it. Stop it. Before it costs anything.

A free, mobile-first website for people who are being rushed by a scam — and for the family member they call afterwards. Built solo for **PromptWars × Quad Bengaluru, Problem 2: fighting AI-powered scams in India.**

<img src="assets/img/screenshot-phone.png" alt="Raksha on a 390 pixel phone: red 1930 helpline bar, the headline 'One clear next step, before the scam costs you', and two large buttons" width="300" />

## The problem

AI has made scams cheaper and more convincing. A cloned voice can sound like a son in trouble. A fake CBI officer can appear on a video call. A lookalike bank page can arrive in the same SMS thread as a real one.

The people most often hit are not looking for a cybersecurity lecture. They are on the phone, frightened, being told not to hang up. They need one clear next step — not ten tabs of advice.

## The solution

Raksha is a single, calm page with four tools, ordered by urgency:

1. **A sticky red SOS bar** with tap-to-call **1930**, India's national cyber-fraud helpline.
2. **A 30-second check** — four yes/no questions that produce a plain verdict and exact next steps, including when to call 1930.
3. **A private message checker** — paste an SMS, WhatsApp or email message; see the exact phrases that matched, a 0–100 signal score, and a plain-English explanation of every warning sign.
4. **“I'm on the call right now”** — four do/don't cards and a one-line script for ending the call safely.

Below that: a deepfake voice/video section with a family code word and call-back rule, seven scam-type cards (digital arrest, KYC, courier, job/task, cloned voice, fake websites, QR/remote access), and a report-and-recover section with official routes only.

### Design rules

- **Calm, not alarmist.** It never says “100% scam”, “definitely”, or “you are safe”. Scores describe the strength of known scam signals, not certainty.
- **Plain English.** Every flag explains *why* it matters and *what to do*, in short sentences.
- **No dead ends.** Every result ends with a concrete action: stop replying, verify through a number you already have, call your bank, call 1930.
- **Never asks you to pay, install, or share a code.** The only “install” and “share” mentions describe what scammers ask for, inside red-flag lists.
- **Private by default.** Message checking runs in the browser. Nothing is stored, and no message text is sent anywhere.

## How the message checker works

`assets/js/scam-engine.js` is a dependency-free ES module. It uses weighted rules, not a black box:

- **18 warning-sign detectors** — digital arrest, fake authority, isolation, secrecy, credential requests, payment requests, remote access, urgency, courier stories, KYC stories, job/task offers, investment returns, prizes, refund/collect tricks, family emergencies, plain links, lookalike links, and click/call pressure.
- **Weighted scoring (0–100)** with combinations. A payment request plus secrecy plus a fake authority outranks one weak phrase.
- **Safe-signal reductions** for protective wording such as “never share your OTP”, “no payment is needed”, and “call the number on your card”. A safe signal can lower the score, but never cancels a direct request for money or a code.
- **Exact highlights** with non-overlapping ranges, rendered as `<mark>` elements around the matched phrases.
- **Plain explanations and next steps** generated from the rules, with no network call.

The 30-second check is a separate scorer: it weighs the four answers, then returns a tone, a verdict, and a numbered action list.

### The optional AI summary

The “Get an AI version” button is an enhancement, not a dependency. On Netlify it can call `netlify/functions/explain.mjs`; without an API key it returns `503` and the page keeps the on-device explanation.

**Privacy boundary:** the browser sends only `{ flagIds, score, band }` — the *names* of the warning types, never the message, name, phone number, link, or any identifier. The function allow-lists the flag IDs, caps the payload at 2 KB, checks same-origin, and never logs the request body. No user data is stored.

## Testing

The checker is tested against 12 messages, including four legitimate ones, so it is judged on false positives as well as detections.

| Sample | Score | Band | Flags |
| --- | ---: | --- | ---: |
| Digital arrest / fake CBI call | 100 | Strong scam signals | 6 |
| KYC block + lookalike link | 56 | Several scam signals | 5 |
| Courier / customs fee | 46 | Several scam signals | 2 |
| Job / task fraud | 48 | Several scam signals | 2 |
| Cloned voice family emergency | 76 | Strong scam signals | 4 |
| Remote access / electricity cut | 70 | Strong scam signals | 3 |
| Fake India Post delivery | 68 | Several scam signals | 4 |
| UPI refund / collect request | 70 | Strong scam signals | 3 |
| **Legitimate bank debit alert** | 0 | No strong scam signals | 0 |
| **Legitimate bank OTP alert** | 0 | No strong scam signals | 0 |
| **Legitimate Amazon delivery** | 0 | No strong scam signals | 0 |
| **Legitimate KYC reminder** | 0 | No strong scam signals | 0 |

```bash
npm test        # node --test tests/
```

The suite also checks that every flag has a plain explanation and a next step, that highlights never overlap, that protective OTP wording does not trigger a credential flag, and that no explanation claims certainty. A separate function test covers method, origin, payload-size and flag-count limits, plus the safe `503` fallback when no API key is set.

## Run locally

No build step, no dependencies.

```bash
# any static server works
python3 -m http.server 4173
# open http://localhost:4173
```

Or:

```bash
npm start
```

To try the optional AI summary locally you need the Netlify CLI and an API key:

```bash
npm install -g netlify-cli
AI_API_KEY=sk-... netlify dev
```

`AI_API_URL` and `AI_MODEL` are optional; the defaults are an OpenAI-compatible chat-completions endpoint and `gpt-4o-mini`.

## Deploy

### GitHub Pages

1. Create a public repository and push this folder.
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch.**
3. Choose `main` and `/ (root)`, then save.
4. The site appears at `https://<user>.github.io/<repo>/`.

The `.nojekyll` file is included so folders beginning with `_` are served. All asset paths are relative, so project sites work without configuration. The AI button degrades gracefully to the on-device explanation because GitHub Pages does not run Netlify Functions.

### Netlify

1. **Add new site → Import an existing project**, or drag the folder into the Netlify dashboard.
2. Build command: leave empty. Publish directory: `.`.
3. Optional: set `AI_API_KEY` (and `AI_MODEL` / `AI_API_URL`) under **Site configuration → Environment variables**.
4. Deploy.

`netlify.toml` sets the publish root, the functions directory, and basic security headers.

Official links used on the page:

- Helpline **1930** — India's national cyber-fraud helpline
- **https://cybercrime.gov.in** — National Cyber Crime Reporting Portal
- **https://sancharsaathi.gov.in/sfc/** — Chakshu, to report suspected fraud calls and messages

## Limitations

- Guidance, not legal or financial advice. It cannot prove a message is safe or fraudulent.
- The checker is English-only, as required by the brief. Real scams also arrive in Hindi, Kannada, and other languages.
- Rules are vocabulary- and pattern-based. A scam written to avoid every known phrase can score low; a legitimate message with unusual wording can score high. That is why every low score carries an explicit “not a guarantee” note.
- Scam tactics change. The rules need periodic review against current advisories.
- The optional AI summary depends on a configured provider and is intentionally limited to warning-type labels, so it cannot quote or reason about the user's actual message.
- The prototype has no backend database, no accounts, and no analytics by design.

## Project structure

```
index.html                     the whole page
assets/css/styles.css          design system, responsive layout
assets/js/scam-engine.js       detection, scoring, highlights, explanations
assets/js/app.js               check flow, checker UI, optional AI fetch
assets/fonts/                  self-hosted Instrument Serif + Manrope
assets/img/                    favicon, social image, screenshot
netlify/functions/explain.mjs  optional label-only AI summary
tests/engine.test.mjs          16 tests, 12 message samples
tests/function.test.mjs        6 tests for the optional AI boundary
netlify.toml                   publish root, headers, functions
```

No frameworks, no build step, no third-party requests at runtime.

## Credits

Typefaces: Instrument Serif and Manrope, self-hosted under the SIL Open Font License. Licence texts are in `assets/fonts/`. Built in Bengaluru, 2026.
