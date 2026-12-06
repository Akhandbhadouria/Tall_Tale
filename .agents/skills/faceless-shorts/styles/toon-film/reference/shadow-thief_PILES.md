# PILES.md: keep their rules, make the rest ours

The user asked (in chat) for the picture first and the audio later, and was away for the yours-pile questions, so
Claude filled the yours pile with its own choices, each clearly unlike theirs. **Every item below is open for the
user to change**: a new choice is a look rebuild, the keep pile doesn't move.

## Keep (measured against theirs: STYLE.md)
| Keep | Theirs | Ours (v1) |
|---|---|---|
| Length | 39 to 65 s | 51.2 s |
| Narrator's pace | 218 to 229 wpm talking, 99% talking | 225 wpm (placeholder timing, no voice yet) |
| Hook | strange claim acted out in 1 s, 11 to 13 words in 3 s | a man's shadow walks off without him; 12 words in 3 s |
| Turn | "here's the weird part" about 2/3 in | "Here's the weird part" at 30.1 s (59%) |
| Ending | twist that calls back to the hook | the scientist ends up in her own jar |
| Cuts | 12.3 to 18.6 a minute | measured each round |
| Camera | always moving, push/pull, snap zooms | every shot moves; 2 snap zooms |
| Captions | 1 word, 0.33 s, 70.5% down, 0.13 s lead | same timing (Captions.tsx) |
| Mix | bed 20 to 22 dB under, -14 LUFS | on hold (audio later) |

## Yours (ours, never moved towards theirs)
| Yours | Theirs | Ours |
|---|---|---|
| Characters | a sleeper, a sea captain and a cook, an emperor (their own) | Doctor Ida Quill (white lab coat, teal collar, orange hair), a baker (white beanie, mustard coat), the mayor (top hat, coral coat), two townsfolk, and the three living shadows |
| World | a dark study, a ship's deck, a palace | Bramblewick: a sunny hill-town square (bakery, town hall, bunting) and Ida's open-roofed lab (brass machine, jar wall, shop counter) |
| Colours | dark browns, navy, gold | mint #a8dcc8, coral #e77a64, butter yellow #f2c14e, sky blue; violet-black shadows #1c1430 |
| Caption font | a heavy grotesque | Inter Black (open licence) |
| Music | tense suspense bed | (later) a light mischievous pizzicato and glockenspiel bed |
| Voice | a male narrator | (later) a female British voice: your own recording, or Kokoro bf_emma (free, local) |

## Update (round 8): the characters are the user's own
The user supplied their own character style (review/char_style_test) and asked for the cast to be redrawn in it; the
rest of the film stays the same. Cast drawing: `src/engine/toon.ts`.
