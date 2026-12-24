#!/usr/bin/env bash
# For a second copy of the game at the same address: gives everything it keeps in the browser names of its own, so that it never
# reads or writes what the live game keeps there. Run in the root of the copy, before it is built. `check DIR` looks at the built copy.
set -euo pipefail
if [ "${1:-}" = check ]; then
  # Any name of the live game's left in the code or the page is the end of it.
  if grep -rlE "[\"'\`]candlemourn(\.|-bench)" "$2" --include=*.js --include=*.html; then echo 'These still use the live names.'; exit 1; fi
  grep -rhoE "[\"'\`]candlemourn-look\.[a-z.0-9]+" "$2" --include=*.js --include=*.html | sort | uniq -c
  for k in save.1 save.1.spare save.1.unread settings.1 hints.2 hints.times tab asked skip told.1 been.1 toomuch.2 lost; do
    grep -rqF "candlemourn-look.$k" "$2" --include=*.js || { echo "candlemourn-look.$k is nowhere"; exit 1; }
  done
  echo 'Only its own names.'; exit 0
fi
grep -rlE "'candlemourn(\.|-bench')" src | xargs sed -i -E "s/'candlemourn\./'candlemourn-look./g; s/'candlemourn-bench'/'candlemourn-look.bench'/g"
sed -i -E 's#<title>[^<]*</title>#<title>Candlemourn: the new look (test)</title>#' index.html
if grep -rnE "[\"'\`]candlemourn(\.|-bench)" src index.html; then echo 'Not all of them were changed.'; exit 1; fi
