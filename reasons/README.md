# Kestrel oral: reason-first quiz

Fifty judgement questions for defending the Kestrel case to an MD-level panel. Phone-first, one question at a time.

1. Serve the folder: `python3 -m http.server 8000`
2. Open http://localhost:8000 on your phone or in a browser.
3. Tap a choice: it locks, marks chosen vs correct, and shows why plus the line to say.
4. Progress saves in `localStorage` under `kestrel-oral-reasons-v1` and resumes after reload.
5. "Export weak spots" downloads wrong and skipped items as JSON and shows the same JSON on the page. "Reset" clears after a confirm.
6. Checks: `python3 check_quiz.py` and `node test-pure.js`. Files: `questions.json`, `index.html`, `style.css`, `app.js`. Any static host works; no build step.
