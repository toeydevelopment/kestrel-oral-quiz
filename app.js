const KEY = "kestrel-oral-quiz-v1";

function fileName(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `kestrel-wrong-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

function missedItems(questions, picks) {
  const out = [];
  for (const q of questions) {
    const pick = picks[q.id];
    if (pick && pick.correct) continue;
    out.push({
      id: q.id,
      stem: q.stem,
      "their choice": pick ? q.choices[pick.choice] : null,
      "correct choice": q.choices[q.answer],
      working: q.working,
    });
  }
  return out;
}

function scoreOf(questions, picks) {
  let answered = 0;
  let correct = 0;
  for (const q of questions) {
    const pick = picks[q.id];
    if (!pick) continue;
    answered += 1;
    if (pick.correct) correct += 1;
  }
  return { answered, correct, total: questions.length };
}

function emptyState() {
  return { started: Date.now(), index: 0, picks: {} };
}

function normalizeState(raw, questions) {
  const ids = new Set(questions.map((q) => q.id));
  if (!raw || typeof raw !== "object") return emptyState();
  const picks = {};
  if (raw.picks && typeof raw.picks === "object") {
    for (const [id, pick] of Object.entries(raw.picks)) {
      if (!ids.has(id) || !pick) continue;
      if (typeof pick.choice !== "number" || typeof pick.correct !== "boolean") continue;
      if (!Number.isInteger(pick.choice) || pick.choice < 0 || pick.choice > 3) continue;
      picks[id] = { choice: pick.choice, correct: pick.correct };
    }
  }
  let index = 0;
  if (Number.isInteger(raw.index) && raw.index >= 0 && raw.index < questions.length) {
    index = raw.index;
  }
  const started = typeof raw.started === "number" ? raw.started : Date.now();
  return { started, index, picks };
}

function boot() {
  const main = document.getElementById("main");
  const score = document.getElementById("score");
  let questions = [];
  let state = emptyState();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* private mode: this attempt lasts until the tab closes */
    }
  }

  function button(label, onClick) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = label;
    node.addEventListener("click", onClick);
    return node;
  }

  function render() {
    const q = questions[state.index];
    const pick = state.picks[q.id];
    const tally = scoreOf(questions, state.picks);
    score.textContent = `${tally.correct} correct · ${tally.answered} answered · ${tally.total} questions`;

    main.textContent = "";
    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = `Question ${state.index + 1} of ${questions.length} · ${q.id} · ${q.topic}${q.calc ? " · calculation" : ""}`;
    const stem = document.createElement("h1");
    stem.className = "stem";
    stem.textContent = q.stem;
    main.append(meta, stem);

    q.choices.forEach((text, i) => {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.className = "choice";
      const letter = document.createElement("span");
      letter.className = "letter";
      letter.textContent = `${"ABCD"[i]}.`;
      const body = document.createElement("span");
      body.textContent = text;
      choice.append(letter, body);
      if (pick) {
        choice.disabled = true;
        if (i === q.answer) choice.classList.add("good");
        else if (i === pick.choice) choice.classList.add("bad");
      }
      choice.addEventListener("click", () => {
        if (state.picks[q.id]) return;
        state.picks[q.id] = { choice: i, correct: i === q.answer };
        save();
        render();
        const verdict = document.querySelector(".verdict");
        if (verdict) verdict.focus();
      });
      main.append(choice);
    });

    if (pick) {
      const verdict = document.createElement("p");
      verdict.className = "verdict";
      verdict.tabIndex = -1;
      verdict.textContent = pick.correct ? "Right." : "Wrong.";
      const answerLine = document.createElement("p");
      answerLine.className = "answer-line";
      answerLine.textContent = `Correct choice: ${"ABCD"[q.answer]}. ${q.choices[q.answer]}`;
      const working = document.createElement("p");
      working.className = "working";
      working.textContent = q.working;
      main.append(verdict, answerLine, working);
    }

    const row = document.createElement("div");
    row.className = "row";
    const prev = button("Previous", () => {
      state.index -= 1;
      save();
      render();
    });
    prev.disabled = state.index === 0;
    const next = button("Next", () => {
      state.index += 1;
      save();
      render();
    });
    next.disabled = state.index === questions.length - 1;
    row.append(prev, next);

    const tools = document.createElement("div");
    tools.className = "tools";
    tools.append(
      button("Reset", () => {
        if (!confirm("Wipe this attempt? Score and answers saved in this browser will be cleared.")) return;
        state = emptyState();
        save();
        const box = document.getElementById("export-box");
        box.hidden = true;
        render();
      }),
      button("Export wrong and skipped", () => {
        const text = JSON.stringify(missedItems(questions, state.picks), null, 2);
        const blob = new Blob([text], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName(new Date());
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        const box = document.getElementById("export-box");
        document.getElementById("export-text").value = text;
        box.hidden = false;
        box.scrollIntoView();
      }),
    );
    main.append(row, tools);
  }

  fetch("questions.json")
    .then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    })
    .then((data) => {
      questions = data;
      let stored = null;
      try {
        stored = JSON.parse(localStorage.getItem(KEY) || "null");
      } catch (e) {
        stored = null;
      }
      state = normalizeState(stored, questions);
      save();
      render();
    })
    .catch(() => {
      score.textContent = "Questions did not load";
      const note = document.createElement("p");
      note.className = "load-error";
      note.textContent = "Could not load questions.json. From this folder run python3 -m http.server and open that URL. Opening the HTML file directly cannot fetch the questions.";
      main.append(note);
    });
}

if (typeof document !== "undefined") boot();

if (typeof module !== "undefined" && module.exports) {
  module.exports = { KEY, fileName, missedItems, scoreOf, normalizeState };
}
