#!/usr/bin/env python3
"""Which source parts, and which functions, each check executes: writes tests/map.json and tests/fmap.json,
read by `python release.py changed`.

    python tests/mkmap.py [--jobs N] [name ...]     run when a check is added or changes what it covers,
                                                    and after large edits (the function map ages by diff size)
    python tests/mkmap.py --selftest                check the function extents against the source text

Each check runs once with Chromium's precise JS coverage on (tests/cov/sitecustomize.py, enabled through
PYTHONPATH and GI_COVERAGE, so the checks need no edits). Every function V8 reports is mapped back to its part and
lines by replaying build.py's splice (tests/cov/provenance.py).
map.json: a part counts for a check only if at least one of its functions ran that a bare start-up does not run
(two plain page loads, with and without the test layout flag, are subtracted).
fmap.json: per part the git blob the lines refer to, the function extents [startLine, endLine, name], the
start-up ("universal") functions, and per check the other functions it ran.
Checks that run the engines in Node (check5, 33, 39, 41, 42, 43) also list the parts named in their source or
their Node scripts; the engines are loaded through new Function/eval there, so V8 coverage cannot name the file:
those parts stay part-level (fmap.json "_node").
A check with no coverage at all is an error: the maps must name every check. With names, only those are rerun and
merged into the existing maps. fmap.json is written only when every part equals HEAD (commit first)."""
import concurrent.futures as cf, datetime, glob, json, os, random, re, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cov'))
from txpaths import ROOT, APP, FR, fr
from shards import SHARDS

os.chdir(ROOT)
COV = FR / 'cov'; COV.mkdir(parents=True, exist_ok=True)
OUT = os.path.join('tests', 'map.json')
FOUT = os.path.join('tests', 'fmap.json')
PARTS = re.findall(r"\('/\*[A-Z0-9]+\*/',\s*'([\w.]+)'\)", open('build.py', encoding='utf-8').read()) + ['shell.html']
EXTRA = ['ro.py', 'boot.py', 'classic.py', 'fresh.py', 'libnames.py', 'saved.py', 'notice.py', 'harvest.py']
SLOW = {'saved.py': 1500, 'harvest.py': 1500}   # coverage slows the page down; limits are twice release.py's

def suite():
    return {os.path.basename(f): f for f in sorted(glob.glob('check*.py'))} | {t: os.path.join('tests', 'extra', t) for t in EXTRA}

BARE = '''import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for flag in (False, True):
            pg = await b.new_page(viewport={'width': 1500, 'height': 1100})
            if flag: await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
            await pg.goto(%r); await pg.wait_for_timeout(2500); await pg.close()
        await b.close()
asyncio.run(main())
''' % APP

def git(*a):
    return subprocess.run(['git', *a], capture_output=True, text=True, encoding='utf-8').stdout.strip()

def blobs():
    """{part: blob id at HEAD}, or the parts that differ from HEAD (the function lines would have no blob)."""
    dirty = [p for p in PARTS if subprocess.run(['git', 'diff', '--quiet', 'HEAD', '--', p]).returncode]
    return {p: git('rev-parse', 'HEAD:' + p) for p in PARTS}, dirty

def covered(name, script, timeout=600, args=(), label=None):
    out = COV / (name + ('.' + label.replace(' ', '_') if label else '') + '.json')
    if out.exists(): out.unlink()
    env = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8', GI_COVERAGE=str(out),
               PYTHONPATH=os.pathsep.join([os.path.join(ROOT, 'tests', 'cov'), os.environ.get('PYTHONPATH', '')]))
    try:
        p = subprocess.run([sys.executable, script, *args], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout, env=env)
        rc = p.returncode
    except subprocess.TimeoutExpired:
        rc = 124
    data = json.load(open(out, encoding='utf-8')) if out.exists() else None
    return name, rc, data

def merged(results):
    """One coverage result from the pieces of a script: a function ran if any piece ran it."""
    rc = next((r for _, r, _ in results if r == 124), next((r for _, r, _ in results if r), 0))
    if any(d is None for _, _, d in results): return results[0][0], rc or 1, None
    fns = {}
    for _, _, data in results:
        for p, fs in data.items():
            for f in fs:
                e = fns.setdefault((p, f[0], f[1]), list(f)); e[5] = e[5] or f[5]
    out = {}
    for (p, _, _), e in sorted(fns.items()): out.setdefault(p, []).append(e)
    return results[0][0], rc, out

