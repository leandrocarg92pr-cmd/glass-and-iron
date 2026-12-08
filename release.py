#!/usr/bin/env python3
"""Build Glass & Iron and run its checks, on Linux, macOS or Windows.

    python release.py [static|ui|engine|full|changed] [--jobs N] [--verbose] [--allow-skips] [--dry-run] [--explain] [--parts] [--no-cache]
    python release.py --update-golden [names]   rewrite the golden outputs (tests/golden.py) and print their diff

    static    build, user folder, node --check of every part, lint of the built bundle for undefined names,
              frontend baseline (legacy engines). About a minute. Any edit.
    ui        static + the smoke set (boot, classic, fresh, ro, notice, libnames and a few fast checks)   UI edits
    engine    static + the engine scripts and the checks that compare the engines (ngspice, Node)       engine edits
    full      everything (default): every check*.py, the extra tests, the Spanish scan                  before publishing
    changed   static + the checks that the files changed against origin/main affect (tests/map.json)
    quick     alias of ui

Exit code 0 only when nothing failed. "ALL GREEN": everything ran and passed. "GREEN WITH SKIPS (n)": n steps could
not run (ngspice, Node or frontend/node_modules missing); full treats a skip as a failure unless --allow-skips.
Every run prints the 10 slowest steps and writes fr/timings.json. Publishing is done by Claude (see CLAUDE.md).

--jobs N runs N steps at once (default: the smaller of 3 and the number of CPUs). Build and user folder run first and
alone; then harvest and saved.py start, then the rest longest first, by the last fr/timings.json. Each Chromium needs
300-500 MB: use --jobs 1 or 2 on a machine with little memory. Each step prints as it finishes; the summary is sorted.
harvest and saved.py run as three pieces each (tests/shards.py). ngspice results are cached by netlist (tests/ngcache.py);
--no-cache runs every ngspice again. python bg.py runs full and mkmap in the background on a separate copy."""
import concurrent.futures as cf, glob, json, os, re, shutil, subprocess, sys, threading, time
from txpaths import ROOT, FR, fr, NGSPICE
sys.path.insert(0, os.path.join(ROOT, "tests")); import fplan     # function-level `changed` (task 011)
import golden                                                     # golden outputs of the print-only checks (task 012)
from shards import SHARDS
for _s in (sys.stdout, sys.stderr): _s.reconfigure(encoding='utf-8', errors='replace')   # µ, Ω in details and diffs

# a step also fails on a line starting with FAIL or PAGEERR, a traceback, a page error, or a non-empty
# "errs [...]" / "errors [...]" list (boot, classic, libnames print their page errors that way)
BAD = re.compile(r'^\s*(FAIL|PAGEERR)|^(errs|errors) \[[^\]]|Traceback|pageerror:', re.M)
LIMIT = 300                      # per-step time limit, as in the old ship.sh
SLOW = {'saved.py': 900, 'harvest.py': 900,   # saved.py boots ~145 browser contexts; harvest ~550 s alone on Windows
        'check30.py': 600, 'check42.py': 600, 'check43.py': 600, 'check44.py': 600,   # 150-220 s alone; over 300 s with --jobs 4 on 4 CPUs
        'check45.py': 900}   # ~290 s alone on Windows (170 s of it ngspice on 2 threads); 606 s with --jobs 4 on 4 CPUs
ENGLISH = re.compile(r'\b(the|and|of|with|to|for|is|from|this|that|your)\b')
LEVELS = ('static', 'ui', 'engine', 'full', 'changed')

EXTRA = ['ro.py', 'boot.py', 'classic.py', 'fresh.py', 'libnames.py', 'saved.py', 'notice.py']   # the old quick list
UI_SMOKE = ['boot.py', 'classic.py', 'fresh.py', 'ro.py', 'notice.py', 'libnames.py']
UI_CHECKS = ['check8.py', 'check9.py', 'check10.py', 'check15.py', 'check26.py']   # 18-22 s each, 9-11 parts each in tests/map.json
ENGINE_NODE = ['test.js', 'tests/extra/eng.js', 'tests/extra/drv.js']   # regr.js needs a hand-made tube.bak.js: not run
ENGINE_CHECKS = ['check41.py', 'check5.py', 'check31.py', 'check33.py', 'check38.py', 'check39.py', 'check42.py', 'check43.py', 'check44.py']
NEEDS = {'check5.py': ['node'], 'check41.py': ['node'], 'check42.py': ['node'], 'check43.py': ['node'],
         'check31.py': ['ngspice'], 'check33.py': ['node', 'ngspice'], 'check39.py': ['node', 'ngspice']}

