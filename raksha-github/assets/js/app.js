import {
  SCAM_QUESTIONS,
  analyzeMessage,
  buildSimpleExplanation,
  scoreScamCheck
} from "./scam-engine.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function createElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createIcon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#icon-${name}`);
  svg.append(use);
  return svg;
}

/* =========================================================
   30-second check
   ========================================================= */

function initScamCheck() {
  const card = $("[data-check]");
  if (!card) return;

  const count = $("[data-check-count]", card);
  const progress = $("[data-check-progress]", card);
  const bar = $("[data-check-bar]", card);
  const questionWrap = $("[data-check-question]", card);
  const questionText = $("[data-check-question-text]", card);
  const hint = $("[data-check-hint]", card);
  const backButton = $("[data-check-back]", card);
  const resultEl = $("[data-check-result]", card);

  const state = {
    step: 0,
    answers: {}
  };

  function renderQuestion() {
    const question = SCAM_QUESTIONS[state.step];
    if (!question) return;

    questionWrap.hidden = false;
    resultEl.hidden = true;
    resultEl.replaceChildren();
    count.textContent = `Question ${state.step + 1} of ${SCAM_QUESTIONS.length}`;
    progress.setAttribute("aria-valuenow", String(state.step + 1));
    bar.style.width = `${((state.step + 1) / SCAM_QUESTIONS.length) * 100}%`;
    questionText.textContent = question.text;
    hint.textContent = question.hint;
    backButton.hidden = state.step === 0;
  }

  function renderResult() {
    const result = scoreScamCheck(state.answers);
    const iconName = result.level === "none" ? "check" : "alert";

    count.textContent = "Check complete";
    progress.setAttribute("aria-valuenow", "4");
    bar.style.width = "100%";
    questionWrap.hidden = true;
    resultEl.hidden = false;
    resultEl.replaceChildren();

    const verdict = createElement(
      "div",
      `check-verdict check-verdict--${result.tone}`
    );
    const top = createElement("div", "check-verdict__top");
    const iconWrap = createElement("span", "check-verdict__icon");
    iconWrap.append(createIcon(iconName));
    const kicker = createElement(
      "span",
      "check-verdict__kicker",
      `${result.count} of ${result.total} warning signs`
    );
    top.append(iconWrap, kicker);
    verdict.append(top);
    verdict.append(createElement("h3", "", result.title));
    verdict.append(createElement("p", "", result.body));

    const steps = createElement("ol", "check-steps");
    result.steps.forEach((step) => {
      const item = createElement("li", "", step);
      steps.append(item);
    });

    const actions = createElement("div", "check-result__actions");
    if (result.call) {
      const call = createElement("a", "button button--red");
      call.href = "tel:1930";
      call.append(createIcon("phone"), document.createTextNode("Call 1930 now"));
      actions.append(call);
    } else {
      const messageLink = createElement("a", "button button--outline");
      messageLink.href = "#message-checker";
      messageLink.append(
        document.createTextNode("Check the message too"),
        createIcon("arrow")
      );
      actions.append(messageLink);
    }

    const restart = createElement("button", "button button--outline");
    restart.type = "button";
    restart.dataset.checkReset = "";
    restart.append(createIcon("refresh"), document.createTextNode("Start over"));
    actions.append(restart);

    const note = createElement(
      "p",
      "check-result__note",
      "This is guidance, not proof. Your answers were used only on this screen and were not saved."
    );

    resultEl.append(verdict, steps, actions, note);
    restart.addEventListener("click", reset);

    resultEl.focus({ preventScroll: true });
    if (window.matchMedia("(max-width: 960px)").matches) {
      resultEl.scrollIntoView({
        block: "nearest",
        behavior: reduceMotion ? "auto" : "smooth"
      });
    }
  }

  function reset() {
    state.step = 0;
    state.answers = {};
    renderQuestion();
  }

  function answer(value) {
    const question = SCAM_QUESTIONS[state.step];
    if (!question) return;
    state.answers[question.id] = value;
    state.step += 1;
    if (state.step >= SCAM_QUESTIONS.length) {
      renderResult();
    } else {
      renderQuestion();
    }
  }

  $$("[data-answer]", card).forEach((button) => {
    button.addEventListener("click", () => {
      answer(button.dataset.answer === "yes");
    });
  });

  backButton.addEventListener("click", () => {
    state.step = Math.max(0, state.step - 1);
    const question = SCAM_QUESTIONS[state.step];
    if (question) delete state.answers[question.id];
    renderQuestion();
  });

  renderQuestion();
}

/* =========================================================
   Message checker
   ========================================================= */

