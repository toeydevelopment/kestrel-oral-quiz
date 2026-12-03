/* Pure-function tests for app.js. Run: node test-pure.js */
"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var quiz = require("./app.js");

var questions = JSON.parse(fs.readFileSync(path.join(__dirname, "questions.json"), "utf8"));

var failures = 0;
function check(name, fn) {
  try {
    fn();
    console.log("ok   " + name);
  } catch (err) {
    failures += 1;
    console.log("FAIL " + name + ": " + err.message);
  }
}

check("empty state scores zero", function () {
  var s = quiz.score(quiz.emptyState(), questions);
  assert.strictEqual(s.answered, 0);
  assert.strictEqual(s.correct, 0);
  assert.strictEqual(s.total, 50);
});

check("markAnswer is pure and records seen", function () {
  var start = quiz.emptyState();
  var next = quiz.markAnswer(start, "q01", 1);
  assert.strictEqual(start.answers.q01, undefined);
  assert.strictEqual(next.answers.q01, 1);
  assert.strictEqual(next.seen.q01, true);
});

check("correct answer counts as correct", function () {
  var s = quiz.markAnswer(quiz.emptyState(), "q01", questions[0].answer);
  var score = quiz.score(s, questions);
  assert.strictEqual(score.correct, 1);
  assert.strictEqual(score.wrong, 0);
});

check("wrong answer counts as wrong", function () {
  var wrong = (questions[0].answer + 1) % 4;
  var s = quiz.markAnswer(quiz.emptyState(), "q01", wrong);
  var score = quiz.score(s, questions);
  assert.strictEqual(score.correct, 0);
  assert.strictEqual(score.wrong, 1);
});

check("seen but unanswered counts as skipped", function () {
  var s = quiz.markSeen(quiz.markSeen(quiz.emptyState(), "q01"), "q02");
  var score = quiz.score(s, questions);
  assert.strictEqual(score.skipped, 2);
  assert.strictEqual(score.remaining, 50);
});

check("weak spots hold wrong and skipped only", function () {
  var s = quiz.markAnswer(quiz.emptyState(), "q01", questions[0].answer);
  s = quiz.markAnswer(s, "q02", (questions[1].answer + 1) % 4);
  s = quiz.markSeen(s, "q03");
  var weak = quiz.weakSpots(s, questions);
  assert.deepStrictEqual(weak.map(function (w) { return w.id; }), ["q02", "q03"]);
  assert.strictEqual(weak[0].status, "wrong");
  assert.strictEqual(weak[1].status, "skipped");
  assert.strictEqual(weak[1].chosen, null);
});

check("export payload has both answer texts", function () {
  var s = quiz.markAnswer(quiz.emptyState(), "q05", 2);
  var payload = quiz.exportPayload(s, questions, "2026-12-03T00:00:00.000Z");
  assert.strictEqual(payload.quiz, "kestrel-oral-reasons-v1");
  assert.strictEqual(payload.items.length, 1);
  assert.strictEqual(payload.items[0].answerIndex, questions[4].answer);
  assert.strictEqual(payload.items[0].answerText, questions[4].choices[questions[4].answer]);
  assert.ok(payload.items[0].say.length > 0);
});

check("clampIndex holds the ends", function () {
  assert.strictEqual(quiz.clampIndex(-3, 50), 0);
  assert.strictEqual(quiz.clampIndex(99, 50), 49);
  assert.strictEqual(quiz.clampIndex(NaN, 50), 0);
});

check("readState survives junk and round-trips", function () {
  assert.strictEqual(quiz.score(quiz.readState("not json"), questions).answered, 0);
  assert.strictEqual(quiz.score(quiz.readState(null), questions).answered, 0);
  var saved = quiz.markAnswer(quiz.emptyState(), "q07", 3);
  var back = quiz.readState(JSON.stringify(saved));
  assert.strictEqual(back.answers.q07, 3);
  assert.strictEqual(back.seen.q07, true);
});

check("every question has one valid best answer", function () {
  questions.forEach(function (q) {
    assert.strictEqual(q.choices.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer <= 3, q.id);
    assert.ok(quiz.isCorrect(q, q.answer), q.id);
  });
});

console.log(failures === 0 ? "PASS" : "FAIL " + failures);
process.exit(failures === 0 ? 0 : 1);
