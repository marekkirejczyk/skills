# Readability benchmark: does `/make-code-readable-again` make an agent faster?

An A/B experiment: the same feature, given to fresh headless agents on the same app before (arm **a**) and after (arms **b1**, **b2**) `/make-code-readable-again` ran on it. Results and what to change next time are in [LEARNINGS.md](LEARNINGS.md).

## Pieces

| file | what |
| --- | --- |
| `arm-a/` | **Crappy shop**: a Node HTTP shop API (775 src + 345 test lines) written badly on purpose. The price pipeline (coupon → member tier → shipping → tax) is copied five times (cart, checkout, invoice, sales report, shipping quote), names are cryptic (`gp`, `d1`, `lvl`), comments are stale, tests sleep. |
| `arm-b1/` | The same app after one unattended `/make-code-readable-again` run. Its HTTP API is unchanged. |
| `arm-b2/` | b1 after a human answers the skill's two queued questions with "yes" (one pricing module, one money formatter). |
| `refactor-b1.md`, `refactor-b2.md` | The skill's own final reports for b1 and b2. |
| `runs/` | Per run: the diff, its stat and the acceptance result. Transcripts are left out (about 450 KB each); `results.json` keeps their numbers. |
| `feature.md` | The task: a bulk discount that has to flow through every one of those copies. |
| `acceptance.test.mjs` | Hidden black-box test with an independent pricing oracle. It talks only to the HTTP API, so it grades either arm. The agents never see it. |
| `run-feature.sh` | One run: copy an arm to a temp dir, `claude -p "$(cat feature.md)"`, then record the diff, the app's own tests and the acceptance test. |
| `summarize.mjs` | Turns `runs/*` into `results.json` and `results.md`. |

## Run it

```bash
./run-feature.sh arm-a a-1 sonnet
```

```bash
./run-feature.sh arm-b2 b2-1 sonnet
```

```bash
node summarize.mjs
```

Run feature runs one at a time: the app's own tests listen on fixed ports.
