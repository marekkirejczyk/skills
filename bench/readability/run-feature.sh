#!/usr/bin/env bash
# One feature run: copy an arm, let a headless agent implement feature.md, grade it.
# Usage: run-feature.sh <arm-dir> <run-name> [model]
set -u
BENCH="$(cd "$(dirname "$0")" && pwd)"
ARM="$(cd "$1" && pwd)"
RUN="$2"
MODEL="${3:-sonnet}"
OUT="$BENCH/runs/$RUN"
WORK="$(mktemp -d)/app"

rm -rf "$OUT" && mkdir -p "$OUT"
cp -r "$ARM" "$WORK"
cd "$WORK"
# The arms are checked in without .git: give each run a baseline commit to diff against.
if [ ! -d .git ]; then
  git init -q && git add -A && git -c user.name=bench -c user.email=bench@example.invalid commit -qm baseline
fi

start=$(date +%s)
claude -p "$(cat "$BENCH/feature.md")" --model "$MODEL" --dangerously-skip-permissions \
  --output-format stream-json --verbose > "$OUT/transcript.jsonl" 2> "$OUT/stderr.txt"
echo "{\"wallSeconds\": $(( $(date +%s) - start ))}" > "$OUT/wall.json"

git add -A >/dev/null 2>&1
git diff --cached --stat HEAD > "$OUT/diff-stat.txt"
git diff --cached HEAD > "$OUT/diff.patch"

( time npm test ) > "$OUT/own-tests.txt" 2>&1
APP_DIR="$WORK" node --test "$BENCH/acceptance.test.mjs" > "$OUT/acceptance.txt" 2>&1
echo "$WORK" > "$OUT/workdir.txt"
echo "done $RUN"
