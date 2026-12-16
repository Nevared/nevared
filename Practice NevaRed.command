#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
file=".local/phase1/Open practice.html"
if [[ -f "$file" ]] && curl -sS http://127.0.0.1:4541/practice/ 2>/dev/null | grep -q 'Private rehearsal';then
  open "$file"
  exit 0
fi
node export-public.mjs
node tools/check.mjs
node tools/practice.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..50};do
 if [[ -f "$file" ]] && kill -0 "$pid" && curl -sS http://127.0.0.1:4541/practice/ 2>/dev/null | grep -q 'Private rehearsal';then
   open "$file"
   echo 'Keep this window open during practice. Control-C clears test data.'
   wait "$pid"
   exit 0
 fi
 sleep .2
done
exit 1
