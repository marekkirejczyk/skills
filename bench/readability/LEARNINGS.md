# Iteration 1: results and learnings

## What ran

| arm | code | made by |
| --- | --- | --- |
| **a** | crappy shop v0.3.1: 775 src lines, 345 test lines, the price pipeline copied 5×, 22 slow tests (3.4 s) | written badly on purpose |
| **b1** | a after one unattended `/make-code-readable-again` run (3 rounds, 19 commits): 237 fast tests (0.57 s), 736 src lines, names fixed, junk modules split | 81 turns, 24 min, $7.31 (Opus) |
| **b2** | b1 after a human answers the skill's two queued questions with "yes": one `pricing.js`, one money formatter. 633 src lines, 254 tests | +23 turns, 5 min, $9.44 (resumed session) |

Then the same feature (`feature.md`, a bulk discount that touches every price total) went to fresh headless Sonnet agents, 3 runs per arm, run one at a time. Each run was graded by a hidden black-box HTTP test (`acceptance.test.mjs`).

## Results (medians, n=3; full table in `results.md`)

| arm | acceptance | src files changed | src lines changed | turns | lines of tool output read | input tokens | output tokens | cost | time |
|---|---|---|---|---|---|---|---|---|---|
| a | 9/9 | 7 | 85 | 8 | 926 | 421k | 7.7k | $0.23 | 64 s |
| b1 | 9/9 | 7 | 96 | 9 | 1078 | 490k | 10.3k | $0.29 | 66 s |
| b2 | 9/9 | **4** | **44** | 8 | 859 | 409k | **6.4k** | $0.22 | **44 s** |

- **Every run on every arm was correct.** On an app this small, readability made no difference to whether the agent succeeded.
- **b2 halves the production change.** 44 lines in 4 files instead of 85 in 7, with almost no spread across runs (38–46 against 84–90). That is the clearest effect, and it comes from one implementation per concept, not from names.
- **b2 also needed about 17% less output and about 30% less time.** The input token and cost differences are inside the noise: one b2 run took 14 turns.
- **b1 was slightly worse than a** (about 16% more input tokens, about 35% more output, about 25% more cost). The five pricing copies were still there, so the agent still had to edit all of them, and on top of that it read the bigger test suite and wrote more tests in its style.
- **The refactor never pays for itself at this scale.** It cost $16.75 and saves at most about $0.01 per feature. The real return has to come from correctness and reviewability on a larger codebase.

**Verdict for iteration 1:** no evidence that names and tests alone speed up an agent on a small codebase. Removing duplication halves the change and makes it faster, but that needs the human answer the skill asks for. n=3 shows a direction; it proves nothing.

## Learnings for iteration 2

### The setup hid the effect we wanted to measure
1. **The app fit in one read.** Every agent on every arm ran one `cat src/*.js`, took in all ~775 src lines and patched everything with one script, in 7–9 turns. Readability matters when the code does not fit in a glance. Next time, aim for 15–30k lines: many modules, realistic dead ends, and code unrelated to the feature, so the agent has to navigate.
2. **The spec gave away the map.** `feature.md` listed every surface (cart, checkout, shipping quote, invoice, report, CSV), so finding the copies took no effort. Write tasks the way a user would ("bulk orders get 5% off, everywhere prices show"), and add tasks that don't say where the change goes: bug reports, "why is X?" questions.
3. **Use a weaker or cheaper model too.** Sonnet coped with the mess without trouble. Run Haiku alongside it; a smaller model is more likely to miss a copy, which would show up in correctness rather than only in cost.
4. **The feature has to make duplication costly.** The pipeline copies were close to identical, so one search-and-replace script handled all five. Real duplicates drift apart. Let the copies diverge in harmless ways (different rounding helpers, field names, structure) so that patching them takes understanding.

### The skill run
5. **Unattended, `dont-repeat-yourself` skips the duplication that matters.** It sends anything involving money to the user, even identical copies. With nobody to answer, b1 kept all five price pipelines and only merged trivial duplicates. Keep both arms: b1 (unattended) and b2 (questions answered). Also decide whether the skill should recommend a default for identical copies that unattended runs can apply.
6. **The skill rewrote the tests for real (22 → 254, 3.4 s → 0.57 s), and the bigger suite has a cost.** Agents read and imitate it, which makes b1 more expensive. Measure test output read separately from source read.
7. **The skill found real issues**: stale comments (EU 21% vs code 20%; "free over 50" vs 100), a 500 on a repeated `?q=`, and a heavy-item surcharge that can never apply. Count them as part of the payoff.
8. **Resuming the session to answer the questions cost more than the whole first run** ($9.44, from the large resumed context). Next time, answer up front: pass the decisions in with the first prompt, or start a fresh session for phase 2.

### The harness
9. **Check the hidden test against a reference solution before any agent runs.** My first acceptance test had a wrong expectation (`bySku.P300` qty 10; two orders hold P300, so 12). All three a runs "failed" until I found it. Write a reference implementation in a scratch copy, make it pass 100%, and only then start runs.
10. **Count every way an agent reads.** Agents read with `cat`, `sed` and Python, not the `Read` tool, so "files read via Read" was 0 everywhere. `summarize.mjs` now counts all tool-output lines. Also split those lines into source, tests and command output.
11. **Lines changed in production code was the most stable metric.** It had almost no spread, unlike tokens or time. Keep it as a primary metric, alongside correctness.
12. **n=3 per arm is too small.** One 14-turn outlier moved b2's input tokens by 25%. Use 10+ runs per (task, arm), 5+ tasks, and paired statistics (Wilcoxon or bootstrap CI), as in the plan.
13. **Fixed test ports stop runs from running in parallel** on arm a. b1 and b2 use port 0 (the skill fixed that). For iteration 2, give the app a `PORT=0`-friendly test setup from the start, or run each run in its own network namespace or container.
14. **Run time includes the app's own test suite.** Arm a's suite takes about 4–5 s per `npm test` and the agent runs it 2–3 times. That accounts for part of the time difference and is not reasoning. Report time spent in tools separately from model time.
15. **Add a control arm (c):** a's code with neutral renames (`fn_17`) and no structural change. It should be worst. If it isn't, the harness can't see readability at all.
16. **Check the workspace for leaks.** Runs work in a `mktemp` copy, and the hidden test lives elsewhere. In iteration 1 no transcript referenced `acceptance`. Keep that check automatic.

## Next iteration in one line
A 20k-line app with drifting duplicates, 5 user-worded tasks (2 features, 2 bugs, 1 question), arms a / b1 / b2 / c, Sonnet and Haiku, 10 runs each. The reference solution passes the hidden test before anything else runs. Primary metrics: correctness, production lines changed, and source lines read.
