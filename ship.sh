#!/usr/bin/env bash
# Build Glass & Iron and run every check. Publishing is done by Claude with the artifact tool (see CLAUDE.md).
# Usage: ./ship.sh            full run (build, check suite, extra tests, Spanish scan)
#        ./ship.sh quick      build + the fast extra tests only
# The work is done by release.py (same on Linux and Windows); this prints every step, release.py alone prints only failures.
# Works in Linux bash and in Git Bash on Windows. Set PYTHON to pick an interpreter.
set -u
cd "$(dirname "$0")"
PY="${PYTHON:-}"
if [ -z "$PY" ]; then
  for c in python3 python py; do   # on Windows "python3" may be the Microsoft Store stub, which fails this test
    if "$c" -c 'import sys; sys.exit(sys.version_info < (3, 8))' >/dev/null 2>&1; then PY="$c"; break; fi
  done
fi
[ -n "$PY" ] || { echo "Python 3.8+ not found (set PYTHON=...)"; exit 1; }
exec "$PY" release.py --verbose "$@"