def node_parts(script):
    """Parts a check hands to Node: named in its source or in the tests/extra/*.js it runs."""
    src = open(script, encoding='utf-8').read()
    for js in re.findall(r"tests/extra/(\w+\.js)", src): src += open(os.path.join('tests', 'extra', js), encoding='utf-8').read()
    if "'node'" not in src and '"node"' not in src: return []
    return [p for p in PARTS if p.endswith('.js') and re.search(r"[\\/'\"]" + re.escape(p) + r"['\"]", src)]

def ran_starts(data):
    return {p: {f[0] for f in fs if f[5]} for p, fs in (data or {}).items()}

# ---------------------------------------------------------------- fmap.json
def fkey(f): return (f[2], f[3], f[4])            # startLine, endLine, name

def build_fmap(base, cov, extra, old=None):
    """base: start-up coverage; cov: {check: coverage}; extra: {check: node parts}; old: fmap.json to merge into."""
    ext = {p: set() for p in PARTS}                 # every extent seen anywhere
    def add(data):
        for p, fs in (data or {}).items():
            for f in fs: ext[p].add(fkey(f))
    add(base); [add(d) for d in cov.values()]
    keep = {}
    if old:
        for p, fs in old['functions'].items(): ext[p].update(tuple(f) for f in fs)
        for n, e in old['checks'].items():
            if n not in cov: keep[n] = {p: {tuple(old['functions'][p][i]) for i in ix} for p, ix in e.items() if p != '_node'} | ({'_node': e['_node']} if '_node' in e else {})
    functions = {p: sorted(ext[p]) for p in PARTS if ext[p]}
    index = {p: {f: i for i, f in enumerate(fs)} for p, fs in functions.items()}
    uni = {p: sorted({index[p][fkey(f)] for f in fs if f[5]}) for p, fs in (base or {}).items()}
    if old:                                        # start-up functions of the old map stay start-up functions
        for p, ix in old['universal'].items(): uni[p] = sorted(set(uni.get(p, [])) | {index[p][tuple(old['functions'][p][i])] for i in ix})
    checks = {}
    for n, data in cov.items():
        e = {}
        for p, fs in (data or {}).items():
            ix = sorted({index[p][fkey(f)] for f in fs if f[5]} - set(uni.get(p, [])))
            if ix: e[p] = ix
        if extra.get(n): e['_node'] = extra[n]
        checks[n] = e
    for n, e in keep.items():
        checks[n] = {p: sorted({index[p][f] for f in v} - set(uni.get(p, []))) for p, v in e.items() if p != '_node'} | ({'_node': e['_node']} if '_node' in e else {})
    return functions, {p: v for p, v in uni.items() if v}, dict(sorted(checks.items()))

def write_fmap(bl, functions, uni, checks):
    d = {'generated': datetime.date.today().isoformat(), 'parts': bl, 'functions': functions, 'universal': uni, 'checks': checks}
    s = json.dumps(d, separators=(',', ':'), ensure_ascii=False)
    if len(s) > 1_500_000:                         # store runs of consecutive indices as [a, b]
        for e in checks.values():
            for p, ix in e.items():
                if p == '_node': continue
                runs, i = [], 0
                while i < len(ix):
                    j = i
                    while j + 1 < len(ix) and ix[j + 1] == ix[j] + 1: j += 1
                    runs.append(ix[i] if i == j else [ix[i], ix[j]]); i = j + 1
                e[p] = runs
        s = json.dumps(d, separators=(',', ':'), ensure_ascii=False)
    open(FOUT, 'w', encoding='utf-8', newline='\n').write(s)
    return len(s.encode('utf-8'))

# ---------------------------------------------------------------- self-test
HEAD = re.compile(r"""^\s*(async\b|function\b|get\b|set\b|static\b|\*|\(|[\w$]+\s*=>|[\w$#]+\s*\(|\[[^\]]+\]\s*\(|['"][^'"]*['"]\s*\()""")

def selftest():
    """200 random functions from one coverage run: the text at the mapped start must be a function head."""
    subprocess.run([sys.executable, 'build.py'], check=True, capture_output=True)
    bare = fr('cov/bare.py'); open(bare, 'w', encoding='utf-8').write(BARE)
    _, rc, data = covered('_selftest', os.path.join('tests', 'extra', 'classic.py'))
    if not data: sys.exit('selftest: no coverage (rc %s)' % rc)
    from provenance import Provenance
    pv = Provenance()
    allf = [(p, f) for p, fs in data.items() for f in fs]
    random.seed(11); pick = random.sample(allf, min(200, len(allf)))
    bad, shown = [], 0
    for p, (a, b, la, lb, name, ran) in pick:
        t = pv.text[p]
        head = t[a:a + 60].replace('\n', ' ')
        lines = t.split('\n')
        ok = HEAD.match(t[a:a + 200]) and la <= lb and t[a:b].count('\n') == lb - la
        if not ok: bad.append((p, la, lb, name, head))
        elif shown < 10: print('ok   %-12s %5d-%-5d %-18s %s' % (p, la, lb, name or '(anonymous)', head[:60])); shown += 1
    for x in bad: print('FAIL %-12s %5d-%-5d %-18s %r' % x)
    print('%d functions in %d parts; checked %d, %d failures' % (len(allf), len(data), len(pick), len(bad)))
    sys.exit(1 if bad else 0)

