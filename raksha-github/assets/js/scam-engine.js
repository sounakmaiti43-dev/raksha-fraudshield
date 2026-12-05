/**
 * Raksha scam-signal engine.
 *
 * Pure, dependency-free and deliberately explainable. It looks for known
 * patterns in a message and returns evidence, never a claim of certainty.
 * The same module runs in the browser and in Node for tests.
 */

const FLAGS = [
  {
    id: "digital-arrest",
    title: "Fake arrest or legal threat",
    weight: 28,
    tone: "critical",
    pattern:
      /digital arrest|under (?:digital )?arrest|arrest warrant|non-?bailable|money laundering|(?:case|fir) (?:has been|is) (?:registered|filed) against|you (?:will be|are) (?:arrested|detained)|(?:legal action|summons) (?:will|may|can) be (?:taken|issued)/giu,
    why: "Real police and courts do not run arrests over a phone or video call, and they do not demand money to close a case.",
    advice: "Hang up. Do not join a video call, pay, or share documents. Call 1930 and verify through an official number you already have."
  },
  {
    id: "authority-claim",
    title: "An official-authority claim",
    weight: 14,
    tone: "warning",
    skipIfProtective: true,
    pattern:
      /\b(?:CBI|ED|NIA|TRAI|RBI|SEBI|Income Tax Department|Enforcement Directorate|Cyber (?:Crime )?(?:Branch|Cell|Police)|Customs (?:Department|Officer)|Narcotics (?:Control|Officer))\b|\b(?:inspector|sub-?inspector|police officer|cbi officer|customs officer|from (?:the )?police)\b/giu,
    why: "Scammers borrow the names of real agencies. A name on a call or message is easy to fake and proves nothing.",
    advice: "Ask for the case number and the office. Then call the office on a number you find yourself. Do not use a number they gave you."
  },
  {
    id: "isolation",
    title: "Pressure to stay on the line",
    weight: 18,
    tone: "critical",
    pattern:
      /(?:do not|don['’]t|never) (?:disconnect|hang up|end (?:the|this) call)|stay on (?:the|this) (?:call|line)|keep (?:the|this) (?:call|line) (?:open|connected)|(?:join|stay on) (?:the|a) (?:video|whatsapp|skype) call/giu,
    why: "Staying on the line stops you from checking with someone you trust. That is the point of the tactic.",
    advice: "Hang up anyway. You are allowed to end any call, especially one that frightens you."
  },
  {
    id: "secrecy",
    title: "A request for secrecy",
    weight: 18,
    tone: "critical",
    pattern:
      /(?:do not|don['’]t) (?:tell|inform|discuss (?:this )?with) (?:anyone|anybody|your (?:family|wife|husband|mother|father|son|daughter|friends?)|mom|dad)|keep (?:this|it|our (?:call|conversation)) (?:a secret|secret|confidential|between us)|between (?:you and me|us)|this (?:call|conversation|matter|case) (?:must|should) (?:stay|remain) (?:secret|confidential)/giu,
    why: "Secrecy is a warning sign. Real officials and banks do not ask you to hide a conversation from your family.",
    advice: "Tell someone you trust before you do anything else. Scams work best when you are alone."
  },
  {
    id: "credentials",
    title: "A request for an OTP, PIN or password",
    weight: 26,
    tone: "critical",
    skipIfProtective: true,
    pattern:
      /(?:share|send|tell|read out|provide|enter|type|confirm)\b[^.\n]{0,48}\b(?:otp|pin|cvv|password|card number|net ?banking|aadhaar|upi pin)\b|\b(?:otp|pin|cvv)\b[^.\n]{0,24}\b(?:share|send|tell|provide|read out)\b/giu,
    why: "No real bank, police officer, company or delivery agent needs your OTP, PIN, password or CVV. Sharing one can empty an account.",
    advice: "Do not share or type any code. If you already did, call your bank and 1930 immediately."
  },
  {
    id: "payment",
    title: "A request to pay or transfer money",
    weight: 20,
    tone: "critical",
    pattern:
      /\b(?:send|transfer|pay|deposit|remit)\b[^.\n]{0,32}(?:₹|rs\.?|inr|\d[\d,]*|money|amount|fee|fine|tax|charge|deposit)\b|pay (?:a |the )?(?:fee|fine|tax|charge|deposit|clearance)|request for (?:₹|rs\.?|inr)\s?\d|scan (?:this|the|below)?\s*qr|\bupi\b[^.\n]{0,24}\b(?:pay|send|transfer|request)\b/giu,
    why: "A request to pay or transfer is the moment to stop. Real agencies use written notices and official payment routes, not a hurried personal transfer.",
    advice: "Do not pay, scan a QR code, or send money to prove anything. No genuine refund or verification needs a payment first."
  },
  {
    id: "remote-access",
    title: "A request for remote access",
    weight: 26,
    tone: "critical",
    pattern:
      /\b(?:anydesk|teamviewer|quick ?support|rustdesk|screen ?share|share (?:your )?screen|remote access|install (?:the )?(?:anydesk|teamviewer|quick ?support|rustdesk)|install (?:this|the|our) app|download (?:this|the|our) app)\b/giu,
    why: "Remote-access apps let a stranger see and control your phone. Real banks and officials do not need them.",
    advice: "Do not install anything or share your screen. If you already installed it, disconnect the internet, uninstall it, and call 1930."
  },
  {
    id: "urgency",
    title: "Urgency or a deadline",
    weight: 12,
    tone: "warning",
    pattern:
      /within (?:the next )?\d{1,2} ?(?:minutes?|hours?)|(?:immediately|urgently|right now|at once)|(?:last|final) (?:warning|notice|chance)|account (?:will be|has been) (?:blocked|suspended|frozen)|(?:electricity|power|water|gas|service|connection) (?:will be|is) (?:disconnected|cut)(?: tonight| today)?|service (?:will be )?disconnected|expires? today|before (?:midnight|today ends)|time is running out|act now|today itself/giu,
    why: "Rushing you is a tactic. Real problems can wait for you to verify them through an official route.",
    advice: "Take ten minutes. Pressure is not proof. Check the claim through an official app or a number you already have."
  },
  {
    id: "courier",
    title: "A parcel or customs story",
    weight: 14,
    tone: "warning",
    pattern:
      /(?:parcel|package|courier|shipment|consignment)[^.\n]{0,90}(?:held|seized|customs|illegal|drugs|contraband|clearance|detained|delivery failed|incomplete address|redelivery)|(?:customs|illegal (?:items?|goods?)|drugs|contraband)[^.\n]{0,90}(?:parcel|package|courier|shipment)/giu,
    why: "Courier scams invent a seized parcel or a small fee. Real couriers do not threaten arrest or ask for payment on a link.",
    advice: "Track the parcel only inside the official app or website. Do not pay a clearance fee or call a number in the message."
  },
  {
    id: "kyc",
    title: "A KYC or account-block story",
    weight: 14,
    tone: "warning",
    pattern:
      /(?:kyc|know your customer)[^.\n]{0,70}(?:expired|expiring|pending|update|complete|suspend|block|deactivated|re-?kyc)|(?:account|card|service)[^.\n]{0,45}(?:blocked|suspended|frozen)[^.\n]{0,70}(?:kyc|update|verify)/giu,
    why: "Banks do update KYC, but they do not threaten a 24-hour block by text or ask you to use a link.",
    advice: "Open your bank's official app or visit a branch. Never update KYC through a link in a message."
  },
  {
    id: "job-task",
    title: "An easy-work or paid-task offer",
    weight: 18,
    tone: "warning",
    pattern:
      /work from home|part[- ]time job|daily (?:payout|income|earning|profit)|earn (?:₹|rs\.?)?\s?\d[\d,]* (?:daily|per day)|like (?:videos|posts|reels)|complete (?:simple )?tasks|telegram (?:task|group|channel)|prepaid task|refundable deposit|joining fee|(?:like|review) (?:and|&) (?:earn|get paid)/giu,
    why: "Task scams pay a little at first, then ask for a deposit to unlock more work. The deposit is the scam.",
    advice: "Do not pay to get work. Leave the group, block the sender, and report the number on Chakshu."
  },
  {
    id: "investment",
    title: "A promise of guaranteed returns",
    weight: 18,
    tone: "warning",
    pattern:
      /guaranteed (?:returns?|profit|income)|double your money|(?:daily|monthly) (?:profit|returns?|income)|sure ?shot|risk[- ]free (?:investment|returns?)|investment plan|trading (?:tips|group)|ipo allotment/giu,
    why: "Guaranteed high returns are a classic investment scam. Real markets do not promise a fixed profit.",
    advice: "Do not invest through a group, app or link sent by a stranger. Check the entity with SEBI or your bank first."
  },
  {
    id: "prize",
    title: "A prize or lottery claim",
    weight: 14,
    tone: "warning",
    pattern:
      /lottery|lucky (?:winner|draw)|you (?:have )?won|prize money|gift card|claim your (?:prize|reward)|scratch card/giu,
    why: "A real prize never needs a fee, OTP or bank details before it is released.",
    advice: "Do not pay a processing fee or share account details. Delete the message."
  },
  {
    id: "refund-request",
    title: "A refund or collect-request trick",
    weight: 16,
    tone: "warning",
    pattern:
      /(?:approve|accept) (?:the |this )?(?:request|collect request)|enter (?:your )?(?:upi )?pin to (?:receive|accept|get)|refund[^.\n]{0,50}(?:approve|accept|scan|link|click|call)|cashback[^.\n]{0,50}(?:approve|accept|scan|link|click|call)/giu,
    why: "A refund never requires you to approve a collect request or enter your UPI PIN. Entering a PIN sends money, it does not receive it.",
    advice: "Reject the request. Never enter a UPI PIN to receive money. Contact the company through its official app."
  },
  {
    id: "family-emergency",
    title: "A family-emergency or new-number story",
    weight: 18,
    tone: "warning",
    pattern:
      /(?:this is|it['’]s) my new number|(?:mom|dad|mummy|papa|beta|son|daughter|uncle|aunty)[^.\n]{0,70}(?:accident|hospital|arrest|emergency|new number)|(?:accident|hospital|emergency)[^.\n]{0,70}(?:send|transfer|pay)[^.\n]{0,40}(?:money|₹|rs\.?)|(?:send|transfer|pay)[^.\n]{0,40}(?:money|₹|rs\.?)[^.\n]{0,70}(?:accident|hospital|emergency)/giu,
    why: "A cloned voice or a new number can make an emergency sound real. Scammers use love and fear to rush a transfer.",
    advice: "Hang up and call the person back on their saved number. Ask for your family code word. Call another family member to confirm."
  },
  {
    id: "link",
    title: "A link in the message",
    weight: 6,
    tone: "info",
    pattern: /https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/giu,
    why: "A link can be genuine or fake. The safe route is to open the official app or type the address yourself.",
    advice: "Do not tap the link. Open the official app or type the website address yourself."
  },
  {
    id: "suspicious-link",
    title: "A lookalike or high-risk link",
    weight: 16,
    tone: "critical",
    pattern:
      /https?:\/\/\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?|\b(?:[a-z0-9-]+\.)+(?:xyz|top|click|shop|site|online|live|info|buzz|icu|rest|fun|cfd|sbs|cc|tk|ml|ga|gq)\b|\b(?:sbi|hdfc|icici|axis|kotak|paytm|amazon|flipkart|indiapost|fedex|dhl|irctc|epfo|uidai|npci|google|phonepe)[a-z0-9-]*\.(?:com|in|co\.in|net|org)\.[a-z]{2,}/giu,
    why: "Scammers use addresses that look almost right. A small spelling change or an unusual ending is a warning sign.",
    advice: "Close the message. Open the official app or type the known address by hand."
  },
  {
    id: "click-here",
    title: "A push to click or call a number",
    weight: 8,
    tone: "warning",
    pattern:
      /click (?:here|this link|below link|the link)|tap (?:here|this link)|open (?:this|the) link|call (?:the )?(?:customer care|helpline) (?:number )?(?:given|shown|mentioned) (?:on|in) google|search (?:on )?google (?:for )?(?:the )?customer care/giu,
    why: "A link or a search result can lead to a fake page or a fake call centre. Search ads are bought by scammers.",
    advice: "Do not click or call the number shown. Use the number on the back of your card or the official app."
  }
];

const SAFE_SIGNALS = [
  {
    id: "safe-otp",
    pattern:
      /(?:never|do not|don['’]t) share (?:your |this |the )?(?:otp|pin|password|cvv)|(?:bank|we|company) (?:will )?never (?:ask|call|request)[^.\n]{0,45}(?:otp|pin|password)/giu,
    offset: 12,
    label: "A safety reminder about codes"
  },
  {
    id: "safe-payment",
    pattern: /no payment (?:is )?(?:needed|required)|nothing to pay|free of charge/giu,
    offset: 8,
    label: "Says no payment is needed"
  },
  {
    id: "safe-callback",
    pattern: /call (?:the )?(?:number|phone) (?:on|printed on) the back of your card|use (?:the )?official (?:app|website)/giu,
    offset: 8,
    label: "Points to an official route"
  }
];

const BANDS = [
  {
    id: "high",
    min: 70,
    label: "Strong scam signals",
    short: "High risk",
    tone: "critical"
  },
  {
    id: "elevated",
    min: 45,
    label: "Several scam signals",
    short: "High risk",
    tone: "critical"
  },
  {
    id: "caution",
    min: 20,
    label: "Some warning signs",
    short: "Be careful",
    tone: "warning"
  },
  {
    id: "low",
    min: 0,
    label: "No strong scam signals",
    short: "Low signal",
    tone: "calm"
  }
];

const PROTECTIVE_WORDS = /\b(?:never|not|don['’]t|do not|no one|nobody)\b/iu;

function resetLastIndex(regex) {
  regex.lastIndex = 0;
}

function isProtectedContext(text, index) {
  const start = Math.max(0, index - 48);
  return PROTECTIVE_WORDS.test(text.slice(start, index));
}

function collectRuleMatches(text) {
  const found = [];

  for (const flag of FLAGS) {
    const regex = new RegExp(flag.pattern.source, flag.pattern.flags);
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }

      if (flag.skipIfProtective && isProtectedContext(text, match.index)) {
        continue;
      }

      found.push({
        flag,
        start: match.index,
        end: match.index + match[0].length,
        phrase: match[0]
      });
    }
    resetLastIndex(regex);
  }

  return found;
}

function mergeHighlightRanges(text, matches) {
  if (!matches.length) return [];

  const labels = new Array(text.length).fill(null);

  for (const item of matches) {
    for (let index = item.start; index < item.end; index += 1) {
      const existing = labels[index];
      if (!existing || item.flag.weight > existing.weight) {
        labels[index] = item.flag;
      }
    }
  }

  const ranges = [];
  let start = 0;
  let current = labels[0];

  for (let index = 1; index <= text.length; index += 1) {
    const next = index < text.length ? labels[index] : null;
    if (next !== current) {
      if (current) {
        ranges.push({
          start,
          end: index,
          ruleId: current.id,
          title: current.title,
          tone: current.tone
        });
      }
      start = index;
      current = next;
    }
  }

  return ranges;
}

function getBand(score) {
  return BANDS.find((band) => score >= band.min) || BANDS[BANDS.length - 1];
}

function uniqueFlags(matches) {
  const seen = new Set();
  return matches
    .map((match) => match.flag)
    .filter((flag) => {
      if (seen.has(flag.id)) return false;
      seen.add(flag.id);
      return true;
    })
    .sort((a, b) => b.weight - a.weight);
}

/**
 * Analyse a message without sending or storing it.
 * @param {string} rawText
 * @returns {{
 *   text: string,
 *   score: number,
 *   band: {id: string, min: number, label: string, short: string, tone: string},
 *   flags: Array<{id: string, title: string, weight: number, tone: string, why: string, advice: string, phrases: string[]}>,
 *   highlights: Array<{start: number, end: number, ruleId: string, title: string, tone: string}>,
 *   safeSignals: string[],
 *   nextSteps: string[]
 * }}
 */
export function analyzeMessage(rawText) {
  const text = typeof rawText === "string" ? rawText.slice(0, 12000) : "";
  const trimmed = text.trim();

  if (!trimmed) {
    return {
      text,
      score: 0,
      band: BANDS[BANDS.length - 1],
      flags: [],
      highlights: [],
      safeSignals: [],
      nextSteps: [
        "Paste a message to check it. The text stays on this device."
      ]
    };
  }

  const matches = collectRuleMatches(text);
  const flags = uniqueFlags(matches);
  const flagIds = new Set(flags.map((flag) => flag.id));

  const safeSignals = SAFE_SIGNALS.filter((signal) => {
    const regex = new RegExp(signal.pattern.source, signal.pattern.flags);
    return regex.test(text);
  });

  let score = flags.reduce((total, flag) => total + flag.weight, 0);

  if (flagIds.has("digital-arrest") && flagIds.has("secrecy")) score += 10;
  if (
    flagIds.has("credentials") &&
    (flagIds.has("urgency") || flagIds.has("authority-claim"))
  ) {
    score += 12;
  }
  if (
    flagIds.has("remote-access") &&
    (flagIds.has("payment") || flagIds.has("authority-claim"))
  ) {
    score += 12;
  }
  if (flagIds.has("payment") && flagIds.has("secrecy")) score += 8;
  if (flagIds.has("courier") && flagIds.has("payment")) score += 12;
  if (flagIds.has("refund-request") && flagIds.has("credentials")) score += 8;
  if (flagIds.has("job-task") && flagIds.has("payment")) score += 10;

  const canUseSafeSignals = ![
    "digital-arrest",
    "credentials",
    "remote-access",
    "secrecy",
    "family-emergency"
  ].some((id) => flagIds.has(id));

  if (canUseSafeSignals) {
    const safeOffset = Math.min(
      12,
      safeSignals.reduce((total, signal) => total + signal.offset, 0)
    );
    score -= safeOffset;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const band = getBand(score);

  const flagsWithPhrases = flags.map((flag) => ({
    id: flag.id,
    title: flag.title,
    weight: flag.weight,
    tone: flag.tone,
    why: flag.why,
    advice: flag.advice,
    phrases: [
      ...new Set(
        matches
          .filter((match) => match.flag.id === flag.id)
          .map((match) => match.phrase.trim())
          .filter(Boolean)
      )
    ].slice(0, 4)
  }));

  const nextSteps = buildNextSteps(flagIds, score);

  return {
    text,
    score,
    band,
    flags: flagsWithPhrases,
    highlights: mergeHighlightRanges(text, matches),
    safeSignals: safeSignals.map((signal) => signal.label),
    nextSteps
  };
}

function buildNextSteps(flagIds, score) {
  const steps = [];

  if (flagIds.has("credentials")) {
    steps.push(
      "Do not reply, call the number, or share any OTP, PIN, password or card details."
    );
  } else {
    steps.push("Do not reply or send anything to the sender yet.");
  }

  if (flagIds.has("payment") || flagIds.has("refund-request")) {
    steps.push(
      "Do not pay, scan a QR code, approve a collect request, or enter a UPI PIN."
    );
  }

  if (flagIds.has("remote-access")) {
    steps.push(
      "Do not install a remote-access app or share your screen. If you already did, disconnect and uninstall it."
    );
  }

  if (flagIds.has("digital-arrest") || flagIds.has("authority-claim")) {
    steps.push(
      "Hang up. Verify by calling the bank or agency on a number you already have, or call 1930."
    );
  } else {
    steps.push(
      "Verify through the official app or a number you already have. Do not use the number or link in the message."
    );
  }

  if (score >= 45) {
    steps.push(
      "If money or a code was already shared, call 1930 and your bank immediately. Tell someone you trust."
    );
  } else {
    steps.push(
      "If anything changes and they ask for money, codes or secrecy, stop and call 1930."
    );
  }

  return steps;
}

/**
 * Plain-language fallback that does not use an API.
 * @param {{flags: Array<{title: string}>, band: {label: string}, score: number}} result
 */
export function buildSimpleExplanation(result) {
  if (!result || !result.flags || result.flags.length === 0) {
    return "We did not find the common scam phrases in this message. That is not a promise that it is safe. If it asks for money, a code, an app install or secrecy, treat it as risky and verify through an official route.";
  }

  const names = result.flags
    .slice(0, 3)
    .map((flag) => flag.title.charAt(0).toLowerCase() + flag.title.slice(1));
  const list =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

  const opener =
    result.score >= 70
      ? "This message has the shape of a known scam."
      : result.score >= 45
        ? "This message has several known scam patterns."
        : "This message has a few warning signs.";
  const lead =
    names.length === 1
      ? "The clearest sign is"
      : "The clearest signs are";

  return `${opener} ${lead} ${list}. Scammers mix pressure, authority and a request for money or a code so you act before you check. Stop replying. Use an official app or a number you already have, and call 1930 if money or a code has already been shared.`;
}

export const SCAM_QUESTIONS = [
  {
    id: "ask",
    weight: 3,
    text: "Did they ask for money, an OTP, a PIN, a password, or your card details?",
    hint: "Even a small “verification” payment or a refundable deposit counts."
  },
  {
    id: "threat",
    weight: 2,
    text: "Did they threaten arrest, a blocked account, legal action, or a lost parcel?",
    hint: "Fear is used to stop you from checking."
  },
  {
    id: "rush",
    weight: 2,
    text: "Did they rush you, or tell you to keep the call or message secret?",
    hint: "Deadlines and secrecy are common hooks."
  },
  {
    id: "unexpected",
    weight: 1,
    text: "Did they contact you out of the blue, from a new or unknown number?",
    hint: "A first contact from a stranger is not proof by itself, but it adds up."
  }
];

/**
 * Score the four-question check. Answers are an object of booleans.
 * @param {Record<string, boolean>} answers
 */
export function scoreScamCheck(answers = {}) {
  const yes = SCAM_QUESTIONS.filter((question) => answers[question.id] === true);
  const count = yes.length;
  const critical = answers.ask === true;

  let level = "none";
  if (critical || count >= 3) level = "strong";
  else if (count === 2) level = "caution";
  else if (count === 1) level = "low";

  const copy = {
    strong: {
      title: "Strong scam signals. Stop before you act.",
      body: "Your answers match the pattern used in most financial scams. It is safe to hang up or stop replying, even if the person sounded official or kind.",
      tone: "critical",
      call: true
    },
    caution: {
      title: "Several warning signs. Slow down.",
      body: "There is no need to decide right now. Verify the claim through an official app or a number you already have before you do anything.",
      tone: "warning",
      call: false
    },
    low: {
      title: "One warning sign. Check before you act.",
      body: "One sign is not proof, but it is enough reason to pause. Do not send money or a code while you check.",
      tone: "warning",
      call: false
    },
    none: {
      title: "No common warning signs — stay careful.",
      body: "We did not find the usual signs. That is not a guarantee. If they later ask for money, a code, an app install or secrecy, stop and verify.",
      tone: "calm",
      call: false
    }
  };

  const steps = [];

  if (answers.ask) {
    steps.push(
      "Do not share the OTP, PIN, password, card details or screen. No real bank, police officer or company needs them."
    );
  }
  if (answers.threat) {
    steps.push(
      "Hang up. Real police, courts and banks do not demand immediate payment or secrecy on a call."
    );
  }
  if (answers.rush) {
    steps.push(
      "Take ten minutes. Pressure is a tactic. Talk to someone you trust before you act."
    );
  }
  if (answers.unexpected) {
    steps.push(
      "Verify using a number you already have — the back of your card, the official app, or 1930. Do not use the number they gave you."
    );
  }

  if (count === 0) {
    steps.push(
      "Check again if anything changes — a request for money or a code, an app install, a deadline, or a request to keep it secret."
    );
    steps.push(
      "Verify any claim through an official app or a number you already have, never a number in the message."
    );
  }

  steps.push(
    "If money or a code was already shared, call 1930 and your bank now. Do not wait."
  );

  return {
    level,
    count,
    total: SCAM_QUESTIONS.length,
    yes: yes.map((question) => question.id),
    ...copy[level],
    steps
  };
}

export { BANDS, FLAGS, SAFE_SIGNALS };