args = sys.argv[1:]
verbose = '--verbose' in args or '-v' in args
allow_skips = '--allow-skips' in args
explain = '--explain' in args          # changed: per hunk, the function and the checks it picks
parts_only = '--parts' in args         # changed: the part-level rule only (tests/map.json), as before task 011
jobs = min(3, os.cpu_count() or 1)
if '--no-cache' in args: os.environ['GI_NGCACHE'] = '0'   # before env is copied below
update_golden = None                   # --update-golden [names]: the scripts whose golden output to rewrite
if '--update-golden' in args:
    i = args.index('--update-golden'); j = i + 1
    while j < len(args) and not args[j].startswith('-'): j += 1
    update_golden = [os.path.basename(a) for a in args[i + 1:j]] or list(golden.SCOPE); del args[i:j]
    update_golden = [n if n.endswith('.py') else n + '.py' for n in update_golden]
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
LOCK = threading.Lock()                                              # steps finish in parallel: one at a time prints

def have(tool):
    if tool == 'node': return shutil.which('node') is not None
    if tool == 'ngspice': return bool(shutil.which(NGSPICE)) or os.path.isfile(NGSPICE)
    if tool == 'frontend': return os.path.isdir(os.path.join('frontend', 'node_modules', 'vitest'))
    return True

def say(line):
    if verbose: print(line, flush=True)

def record(name, state, detail='', lines=5, secs=None):
    with LOCK:
        results.append((name, state))
        took = '' if secs is None else '  (%.0f s)' % secs
        if state == 'fail':
            print('FAIL ' + name + took, flush=True)
            for l in detail.rstrip().splitlines()[-lines:]: print('     ' + l, flush=True)
        elif state == 'skip': print('SKIP ' + name + (': ' + detail if detail else ''), flush=True)
        else: print('ok   ' + name + took, flush=True)

def sh(cmd, timeout=LIMIT, cwd=None, extra_env=None, stdout=False):
    """Run a command; returns (exit code, output, seconds), and stdout alone as a fourth item if asked.
    A timeout counts as a failure (124)."""
    t, so = time.time(), ''
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout,
                           env=dict(env, **(extra_env or {})), cwd=cwd)
        rc, so, out = p.returncode, p.stdout or '', (p.stdout or '') + (p.stderr or '')
    except subprocess.TimeoutExpired as e:
        out = e.stdout.decode('utf-8', 'replace') if isinstance(e.stdout, bytes) else (e.stdout or '')
        rc, out = 124, out + '\ntimed out after %d s' % timeout
    except FileNotFoundError as e:
        rc, out = 127, str(e)
    return (rc, out, time.time() - t, so) if stdout else (rc, out, time.time() - t)

def timed(name, rc, secs):
    with LOCK: timings.append({'name': name, 'seconds': round(secs, 2), 'exit': rc})

def step(name, cmd, timeout=LIMIT, needs=(), cwd=None, extra_env=None, judge=None):
    """One step: skip if a tool is missing, else run and judge (exit code and the failure pattern by default)."""
    missing = [t for t in needs if not have(t)]
    if missing:
        what = {'frontend': 'frontend/node_modules (run pnpm install in frontend)'}.get(missing[0], missing[0])
        return record(name, 'skip', '%s not found' % what)
    rc, out, secs, so = sh(cmd, timeout, cwd, extra_env, stdout=True); timed(name, rc, secs)
    if judge: good, detail = judge(rc, out, so) if getattr(judge, 'lines', 0) else judge(rc, out)
    else: good, detail = rc == 0 and not BAD.search(out), out
    record(name, 'ok' if good else 'fail', detail, lines=getattr(judge, 'lines', 5), secs=secs)