# ---------------------------------------------------------------- main
def main():
    args = sys.argv[1:]; jobs = 3
    if '--selftest' in args: return selftest()
    if '--jobs' in args: i = args.index('--jobs'); jobs = int(args[i + 1]); del args[i:i + 2]
    t0 = time.time()
    bl, dirty = blobs()
    if dirty: sys.exit('parts differ from HEAD: %s. Commit first: fmap.json records function lines by git blob.' % ', '.join(dirty))
    old_f = json.load(open(FOUT, encoding='utf-8')) if args and os.path.exists(FOUT) else None
    if old_f and old_f['parts'] != bl:
        sys.exit('parts changed since fmap.json (%s): run python tests/mkmap.py without names' %
                 ', '.join(p for p in PARTS if old_f['parts'].get(p) != bl.get(p)))
    if old_f:                                       # merged index runs must be plain lists again
        for e in old_f['checks'].values():
            for p, ix in list(e.items()):
                if p != '_node': e[p] = [k for x in ix for k in (range(x[0], x[1] + 1) if isinstance(x, list) else [x])]
    subprocess.run([sys.executable, 'build.py'], check=True, capture_output=True)
    all_checks = suite()
    names = args or list(all_checks)
    unknown = [n for n in names if n not in all_checks]
    if unknown: sys.exit('not in the suite: ' + ', '.join(unknown))
    bare = fr('cov/bare.py'); open(bare, 'w', encoding='utf-8').write(BARE)
    _, rc, base_cov = covered('_startup', bare)
    if not base_cov: sys.exit('start-up coverage failed (rc %s)' % rc)
    base = ran_starts(base_cov)
    old = json.load(open(OUT, encoding='utf-8'))['checks'] if args and os.path.exists(OUT) else {}
    res, missing, cov, extra = dict(old), [], {}, {}
    with cf.ThreadPoolExecutor(jobs) as ex:
        pieces, futs = {}, {}
        for n in sorted(names, key=lambda n: -SLOW.get(n, 0)):
            for label, args in SHARDS.get(n, [(None, [])]):
                futs[ex.submit(covered, n, all_checks[n], SLOW.get(n, 600), args, label)] = n
        left = {n: list(futs.values()).count(n) for n in names}
        for f in cf.as_completed(futs):
            n = futs[f]; pieces.setdefault(n, []).append(f.result()); left[n] -= 1
            if left[n]: continue
            n, rc, data = merged(pieces[n]) if n in SHARDS else pieces[n][0]
            extra[n] = node_parts(all_checks[n])
            if rc == 124: print('TIMEOUT', n, '(coverage incomplete)', flush=True); missing.append(n); continue
            if data is None and not extra[n]: missing.append(n); print('NO COVERAGE', n, 'rc', rc, flush=True); continue
            parts = sorted({p for p, offs in ran_starts(data).items() if offs - base.get(p, set())} | set(extra[n]), key=PARTS.index)
            res[n] = {'parts': parts, 'node': extra[n]} if extra[n] else {'parts': parts}
            cov[n] = data
            print('%-14s %s' % (n, ' '.join(parts)), flush=True)
    gone = sorted(set(all_checks) - set(res))
    if missing or gone:
        print('FAIL map incomplete: ' + ', '.join(sorted(set(missing) | set(gone)))); sys.exit(1)
    json.dump({'generated': datetime.date.today().isoformat(),
               'method': 'Chromium precise coverage per check, minus a bare start-up; Node-run parts from the check source',
               'parts': PARTS, 'checks': dict(sorted(res.items()))}, open(OUT, 'w', encoding='utf-8', newline='\n'), indent=1)
    functions, uni, checks = build_fmap(base_cov, cov, extra, old_f)
    fgone = sorted(set(all_checks) - set(checks))
    if fgone: print('FAIL fmap incomplete: ' + ', '.join(fgone)); sys.exit(1)
    size = write_fmap(bl, functions, uni, checks)
    print('wrote %s: %d checks; %s: %d functions, %d start-up, %d bytes; %.0f s' % (OUT, len(res), FOUT,
          sum(map(len, functions.values())), sum(map(len, uni.values())), size, time.time() - t0))

if __name__ == '__main__':
    main()