const SAMPLE_MESSAGES = {
  "digital-arrest":
    "This is Inspector Sharma from CBI. A parcel in your name contained drugs. You are under digital arrest. Join the video call and do not disconnect. Do not tell anyone or you will be arrested. Transfer Rs 2,00,000 for verification to this account.",
  kyc:
    "Dear customer, your SBI KYC has expired. Your account will be blocked within 24 hours. Click here to update: http://sbi-kyc-verify.xyz",
  courier:
    "Your FedEx parcel is held at customs. Illegal items were found. Pay Rs 5,999 clearance fee by UPI or scan this QR code now.",
  job:
    "Work from home! Earn Rs 3,000 daily. Complete simple tasks and like videos on Telegram. Pay a refundable deposit of Rs 500 to unlock more tasks.",
  "legit-bank":
    "Your A/c XX4821 has been debited with Rs 1,250.00 on 05-12-26. Balance Rs 18,420.50. Not you? Call your bank on the number on the back of your card.",
  "legit-delivery":
    "Your Amazon order #402-1234567 is out for delivery today between 2 pm and 6 pm. Track it in the Amazon app. No payment is needed at delivery."
};

function initMessageChecker() {
  const form = $("[data-message-form]");
  const input = $("[data-message-input]");
  const resultEl = $("[data-message-result]");
  if (!form || !input || !resultEl) return;

  const count = $("[data-char-count]");
  const clearButton = $("[data-clear]");
  const fieldMeta = $(".field-meta", form);
  const placeholder = $("[data-result-placeholder]", resultEl);
  const content = $("[data-result-content]", resultEl);
  const scoreDial = $("[data-score-dial]", resultEl);
  const scoreNumber = $("[data-score]", resultEl);
  const bandEl = $("[data-band]", resultEl);
  const verdict = $("[data-verdict]", resultEl);
  const verdictBody = $("[data-verdict-body]", resultEl);
  const safeSignals = $("[data-safe-signals]", resultEl);
  const highlighted = $("[data-highlighted]", resultEl);
  const flagsList = $("[data-flags]", resultEl);
  const flagsSection = $(".flags-section", resultEl);
  const nextSteps = $("[data-next-steps]", resultEl);
  const explanation = $("[data-explanation]", resultEl);
  const aiButton = $("[data-ai-button]", resultEl);
  const aiNote = $("[data-ai-note]", resultEl);

  let currentToken = 0;
  let currentResult = null;
  let aiAbort = null;

  function setCount() {
    if (count) count.textContent = `${input.value.length} / 5000`;
  }

  function clearFieldError() {
    input.removeAttribute("aria-invalid");
    if (fieldMeta) {
      fieldMeta.classList.remove("field-meta--error");
      fieldMeta.firstElementChild.textContent =
        "Names, numbers and links stay in this browser. Never uploaded.";
    }
  }

  function showFieldError() {
    input.setAttribute("aria-invalid", "true");
    if (fieldMeta) {
      fieldMeta.classList.add("field-meta--error");
      fieldMeta.firstElementChild.textContent =
        "Paste a message first. Nothing was sent.";
    }
    input.focus();
  }

  function resetResult() {
    currentToken += 1;
    currentResult = null;
    if (aiAbort) {
      aiAbort.abort();
      aiAbort = null;
    }
    content.hidden = true;
    placeholder.hidden = false;
    resultEl.setAttribute("aria-busy", "false");
  }

  function buildHighlightedText(result) {
    highlighted.replaceChildren();
    if (!result.highlights.length) {
      highlighted.append(document.createTextNode(result.text));
      return;
    }

    let cursor = 0;
    const fragment = document.createDocumentFragment();
    for (const range of result.highlights) {
      if (range.start > cursor) {
        fragment.append(
          document.createTextNode(result.text.slice(cursor, range.start))
        );
      }
      const mark = createElement(
        "mark",
        `hl hl--${range.tone}`,
        result.text.slice(range.start, range.end)
      );
      mark.title = range.title;
      fragment.append(mark);
      cursor = range.end;
    }
    if (cursor < result.text.length) {
      fragment.append(document.createTextNode(result.text.slice(cursor)));
    }
    highlighted.append(fragment);
  }

  function renderResult(result) {
    const token = ++currentToken;
    currentResult = result;
    if (aiAbort) {
      aiAbort.abort();
      aiAbort = null;
    }

    placeholder.hidden = true;
    content.hidden = false;
    resultEl.setAttribute("aria-busy", "false");

    const tone = result.band.tone;
    scoreDial.style.setProperty("--score-pct", `${result.score}%`);
    scoreDial.className = `score-dial score-dial--${tone}`;
    scoreDial.setAttribute(
      "aria-label",
      `Risk score ${result.score} out of 100. ${result.band.label}.`
    );
    scoreNumber.textContent = String(result.score);

    bandEl.textContent = result.band.label;
    bandEl.className = `risk-pill risk-pill--${tone}`;

    if (result.score >= 70) {
      verdict.textContent = "Stop. Do not reply or pay.";
    } else if (result.score >= 45) {
      verdict.textContent = "Pause. Verify before you act.";
    } else if (result.score >= 20) {
      verdict.textContent = "Slow down. Check it out.";
    } else {
      verdict.textContent = "No strong scam signals found.";
    }

    verdictBody.replaceChildren();
    if (result.flags.length === 0) {
      verdictBody.append(
        document.createTextNode(
          "No known scam pattern matched. That is not a guarantee. If the sender asks for money, a code, an app install or secrecy, stop and verify."
        )
      );
    } else {
      verdictBody.append(
        document.createTextNode("We matched "),
        createElement("strong", "", `${result.flags.length} warning pattern${result.flags.length === 1 ? "" : "s"}`),
        document.createTextNode(
          ". A score shows evidence strength, not certainty."
        )
      );
    }

    if (result.safeSignals.length) {
      safeSignals.hidden = false;
      safeSignals.textContent = `Also found: ${result.safeSignals.join(" · ")}. These lowered the score, but they never cancel a direct request for money or a code.`;
    } else {
      safeSignals.hidden = true;
      safeSignals.textContent = "";
    }

    buildHighlightedText(result);

    flagsList.replaceChildren();
    if (result.flags.length === 0) {
      flagsSection.hidden = true;
    } else {
      flagsSection.hidden = false;
      result.flags.forEach((flag, index) => {
        const item = createElement("li", "flag-item");
        const number = createElement(
          "span",
          "flag-item__num",
          String(index + 1)
        );
        const body = createElement("div");
        body.append(createElement("span", "flag-item__title", flag.title));
        body.append(createElement("p", "flag-item__why", flag.why));
        body.append(createElement("p", "flag-item__advice", flag.advice));

        if (flag.phrases.length) {
          const phrases = createElement("div", "flag-phrases");
          flag.phrases.forEach((phrase) => {
            phrases.append(createElement("span", "", `“${phrase}”`));
          });
          body.append(phrases);
        }

        item.append(number, body);
        flagsList.append(item);
      });
    }

    nextSteps.replaceChildren();
    result.nextSteps.forEach((step) => {
      nextSteps.append(createElement("li", "", step));
    });

    explanation.textContent = buildSimpleExplanation(result);
    aiNote.textContent =
      "AI is optional. It receives only the names of the warning types found above — never your message, name, number or link.";
    aiButton.disabled = false;
    aiButton.textContent = "Get an AI version";
    aiButton.dataset.token = String(token);

    if (window.matchMedia("(max-width: 960px)").matches) {
      resultEl.scrollIntoView({
        block: "start",
        behavior: reduceMotion ? "auto" : "smooth"
      });
    }
    resultEl.focus({ preventScroll: true });
  }

  function runCheck() {
    const text = input.value.trim();
    if (!text) {
      resetResult();
      showFieldError();
      return;
    }
    clearFieldError();
    const result = analyzeMessage(text);
    renderResult(result);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    runCheck();
  });

  input.addEventListener("input", () => {
    setCount();
    clearFieldError();
  });

  if (clearButton) {
    clearButton.addEventListener("click", () => {
      input.value = "";
      setCount();
      clearFieldError();
      resetResult();
      input.focus();
    });
  }

  $$("[data-example]", form).forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.example;
      const message = SAMPLE_MESSAGES[key];
      if (!message) return;
      input.value = message;
      setCount();
      clearFieldError();
      runCheck();
    });
  });

  aiButton.addEventListener("click", async () => {
    if (!currentResult) return;

    const token = currentToken;
    const fallback = buildSimpleExplanation(currentResult);
    aiButton.disabled = true;
    aiButton.textContent = "Asking…";
    aiNote.textContent = "Sending only the warning-type labels. Your message stays here.";

    if (aiAbort) aiAbort.abort();
    aiAbort = new AbortController();
    const abort = aiAbort;

    try {
      const response = await fetch("/.netlify/functions/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        signal: abort.signal,
        body: JSON.stringify({
          flagIds: currentResult.flags.map((flag) => flag.id),
          score: currentResult.score,
          band: currentResult.band.id
        })
      });

      if (!response.ok) throw new Error("AI summary unavailable");
      const data = await response.json();
      if (typeof data.explanation !== "string" || !data.explanation.trim()) {
        throw new Error("Empty AI summary");
      }
      if (token !== currentToken) return;

      explanation.textContent = data.explanation.trim();
      aiNote.textContent =
        "AI summary of the warning types only. The message itself was not sent or stored.";
      aiButton.textContent = "Get a fresh AI version";
    } catch (error) {
      if (token !== currentToken) return;
      if (error.name === "AbortError") return;
      explanation.textContent = fallback;
      aiNote.textContent =
        "The AI summary is not available right now. This is the rule-based explanation. Every next step above still applies.";
      aiButton.textContent = "Try the AI version again";
    } finally {
      if (token === currentToken) {
        aiButton.disabled = false;
      }
    }
  });

  setCount();
}

/* =========================================================
   Start
   ========================================================= */

initScamCheck();
initMessageChecker();
