"""shadow-thief: placeholder word timings for a film with no voice yet (the user asked for picture first).
Spaces script.txt at the reference's pace: 225 words a minute while talking, talking about 97% of the time
(teardown: ref 1 225 wpm, 99% talking, pauses median 0.28 s, 1.5 a minute over 0.25 s). A word's length follows its
syllables. A real take replaces words.json (scripts/words.py) and every shot follows, because shots read W.
usage: python scripts/paced_words.py --film shadow [--wpm 225]"""
import json, re, sys, pathlib
film = sys.argv[sys.argv.index('--film') + 1]
wpm = float(sys.argv[sys.argv.index('--wpm') + 1]) if '--wpm' in sys.argv else 225.0
d = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'films' / film
toks = re.findall(r"([\w'’-]+)([^\w\s'’-]*)", (d / 'script.txt').read_text())
syl = lambda w: max(1, len(re.findall(r'[aeiouy]+', w.lower().rstrip('e'))))
weights = [0.55 + syl(w) for w, _ in toks]
talk = len(toks) / wpm * 60
k = talk / sum(weights)
GAP = {',': 0.07, '.': 0.17, '?': 0.17, '!': 0.17}
t, out = 0.0, []
for (w, p), wt in zip(toks, weights):
    dur = wt * k
    out.append({'w': w, 's': round(t, 3), 'e': round(t + dur * 0.94, 3), 'p': p})
    t += dur + GAP.get(p[:1], 0.0)
(d / 'words.json').write_text(json.dumps(out, indent=0))
print(f'{len(toks)} words, {t:.2f} s, {len(toks) / t * 60:.0f} wpm overall, {wpm:.0f} while talking')
