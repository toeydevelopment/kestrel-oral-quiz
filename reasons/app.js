/* Reason-first quiz for defending an AI architecture case to an MD panel.
   Data: questions.json. No frameworks, no build step. */

(function (global) {
  "use strict";

  var STORAGE_KEY = "kestrel-oral-reasons-v1";

  /* ---------- pure functions (exported for tests) ---------- */

  function emptyState() {
    return { v: 1, index: 0, answers: {}, seen: {} };
  }

  function cloneState(state) {
    return {
      v: 1,
      index: typeof state.index === "number" ? state.index : 0,
      answers: Object.assign({}, state.answers || {}),
      seen: Object.assign({}, state.seen || {})
    };
  }

  function clampIndex(i, total) {
    var n = typeof i === "number" && !isNaN(i) ? Math.floor(i) : 0;
    if (n < 0) return 0;
    if (n > total - 1) return total - 1;
    return n;
  }

  function findBy(questions, id) {
    for (var i = 0; i < questions.length; i++) {
      if (questions[i].id === id) return questions[i];
    }
    return null;
  }

  function isCorrect(question, choice) {
    return question.answer === choice;
  }

  function markAnswer(state, id, choice) {
    var next = cloneState(state);
    next.seen[id] = true;
    next.answers[id] = choice;
    return next;
  }

  function markSeen(state, id) {
    var next = cloneState(state);
    next.seen[id] = true;
    return next;
  }

  function score(state, questions) {
    var answered = 0;
    var correct = 0;
    var seen = 0;
    var skipped = 0;
    questions.forEach(function (q) {
      var a = state.answers[q.id];
      if (typeof a === "number") {
        answered += 1;
        if (isCorrect(q, a)) correct += 1;
      }
      if (state.seen[q.id]) {
        seen += 1;
        if (typeof a !== "number") skipped += 1;
      }
    });
    return {
      answered: answered,
      correct: correct,
      wrong: answered - correct,
      skipped: skipped,
      seen: seen,
      remaining: questions.length - answered,
      total: questions.length
    };
  }

  function weakSpots(state, questions) {
    var out = [];
    questions.forEach(function (q) {
      var a = state.answers[q.id];
      if (typeof a === "number") {
        if (!isCorrect(q, a)) {
          out.push({ id: q.id, topic: q.topic, status: "wrong", chosen: a });
        }
      } else if (state.seen[q.id]) {
        out.push({ id: q.id, topic: q.topic, status: "skipped", chosen: null });
      }
    });
    return out;
  }

  function exportPayload(state, questions, nowIso) {
    var items = weakSpots(state, questions).map(function (w) {
      var q = findBy(questions, w.id);
      return {
        id: q.id,
        topic: q.topic,
        status: w.status,
        stem: q.stem,
        chosenIndex: w.chosen,
        chosenText: w.chosen === null ? null : q.choices[w.chosen],
        answerIndex: q.answer,
        answerText: q.choices[q.answer],
        say: q.say
      };
    });
    return {
      exportedAt: nowIso || null,
      quiz: STORAGE_KEY,
      score: score(state, questions),
      items: items
    };
  }

  function readState(raw) {
    if (!raw) return emptyState();
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return emptyState();
      if (!parsed.answers || typeof parsed.answers !== "object") return emptyState();
      return cloneState(parsed);
    } catch (e) {
      return emptyState();
    }
  }

  /* ---------- DOM ---------- */

  var app = null;
  var runtime = { questions: [], state: emptyState(), exported: null };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function persist() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(runtime.state));
    } catch (e) {
      /* private mode or full storage: the quiz still works for this visit */
    }
  }

  function goTo(index) {
    var total = runtime.questions.length;
    var leaving = runtime.questions[runtime.state.index];
    if (leaving) runtime.state = markSeen(runtime.state, leaving.id);
    runtime.state.index = clampIndex(index, total);
    persist();
    render();
  }

  function answerCurrent(choice) {
    var q = current();
    if (!q) return;
    if (typeof runtime.state.answers[q.id] === "number") return;
    runtime.state = markAnswer(runtime.state, q.id, choice);
    persist();
    render();
  }

  function current() {
    return runtime.questions[runtime.state.index] || null;
  }

  function render() {
    if (!app) return;
    clear(app);

    var q = current();
    var s = score(runtime.state, runtime.questions);
    var total = runtime.questions.length;

    var header = el("header", "top");
    var line = el("div", "top-line");
    line.appendChild(el("span", "counter", "Question " + (runtime.state.index + 1) + " of " + total));
    line.appendChild(el("span", "score", "Correct " + s.correct + " · Wrong " + s.wrong + " · Skipped " + s.skipped));
    header.appendChild(line);

    var track = el("div", "track");
    var bar = el("div", "bar");
    bar.style.width = String(Math.round((s.answered / total) * 100)) + "%";
    track.appendChild(bar);
    header.appendChild(track);
    app.appendChild(header);

    if (!q) return;

    var card = el("section", "card");
    var meta = el("div", "meta");
    meta.appendChild(el("span", "topic", q.topic));
    meta.appendChild(el("span", "qid", q.id));
    card.appendChild(meta);
    card.appendChild(el("h1", "stem", q.stem));

    var answered = typeof runtime.state.answers[q.id] === "number";
    var chosen = answered ? runtime.state.answers[q.id] : null;

    var list = el("div", "choices");
    q.choices.forEach(function (text, index) {
      var btn = el("button", "choice");
      btn.type = "button";
      btn.setAttribute("data-index", String(index));
      if (answered) {
        btn.disabled = true;
        if (index === q.answer) btn.classList.add("correct");
        if (index === chosen && chosen !== q.answer) btn.classList.add("wrong");
        if (index === chosen) btn.classList.add("picked");
      }
      var letter = el("span", "letter", String.fromCharCode(65 + index));
      var label = el("span", "label", text);
      btn.appendChild(letter);
      btn.appendChild(label);
      if (answered && index === q.answer) btn.appendChild(el("span", "tick", "best"));
      btn.addEventListener("click", function () {
        answerCurrent(index);
      });
      list.appendChild(btn);
    });
    card.appendChild(list);

    if (answered) {
      var fb = el("div", "feedback");
      if (chosen === q.answer) {
        fb.appendChild(el("p", "verdict good", "Right: this is the line that holds in the room."));
      } else {
        fb.appendChild(el("p", "verdict bad", "Not this one. Read the trap, then the line to say."));
      }
      var why = el("div", "block");
      why.appendChild(el("h2", "block-title", "Why"));
      why.appendChild(el("p", "body", q.working));
      fb.appendChild(why);

      var sayBlock = el("div", "block say-block");
      sayBlock.appendChild(el("h2", "block-title", "Say this"));
      sayBlock.appendChild(el("p", "say", "\u201C" + q.say + "\u201D"));
      fb.appendChild(sayBlock);

      var src = el("p", "source", "Source: " + q.source);
      fb.appendChild(src);
      card.appendChild(fb);
    } else {
      card.appendChild(el("p", "hint", "Pick one. The answer locks once you tap."));
    }

    app.appendChild(card);

    var nav = el("nav", "nav");
    var prev = el("button", "btn ghost", "Previous");
    prev.type = "button";
    prev.disabled = runtime.state.index === 0;
    prev.addEventListener("click", function () {
      goTo(runtime.state.index - 1);
    });
    nav.appendChild(prev);

    var next = el("button", "btn", "Next");
    next.type = "button";
    next.disabled = runtime.state.index >= total - 1;
    next.addEventListener("click", function () {
      goTo(runtime.state.index + 1);
    });
    nav.appendChild(next);
    app.appendChild(nav);

    var tools = el("div", "tools");
    var exp = el("button", "btn ghost", "Export weak spots");
    exp.type = "button";
    exp.addEventListener("click", doExport);
    tools.appendChild(exp);

    var reset = el("button", "btn ghost danger", "Reset");
    reset.type = "button";
    reset.addEventListener("click", function () {
      if (global.confirm("Reset all answers and start over?")) {
        runtime.state = emptyState();
        runtime.exported = null;
        persist();
        render();
      }
    });
    tools.appendChild(reset);
    app.appendChild(tools);

    if (runtime.exported) app.appendChild(exportBox(runtime.exported));
  }

  function exportBox(json) {
    var box = el("div", "export");
    var items = weakSpots(runtime.state, runtime.questions).length;
    var title = el("p", "hint");
    title.textContent = items === 0
      ? "Nothing wrong or skipped yet, so the file is empty. Progress is in this file too."
      : items + " item(s) downloaded as kestrel-weak-spots.json and shown below.";
    box.appendChild(title);
    var area = el("textarea", "export-area");
    area.value = json;
    area.readOnly = true;
    area.rows = 10;
    area.spellcheck = false;
    box.appendChild(area);
    return box;
  }

  function doExport() {
    var payload = exportPayload(runtime.state, runtime.questions, new Date().toISOString());
    var json = JSON.stringify(payload, null, 2);
    runtime.exported = json;

    try {
      var blob = new Blob([json], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "kestrel-weak-spots.json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      global.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 2000);
    } catch (e) {
      /* no download: the textarea below still shows the JSON */
    }

    render();
    var area = app.querySelector(".export-area");
    if (area) area.scrollIntoView({ block: "nearest" });
  }

  function onKey(event) {
    if (!runtime.questions.length) return;
    var tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : "";
    if (tag === "textarea" || tag === "input") return;
    var q = current();
    if (!q) return;
    var answered = typeof runtime.state.answers[q.id] === "number";
    if (!answered && event.key >= "1" && event.key <= "4") {
      answerCurrent(parseInt(event.key, 10) - 1);
      return;
    }
    if (event.key === "ArrowRight") goTo(runtime.state.index + 1);
    if (event.key === "ArrowLeft") goTo(runtime.state.index - 1);
  }

  function fail(message) {
    if (!app) return;
    clear(app);
    var box = el("div", "card");
    box.appendChild(el("h1", "stem", "Could not load the questions"));
    box.appendChild(el("p", "body", message));
    box.appendChild(el("p", "hint", "Serve the folder over http, for example: python3 -m http.server 8000"));
    app.appendChild(box);
  }

  function boot() {
    app = document.getElementById("app");
    if (!app) return;
    var saved = null;
    try {
      saved = global.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      saved = null;
    }
    runtime.state = readState(saved);

    fetch("questions.json", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data) || !data.length) throw new Error("questions.json is empty");
        runtime.questions = data;
        runtime.state.index = clampIndex(runtime.state.index, data.length);
        render();
      })
      .catch(function (err) {
        fail(String(err && err.message ? err.message : err));
      });

    document.addEventListener("keydown", onKey);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      STORAGE_KEY: STORAGE_KEY,
      emptyState: emptyState,
      cloneState: cloneState,
      clampIndex: clampIndex,
      findBy: findBy,
      isCorrect: isCorrect,
      markAnswer: markAnswer,
      markSeen: markSeen,
      score: score,
      weakSpots: weakSpots,
      exportPayload: exportPayload,
      readState: readState
    };
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot);
    } else {
      boot();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