def py_step(rel):
    name = os.path.basename(rel)
    step(name, [sys.executable, rel], timeout=SLOW.get(name, LIMIT), needs=NEEDS.get(name, ()),
         judge=golden.judge(name, BAD) if name in golden.SCOPE else None)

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
    record('node --check (%d parts)' % len(parts()), 'fail' if bad else 'ok', '\n'.join(bad), secs=time.time() - t)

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

def harvest(part, args):
    miss, scan = fr('h/miss_%s.json' % part), 'Spanish scan %s' % part
    if os.path.exists(miss): os.remove(miss)                              # never judge a stale result
    rc, out, secs = sh([sys.executable, os.path.join('tests', 'extra', 'harvest.py'), *args], timeout=SLOW['harvest.py'])
    timed('harvest.py ' + part, rc, secs)
    if not os.path.exists(miss): return record(scan + ' (harvest produced no result)', 'fail', out, secs=secs)
    left = [k for k in json.load(open(miss, encoding='utf-8')) if ENGLISH.search(k)]
    if left: record(scan + ': %d untranslated strings' % len(left), 'fail', '\n'.join(k[:120] for k in left[:15]), lines=15, secs=secs)
    else: record(scan + ' (no English left in Spanish mode)', 'ok', secs=secs)

def summary():
    bad = [n for n, st in results if st == 'fail']
    skipped = [n for n, st in results if st == 'skip']
    if level == 'full' and skipped and not allow_skips: bad += ['%s (skipped: full needs every tool; --allow-skips)' % n for n in skipped]
    passed = sum(1 for _, st in results if st == 'ok')
    print('\n' + '\n'.join('%-4s %s' % (st, n) for n, st in sorted(results, key=lambda x: x[0].lower())))
    print()
    slow = sorted(timings, key=lambda t: -t['seconds'])[:10]
    if slow: print('slowest: ' + ', '.join('%s %.0f s' % (t['name'], t['seconds']) for t in slow))
    json.dump(sorted(timings, key=lambda t: t['name']), open(fr('timings.json'), 'w', encoding='utf-8'), indent=1)
    print('%d passed, %d failed, %d skipped (%s run, --jobs %d, %.0f s)' % (passed, len(bad), len(skipped), level, jobs, time.time() - t0))
    if bad: print('failed: ' + ', '.join(bad))
    print('SOMETHING FAILED' if bad else 'GREEN WITH SKIPS (%d)' % len(skipped) if skipped else 'ALL GREEN')
    sys.exit(1 if bad else 0)


def ex(t): return os.path.join('tests', 'extra', t)

def suite_steps():
    """The full run in its usual order: extra tests, every check (C-locale sorted, like the old ship.sh), Spanish scan."""
    return [('py', ex(t)) for t in EXTRA] + [('py', f) for f in sorted(glob.glob('check*.py'))] + [('harvest', None)]

# ---------------------------------------------------------------- changed
TEXTLESS = {'engine.js', 'tube.js', 'wolpert.js', 'test.js'}          # parts with no user-visible text
SAVED_PARTS = {'ui.js', 'libui.js', 'templates.js', 'shell.html'}
FULL_FILES = {'release.py', 'tests/fplan.py', 'build.py', 'txpaths.py', 'tests/serve.py', 'tests/wait.py', 'tests/ngcache.py', 'tests/shards.py', 'make_user_folder.py'}
STATIC_ONLY = re.compile(r'^(docs/|tasks/|frontend/|userdocs/|user-folder/|tests/lint/|tests/cov/|tests/mkmap\.py$|tests/map\.json$|tests/fmap\.json$|index\.html$|ship\.sh$|bg\.py$|\.gitignore$)|\.md$')
ENGINE_FILES = {'engine.js', 'tube.js', 'wolpert.js', 'test.js', 'tests/extra/eng.js', 'tests/extra/drv.js', 'tests/extra/regr.js'}
NODE_HELPERS = {'tests/extra/pre.js': 'check33.py', 'tests/extra/kdrv.js': 'check39.py', 'tests/extra/pp.json': 'harvest'}

