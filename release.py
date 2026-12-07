#!/usr/bin/env python3
"""Build Glass & Iron and run every check, on Linux, macOS or Windows.

    python release.py              full run; prints only failures and a final summary
    python release.py quick        build + the fast extra tests only
    python release.py --verbose    also print a line for every passing step (what ./ship.sh shows)

Exit code 0 and "ALL GREEN" only when everything passed. Publishing is done by Claude (see CLAUDE.md)."""
import glob, json, os, re, shutil, subprocess, sys, time
from txpaths import ROOT, FR, fr

QUICK = ['ro.py', 'boot.py', 'classic.py', 'fresh.py', 'libnames.py', 'saved.py', 'notice.py']
BAD = re.compile(r'^\s*(FAIL|PAGEERR)|Traceback|pageerror:', re.M)   # a run also fails on a FAIL or PAGEERR line, a traceback or a page error
LIMIT = 300                      # per-test time limit, as in the old ship.sh
SLOW = {'saved.py': 900}         # saved.py boots ~145 browser contexts: ~420 s on Windows
ENGLISH = re.compile(r'\b(the|and|of|with|to|for|is|from|this|that|your)\b')

args = sys.argv[1:]
quick, verbose = 'quick' in args, ('--verbose' in args or '-v' in args)
os.chdir(ROOT)
env = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8')   # checks read UTF-8 files with open() defaults
results = []                                                         # (name, ok)

def say(line):
    if verbose: print(line, flush=True)

def fail(name, detail='', lines=5):
    results.append((name, False))
    print('FAIL ' + name, flush=True)
    for l in detail.rstrip().splitlines()[-lines:]: print('     ' + l, flush=True)

def ok(name):
    results.append((name, True)); say('ok   ' + name)

def py(script, *a, timeout=LIMIT):
    """Run a Python script; returns (exit code, output). A timeout counts as a failure."""
    try:
        p = subprocess.run([sys.executable, script, *a], capture_output=True, text=True, encoding='utf-8',
                           errors='replace', timeout=timeout, env=env)
        return p.returncode, (p.stdout or '') + (p.stderr or '')
    except subprocess.TimeoutExpired as e:
        out = e.stdout.decode('utf-8', 'replace') if isinstance(e.stdout, bytes) else (e.stdout or '')
        return 124, out + '\ntimed out after %d s' % timeout

def run(name, script):
    rc, out = py(script, timeout=SLOW.get(name, LIMIT))
    if rc != 0 or BAD.search(out): fail(name, out)
    else: ok(name)

def summary():
    bad = [n for n, good in results if not good]
    print()
    print('%d passed, %d failed (%s run, %.0f s)' % (len(results) - len(bad), len(bad), 'quick' if quick else 'full', time.time() - t0))
    if bad: print('failed: ' + ', '.join(bad))
    print('ALL GREEN' if not bad else 'SOMETHING FAILED')
    sys.exit(1 if bad else 0)

t0 = time.time()
(FR / 'h').mkdir(parents=True, exist_ok=True)
shutil.copyfile(os.path.join('tests', 'extra', 'pp.json'), fr('pp.json'))

say('== build')
rc, out = py('build.py')
if rc != 0: fail('build', out); summary()
ok('build'); say('   index.html %d bytes' % os.path.getsize('index.html'))
rc, out = py('make_user_folder.py', timeout=600)
if rc != 0: fail('user folder', out); summary()
ok('user folder')

say('== extra tests')
for t in QUICK: run(t, os.path.join('tests', 'extra', t))

if not quick:
    say('== check suite')
    for f in sorted(glob.glob('check*.py')): run(f, f)        # sorted like the old ship.sh glob (C locale)
    say('== Spanish scan')
    miss = fr('h/miss.json')
    if os.path.exists(miss): os.remove(miss)                 # never judge a stale result
    rc, out = py(os.path.join('tests', 'extra', 'harvest.py'), timeout=900)   # ~550 s alone on Windows, over 600 s late in a full run
    if not os.path.exists(miss):
        fail('Spanish scan (harvest produced no miss.json)', out)
    else:
        left = [k for k in json.load(open(miss, encoding='utf-8')) if ENGLISH.search(k)]
        if left: fail('Spanish scan: %d untranslated strings' % len(left), '\n'.join(k[:120] for k in left[:15]), lines=15)
        else: ok('Spanish scan (no English left in Spanish mode)')

summary()
