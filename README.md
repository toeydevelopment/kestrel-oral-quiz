# Kestrel oral quiz

Phone-first quiz for defending the Kestrel oral. One question at a time. Four choices. After a pick, that question locks and the page shows whether it was right, the correct choice, and the working.

## Open it

From this folder:

```
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000/`.

The page loads `questions.json`, `app.js`, and `style.css` by relative path, so a GitHub project site can serve this folder as-is. `.nojekyll` is here so Pages does not run Jekyll. Opening `index.html` as a local file cannot fetch the questions.

## Answers

Answers are in the page. They stay hidden until you choose. The working under the correct choice is the arithmetic or the one-line reason.

## State

State stays in this browser. The key is `kestrel-oral-quiz-v1`: the current question, each pick, whether that pick was correct, and the time the attempt started. Reload resumes the same attempt. Reset asks before it wipes the save.

Export downloads every wrong and skipped item as `kestrel-wrong-YYYYMMDD-HHMM.json` in local time, and puts that same JSON in the text box so you can copy it. Each item has the id, the stem, your choice (null if you skipped it), the correct choice, and the working.