def changed_files(print=print):
    git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True, encoding='utf-8').stdout.splitlines()
    files = [f for f in git('diff', '--name-only', 'origin/main') if f]
    new = [f for f in git('ls-files', '--others', '--exclude-standard') if f]
    files += [f for f in new if f.endswith(('.js', '.py', '.html', '.json'))]
    for f in new:
        if f not in files: print('     (untracked, not considered: %s)' % f)
    return sorted(set(files))

def changed_plan(parts_mode=False, say_=print):
    """Steps for the files changed against origin/main (and the working tree), each with its reasons; None = full.
    parts_mode: the part-level rule for every part (--parts); otherwise tests/fmap.json picks checks per function."""
    print = say_
    parts = set(re.findall(r"\('/\*[A-Z0-9]+\*/',\s*'([\w.]+)'\)", open('build.py', encoding='utf-8').read())) | {'shell.html'}
    mp = json.load(open(os.path.join('tests', 'map.json'), encoding='utf-8'))['checks'] if os.path.exists(os.path.join('tests', 'map.json')) else {}
    fmp = os.path.join('tests', 'fmap.json')
    fm = None if parts_mode or not os.path.exists(fmp) else fplan.Map(json.load(open(fmp, encoding='utf-8')))
    suite = {os.path.basename(f): (k, f) for k, f in suite_steps() if f} | {'harvest': ('harvest', None)}
    why, files = {}, changed_files(print)
    add = lambda name, reason: why.setdefault(name, []).append(reason)
    print('changed: ' + (', '.join(files) or 'nothing'))
    ui_level = UI_SMOKE + UI_CHECKS
    shown = re.compile(r'top-level|start-up|NOT COVERED|part-level|changed since')
    for f in files:
        b = os.path.basename(f)
        if f in FULL_FILES or f.startswith('tests/golden'): print('     %s: harness file, full run' % f); return None
        if STATIC_ONLY.search(f): continue
        if f in parts:
            sel = fm and fplan.select(f, fm, mp, ui_level, UI_SMOKE, TEXTLESS, SAVED_PARTS,
                                      explain=lambda l: (explain or shown.search(l)) and print(l))
            if sel is not None and fm:
                for n, r in sel: add(n, r)
            else:
                for n, e in mp.items():
                    if f in e['parts']: add(n, f)
                if fm:                                  # top-level code runs in every check that loads the page
                    for n in fplan.page_checks(fm.fm): add(n, f + ' (loads the page)')
                if f not in TEXTLESS: add('harvest', f + ' has user-visible text')
                if f in SAVED_PARTS: add('saved.py', f + ' (saved sessions)')
            if f in ENGINE_FILES:
                for n in ENGINE_NODE + ENGINE_CHECKS: add(os.path.basename(n), f + ' (engine level)')
            continue
        if f in ENGINE_FILES:
            for n in ENGINE_NODE + ENGINE_CHECKS: add(os.path.basename(n), f + ' (engine level)')
            continue
        if f in NODE_HELPERS: add(NODE_HELPERS[f], f); continue
        if b in suite and (f == b or f == ex(b).replace(os.sep, '/')): add(b, 'the script itself'); continue
        if f.startswith('tests/extra/'): continue                      # a helper script outside the suite
        print('     %s: unknown file type, full run' % f); return None
    missing = sorted(set(suite) - set(mp) - {'harvest'})
    for n in missing: add(n, 'not in tests/map.json (run python tests/mkmap.py)')
    order = [os.path.basename(n) for n in ENGINE_NODE] + [os.path.basename(f) for k, f in suite_steps() if f] + ['harvest']
    plan = []
    for n in order:
        if n not in why: continue
        print('     %-12s %s' % (n, '; '.join(dict.fromkeys(why.pop(n)))))
        if n.endswith('.js'): plan.append(('node', next(x for x in ENGINE_NODE if os.path.basename(x) == n)))
        else: plan.append(suite[n])
    return plan

