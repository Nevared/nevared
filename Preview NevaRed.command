#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:/Applications/ChatGPT.app/Contents/Resources:/opt/homebrew/bin:/usr/local/bin:$PATH"
node export-public.mjs
node tools/check.mjs
export PORT=4533
url="http://127.0.0.1:$PORT/"
if curl -fsS "$url" 2>/dev/null | grep -q NevaRed; then
 open "$url"
 exit 0
fi
node tools/serve.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..45}; do
 if curl -fsS "$url" 2>/dev/null | grep -q NevaRed; then
 open "$url"
 echo 'Leave this window open. Control-C stops the preview.'
 wait "$pid"
 exit 0
 fi
 sleep .2
done
exit 1
