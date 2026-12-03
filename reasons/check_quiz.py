#!/usr/bin/env python3
"""Verify questions.json for the reason-first quiz. Prints PASS only if every rule holds."""
import json
import re
import sys

PATH = "questions.json"
TOPICS = {
    "Three decisions",
    "Benchmark reading",
    "Capex and opex",
    "Trade-offs and the three tests",
    "Security and governance",
    "GPU and platform",
    "Interview craft",
}

# Any maths-looking operator in `working` means step-by-step arithmetic crept in.
ARITH = re.compile(r"[×÷=+]|\d\s*%|\d\s*[-/]\s*\d|\d\s*[x*]\s*\d|≈|→")


def main() -> int:
    with open(PATH, encoding="utf-8") as f:
        qs = json.load(f)

    fails = []
    arith = 0
    bad_choice = 0
    bad_answer = 0
    empty = 0
    long_say = 0
    unknown_topic = 0
    max_say = 0

    ids = [q.get("id") for q in qs]
    dupes = sorted({i for i in ids if ids.count(i) > 1})

    for q in qs:
        qid = q.get("id")
        ch = q.get("choices")
        if not isinstance(ch, list) or len(ch) != 4 or any(
            not isinstance(c, str) or not c.strip() for c in ch
        ):
            bad_choice += 1
            fails.append(qid + ": choices not 4 non-empty strings")
        a = q.get("answer")
        if not isinstance(a, int) or isinstance(a, bool) or a < 0 or a > 3:
            bad_answer += 1
            fails.append(qid + ": answer not an int in 0-3")
        for key in ("working", "say", "stem", "topic", "source"):
            if not isinstance(q.get(key), str) or not q[key].strip():
                empty += 1
                fails.append(qid + ": empty " + key)
        if q.get("topic") not in TOPICS:
            unknown_topic += 1
            fails.append(qid + ": unknown topic " + str(q.get("topic")))
        if ARITH.search(q.get("working", "")):
            arith += 1
            fails.append(qid + ": arithmetic in working")
        words = len(q.get("say", "").split())
        max_say = max(max_say, words)
        if words > 25:
            long_say += 1
            fails.append(qid + ": say over 25 words")

    print("count=" + str(len(qs)))
    print("every_choices_len_4=" + str(bad_choice == 0))
    print("answer_in_0_3=" + str(bad_answer == 0))
    print("working_and_say_nonempty=" + str(empty == 0))
    print("ids_unique=" + str(not dupes))
    print("arithmetic_in_working=" + str(arith))
    print("say_max_words=" + str(max_say))
    print("unknown_topic=" + str(unknown_topic))

    ok = (
        len(qs) == 50
        and bad_choice == 0
        and bad_answer == 0
        and empty == 0
        and not dupes
        and arith == 0
        and long_say == 0
        and unknown_topic == 0
    )
    if fails:
        print("problems:")
        for f in fails:
            print("  - " + f)
    print("PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