if level == 'ui':
    plan = [('py', ex(t)) for t in UI_SMOKE] + [('py', f) for f in UI_CHECKS]
elif level == 'engine':
    plan = [('node', f) for f in ENGINE_NODE] + [('py', f) for f in ENGINE_CHECKS]
elif level == 'changed':
    plan = changed_plan(parts_only)
    if plan is None: level, plan = 'full', suite_steps()
    elif explain and not parts_only:
        m = changed_plan(True, lambda *a: None)
        print('function-level %d steps, part-level would be %s' % (len(plan), 'full' if m is None else len(m)))
elif level == 'full':
    plan = suite_steps()
else:
    plan = []

if update_golden is not None:
    out_of_scope = [n for n in update_golden if n not in golden.SCOPE]
    if out_of_scope: sys.exit('not in golden.SCOPE (tests/golden.py): ' + ', '.join(out_of_scope))
    level, plan = 'update-golden', [('py', ex(n) if n in golden.EXTRAS else n) for n in update_golden]

if '--dry-run' in sys.argv:
    tag = lambda t: os.path.basename(t) + (' golden' if os.path.basename(t) in golden.SCOPE else '')
    print('%s: %d steps after static: %s' % (level, len(plan), ', '.join(tag(t) if t else 'Spanish scan' for _, t in plan) or 'none'))
    sys.exit(0)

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

if update_golden is not None:                      # run the scripts, rewrite their goldens, print the diffs; no checks
    def regold(kind, rel):
        name = os.path.basename(rel)
        rc, out, secs, so = sh([sys.executable, rel], timeout=SLOW.get(name, LIMIT), stdout=True); timed(name, rc, secs)
        if rc != 0 or BAD.search(out): return record(name, 'fail', out + '\n(golden not written)', secs=secs)
        d = golden.update(name, so)
        with LOCK: print(d or '     %s: golden unchanged' % name, flush=True)
        record(name, 'ok', secs=secs)
    with cf.ThreadPoolExecutor(jobs) as pool:
        for f in cf.as_completed([pool.submit(regold, *w) for w in plan]):
            if f.exception(): record('internal error', 'fail', repr(f.exception()))
    summary()

# ---------------------------------------------------------------- the pool
def last_times():
    try: return {t['name']: t['seconds'] for t in json.load(open(fr('timings.json'), encoding='utf-8'))}
    except (OSError, ValueError): return {}

def run(kind, target):
    if kind == 'py': py_step(target)
    elif kind == 'node': node_step(target)
    elif kind == 'harvest': harvest(*target)
    elif kind == 'shard':
        script, label, extra = target
        name = '%s %s' % (os.path.basename(script), label)
        step(name, [sys.executable, script, *extra], timeout=SLOW.get(os.path.basename(script), LIMIT))
    else: target()

def tname(kind, target):
    if kind == 'shard': return '%s %s' % (os.path.basename(target[0]), target[1])
    return 'harvest.py ' + target[0] if kind == 'harvest' else target.__name__ if kind == 'fn' else os.path.basename(target)

def split(kind, target):
    """harvest and saved.py become their pieces; every other step stays one."""
    if kind == 'harvest': return [('harvest', s) for s in SHARDS['harvest.py']]
    name = os.path.basename(target) if kind == 'py' else None
    if name in SHARDS and name not in golden.SCOPE: return [('shard', (target, *s)) for s in SHARDS[name]]
    return [(kind, target)]

work = [('fn', node_check), ('fn', lint), ('fn', baseline)] + [w for p in plan for w in split(*p)]
past = last_times()
first = {'harvest.py': 0, 'saved.py': 1}                     # the long pieces start first, whatever the last run says
work.sort(key=lambda w: (first.get(tname(*w).split()[0], 2), -past.get(tname(*w), 0)))
say('== static + %s: %d steps, %d at a time' % (level, len(work), jobs))
with cf.ThreadPoolExecutor(jobs) as pool:
    for f in cf.as_completed([pool.submit(run, *w) for w in work]):
        if f.exception(): record('internal error', 'fail', repr(f.exception()))

summary()
