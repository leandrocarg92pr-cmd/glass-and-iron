#!/usr/bin/env python3
"""Build Glass & Iron and run its checks, on Linux, macOS or Windows.

    python release.py [static|ui|engine|full|changed] [--jobs N] [--verbose] [--allow-skips]

    static    build, user folder, node --check of every part, lint of the built bundle for undefined names,
              frontend baseline (legacy engines). About a minute. Any edit.
    ui        static + the smoke set (boot, classic, fresh, ro, notice, libnames and a few fast checks)   UI edits
    engine    static + the engine scripts and the checks that compare the engines (ngspice, Node)       engine edits
    full      everything (default): every check*.py, the extra tests, the Spanish scan                  before publishing
    changed   static + the checks that the files changed against origin/main affect (tests/map.json)
    quick     alias of ui

Exit code 0 only when nothing failed. "ALL GREEN": everything ran and passed. "GREEN WITH SKIPS (n)": n steps could
not run (ngspice, Node or frontend/node_modules missing); full treats a skip as a failure unless --allow-skips.
Every run prints the 10 slowest steps and writes fr/timings.json. Publishing is done by Claude (see CLAUDE.md)."""
import glob, json, os, re, shutil, subprocess, sys, time
from txpaths import ROOT, FR, fr, NGSPICE

# a step also fails on a line starting with FAIL or PAGEERR, a traceback, a page error, or a non-empty
# "errs [...]" / "errors [...]" list (boot, classic, libnames print their page errors that way)
BAD = re.compile(r'^\s*(FAIL|PAGEERR)|^(errs|errors) \[[^\]]|Traceback|pageerror:', re.M)
LIMIT = 300                      # per-step time limit, as in the old ship.sh
SLOW = {'saved.py': 900, 'harvest.py': 900}   # saved.py boots ~145 browser contexts; harvest ~550 s alone on Windows
ENGLISH = re.compile(r'\b(the|and|of|with|to|for|is|from|this|that|your)\b')
LEVELS = ('static', 'ui', 'engine', 'full', 'changed')

EXTRA = ['ro.py', 'boot.py', 'classic.py', 'fresh.py', 'libnames.py', 'saved.py', 'notice.py']   # the old quick list
UI_SMOKE = ['boot.py', 'classic.py', 'fresh.py', 'ro.py', 'notice.py', 'libnames.py']
UI_CHECKS = ['check6.py', 'check17.py', 'check12.py', 'check25.py', 'check15.py']   # fast checks covering the most UI parts (tests/map.json)
ENGINE_NODE = ['test.js', 'tests/extra/eng.js', 'tests/extra/drv.js']   # regr.js needs a hand-made tube.bak.js: not run
ENGINE_CHECKS = ['check41.py', 'check5.py', 'check31.py', 'check33.py', 'check38.py', 'check39.py', 'check42.py', 'check43.py', 'check44.py']
NEEDS = {'check5.py': ['node'], 'check41.py': ['node'], 'check42.py': ['node'], 'check43.py': ['node'],
         'check31.py': ['ngspice'], 'check33.py': ['node', 'ngspice'], 'check39.py': ['node', 'ngspice']}

args = sys.argv[1:]
verbose = '--verbose' in args or '-v' in args
allow_skips = '--allow-skips' in args
jobs = 1
if '--jobs' in args:
    i = args.index('--jobs'); jobs = max(1, int(args[i + 1])); del args[i:i + 2]
pos = [a for a in args if not a.startswith('-')]
level = 'full'
for a in pos:
    if a == 'quick': level = 'ui'
    elif a in LEVELS: level = a
    else: sys.exit('unknown level %r (static, ui, engine, full, changed)' % a)
os.chdir(ROOT)
env = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8')   # checks read UTF-8 files with open() defaults
results, timings = [], []                                            # results: (name, 'ok' | 'fail' | 'skip')

