#!/usr/bin/env bash
# Build Glass & Iron and run every check. Publishing is done by Claude with the artifact tool (see CLAUDE.md).
# Usage: ./ship.sh            full run (build, 34 checks, extra tests, Spanish scan)
#        ./ship.sh quick      build + the fast extra tests only
set -u
cd "$(dirname "$0")"
mkdir -p /tmp/fr/h
cp tests/extra/pp.json /tmp/fr/pp.json 2>/dev/null
fail=0
echo "== build"; python3 build.py >/dev/null || { echo "BUILD FAILED"; exit 1; }
echo "   index.html $(wc -c < index.html) bytes"
python3 make_user_folder.py || { echo "USER FOLDER FAILED"; exit 1; }

run() { # name, command; a run fails on a non-zero exit or a page error in its output
  local out; out=$(timeout 300 "${@:2}" 2>&1); local rc=$?
  if [ $rc -ne 0 ] || echo "$out" | grep -qE "Traceback|pageerror|Error:" ; then echo "FAIL $1"; echo "$out" | tail -5 | sed 's/^/     /'; fail=1; else echo "ok   $1"; fi
}

echo "== extra tests"
for t in ro.py boot.py classic.py fresh.py libnames.py saved.py notice.py; do run "$t" python3 tests/extra/$t; done
if [ "${1:-}" != "quick" ]; then
  echo "== check suite"
  for f in check*.py; do run "$f" python3 "$f"; done
  echo "== Spanish scan"
  timeout 600 python3 tests/extra/harvest.py >/dev/null 2>&1
  left=$(python3 - <<'EOF'
import json,re
m=json.load(open('/tmp/fr/h/miss.json'))
en=re.compile(r'\b(the|and|of|with|to|for|is|from|this|that|your)\b')
bad=[k for k in m if en.search(k)]
print(len(bad)); [print('   ', b[:120]) for b in bad[:15]]
EOF
)
  n=$(echo "$left" | head -1); [ "$n" = "0" ] && echo "ok   no English left in Spanish mode" || { echo "FAIL $n untranslated strings"; echo "$left" | tail -n +2; fail=1; }
fi
echo; [ $fail -eq 0 ] && echo "ALL GREEN" || echo "SOMETHING FAILED"
exit $fail