def have(tool):
    if tool == 'node': return shutil.which('node') is not None
    if tool == 'ngspice': return bool(shutil.which(NGSPICE)) or os.path.isfile(NGSPICE)
    if tool == 'frontend': return os.path.isdir(os.path.join('frontend', 'node_modules', 'vitest'))
    return True

def say(line):
    if verbose: print(line, flush=True)

def record(name, state, detail='', lines=5):
    results.append((name, state))
    if state == 'fail':
        print('FAIL ' + name, flush=True)
        for l in detail.rstrip().splitlines()[-lines:]: print('     ' + l, flush=True)
    elif state == 'skip': print('SKIP ' + name + (': ' + detail if detail else ''), flush=True)
    else: say('ok   ' + name)

def sh(cmd, timeout=LIMIT, cwd=None, extra_env=None):
    """Run a command; returns (exit code, output, seconds). A timeout counts as a failure (124)."""
    t = time.time()
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout,
                           env=dict(env, **(extra_env or {})), cwd=cwd)
        rc, out = p.returncode, (p.stdout or '') + (p.stderr or '')
    except subprocess.TimeoutExpired as e:
        out = e.stdout.decode('utf-8', 'replace') if isinstance(e.stdout, bytes) else (e.stdout or '')
        rc, out = 124, out + '\ntimed out after %d s' % timeout
    except FileNotFoundError as e:
        rc, out = 127, str(e)
    return rc, out, time.time() - t

def timed(name, rc, secs):
    timings.append({'name': name, 'seconds': round(secs, 2), 'exit': rc})

def step(name, cmd, timeout=LIMIT, needs=(), cwd=None, extra_env=None, judge=None):
    """One step: skip if a tool is missing, else run and judge (exit code and the failure pattern by default)."""
    missing = [t for t in needs if not have(t)]
    if missing:
        what = {'frontend': 'frontend/node_modules (run pnpm install in frontend)'}.get(missing[0], missing[0])
        return record(name, 'skip', '%s not found' % what)
    rc, out, secs = sh(cmd, timeout, cwd, extra_env); timed(name, rc, secs)
    if judge: good, detail = judge(rc, out)
    else: good, detail = rc == 0 and not BAD.search(out), out
    record(name, 'ok' if good else 'fail', detail)

def py_step(rel):
    name = os.path.basename(rel)
    step(name, [sys.executable, rel], timeout=SLOW.get(name, LIMIT), needs=NEEDS.get(name, ()))

def node_step(rel):
    step(os.path.basename(rel), ['node', rel], needs=['node'])

# ---------------------------------------------------------------- static
def parts():
    """The files build.py splices into index.html, read from build.py itself."""
    return re.findall(r"\('/\*[A-Z0-9]+\*/',\s*'([\w.]+)'\)", open('build.py', encoding='utf-8').read())

def node_check():
    if not have('node'): return record('node --check', 'skip', 'node not found')
    bad, t = [], time.time()
    for f in parts():
        rc, out, _ = sh(['node', '--check', f])
        if rc: bad.append(f + ': ' + out.strip().splitlines()[-1] if out.strip() else f)
    timed('node --check', len(bad), time.time() - t)
    record('node --check (%d parts)' % len(parts()), 'fail' if bad else 'ok', '\n'.join(bad))

def lint():
    eslint = os.path.join(ROOT, 'frontend', 'node_modules', 'eslint', 'bin', 'eslint.js')
    g = sorted(glob.glob(os.path.join(ROOT, 'frontend', 'node_modules', '.pnpm', 'globals@*', 'node_modules', 'globals', 'index.js')))
    if not (os.path.isfile(eslint) and g): return record('lint (run pnpm install in frontend)', 'skip')
    if not have('node'): return record('lint', 'skip', 'node not found')
    d = FR / 'lint'; d.mkdir(parents=True, exist_ok=True)
    s = open('index.html', encoding='utf-8').read()
    blocks = [m.group(2) for m in re.finditer(r'<script(\s[^>]*)?>(.*?)</script>', s, re.S) if not (m.group(1) or '').strip()]
    (d / 'bundle.js').write_text('\n;\n'.join(blocks), encoding='utf-8')
    shutil.copyfile(os.path.join('tests', 'lint', 'eslint.config.mjs'), d / 'eslint.config.mjs')
    step('lint (no-undef, built bundle)', ['node', eslint, 'bundle.js'], cwd=str(d), extra_env={'GI_GLOBALS': g[-1]})

def baseline():
    vitest = os.path.join('node_modules', 'vitest', 'vitest.mjs')
    step('frontend baseline (legacy)', ['node', vitest, 'run', 'tests/baseline', '-t', 'legacy'], cwd='frontend',
         needs=['node', 'frontend'], judge=lambda rc, out: (rc == 0, out))

def harvest():
    if os.path.exists(fr('h/miss.json')): os.remove(fr('h/miss.json'))   # never judge a stale result
    rc, out, secs = sh([sys.executable, os.path.join('tests', 'extra', 'harvest.py')], timeout=SLOW['harvest.py'])
    timed('harvest.py', rc, secs)
    miss = fr('h/miss.json')
    if not os.path.exists(miss): return record('Spanish scan (harvest produced no miss.json)', 'fail', out)
    left = [k for k in json.load(open(miss, encoding='utf-8')) if ENGLISH.search(k)]
    if left: record('Spanish scan: %d untranslated strings' % len(left), 'fail', '\n'.join(k[:120] for k in left[:15]), lines=15)
    else: record('Spanish scan (no English left in Spanish mode)', 'ok')

def summary():
    bad = [n for n, st in results if st == 'fail']
    skipped = [n for n, st in results if st == 'skip']
    if level == 'full' and skipped and not allow_skips: bad += ['%s (skipped: full needs every tool; --allow-skips)' % n for n in skipped]
    passed = sum(1 for _, st in results if st == 'ok')
    print()
    slow = sorted(timings, key=lambda t: -t['seconds'])[:10]
    if slow: print('slowest: ' + ', '.join('%s %.0f s' % (t['name'], t['seconds']) for t in slow))
    json.dump(sorted(timings, key=lambda t: t['name']), open(fr('timings.json'), 'w', encoding='utf-8'), indent=1)
    print('%d passed, %d failed, %d skipped (%s run, %.0f s)' % (passed, len(bad), len(skipped), level, time.time() - t0))
    if bad: print('failed: ' + ', '.join(bad))
    print('SOMETHING FAILED' if bad else 'GREEN WITH SKIPS (%d)' % len(skipped) if skipped else 'ALL GREEN')
    sys.exit(1 if bad else 0)

t0 = time.time()
(FR / 'h').mkdir(parents=True, exist_ok=True)
shutil.copyfile(os.path.join('tests', 'extra', 'pp.json'), fr('pp.json'))

say('== build')
rc, out, secs = sh([sys.executable, 'build.py']); timed('build', rc, secs)
if rc != 0: record('build', 'fail', out); summary()
record('build', 'ok'); say('   index.html %d bytes' % os.path.getsize('index.html'))
rc, out, secs = sh([sys.executable, 'make_user_folder.py'], timeout=600); timed('user folder', rc, secs)
if rc != 0: record('user folder', 'fail', out); summary()
record('user folder', 'ok')

say('== static')
node_check(); lint(); baseline()

if level == 'ui':
    say('== ui smoke set')
    for t in UI_SMOKE: py_step(os.path.join('tests', 'extra', t))
    for f in UI_CHECKS: py_step(f)
elif level == 'engine':
    say('== engine')
    for f in ENGINE_NODE: node_step(f)
    for f in ENGINE_CHECKS: py_step(f)
elif level == 'full':
    say('== extra tests')
    for t in EXTRA: py_step(os.path.join('tests', 'extra', t))
    say('== check suite')
    for f in sorted(glob.glob('check*.py')): py_step(f)        # sorted like the old ship.sh glob (C locale)
    say('== Spanish scan')
    harvest()

summary()
