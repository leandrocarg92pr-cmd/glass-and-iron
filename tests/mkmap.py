#!/usr/bin/env python3
"""Which source parts each check executes: writes tests/map.json, read by `python release.py changed`.

    python tests/mkmap.py [--jobs N] [name ...]     run when a check is added or changes what it covers

Each check runs once with Chromium's precise JS coverage on (tests/cov/sitecustomize.py, enabled through
PYTHONPATH and GI_COVERAGE, so the checks need no edits). Covered functions are mapped back to the parts build.py
splices into index.html. A part counts for a check only if at least one of its functions ran that a bare start-up
does not run (two plain page loads, with and without the test layout flag, are subtracted). Checks that run the
engines in Node (check5, 33, 39, 41, 42, 43) also list the parts named in their source or their Node scripts.
A check with no coverage at all is an error: the map must name every check. With names, only those are rerun and
merged into the existing map."""
import concurrent.futures as cf, datetime, glob, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from txpaths import ROOT, APP, FR, fr

os.chdir(ROOT)
COV = FR / 'cov'; COV.mkdir(parents=True, exist_ok=True)
OUT = os.path.join('tests', 'map.json')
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

def covered(name, script, timeout=600):
    out = COV / (name + '.json')
    if out.exists(): out.unlink()
    env = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8', GI_COVERAGE=str(out),
               PYTHONPATH=os.pathsep.join([os.path.join(ROOT, 'tests', 'cov'), os.environ.get('PYTHONPATH', '')]))
    try:
        p = subprocess.run([sys.executable, script], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout, env=env)
        rc = p.returncode
    except subprocess.TimeoutExpired:
        rc = 124
    data = json.load(open(out, encoding='utf-8')) if out.exists() else None
    return name, rc, data

def node_parts(script):
    """Parts a check hands to Node: named in its source or in the tests/extra/*.js it runs."""
    src = open(script, encoding='utf-8').read()
    for js in re.findall(r"tests/extra/(\w+\.js)", src): src += open(os.path.join('tests', 'extra', js), encoding='utf-8').read()
    if "'node'" not in src and '"node"' not in src: return []
    return [p for p in PARTS if p.endswith('.js') and re.search(r"[\\/'\"]" + re.escape(p) + r"['\"]", src)]

def main():
    args = sys.argv[1:]; jobs = 3
    if '--jobs' in args: i = args.index('--jobs'); jobs = int(args[i + 1]); del args[i:i + 2]
    subprocess.run([sys.executable, 'build.py'], check=True, capture_output=True)
    all_checks = suite()
    names = args or list(all_checks)
    unknown = [n for n in names if n not in all_checks]
    if unknown: sys.exit('not in the suite: ' + ', '.join(unknown))
    bare = fr('cov/bare.py'); open(bare, 'w', encoding='utf-8').write(BARE)
    _, rc, base = covered('_startup', bare)
    if not base: sys.exit('start-up coverage failed (rc %s)' % rc)
    base = {p: set(v) for p, v in base.items()}
    old = json.load(open(OUT, encoding='utf-8'))['checks'] if args and os.path.exists(OUT) else {}
    res, missing = dict(old), []
    with cf.ThreadPoolExecutor(jobs) as ex:
        futs = [ex.submit(covered, n, all_checks[n], SLOW.get(n, 600)) for n in sorted(names, key=lambda n: -SLOW.get(n, 0))]
        for f in cf.as_completed(futs):
            n, rc, data = f.result()
            extra = node_parts(all_checks[n])
            if rc == 124: print('TIMEOUT', n, '(coverage incomplete)', flush=True); missing.append(n); continue
            if data is None and not extra: missing.append(n); print('NO COVERAGE', n, 'rc', rc, flush=True); continue
            parts = sorted({p for p, offs in (data or {}).items() if set(offs) - base.get(p, set())} | set(extra), key=PARTS.index)
            res[n] = {'parts': parts, 'node': extra} if extra else {'parts': parts}
            print('%-14s %s' % (n, ' '.join(parts)), flush=True)
    json.dump({'generated': datetime.date.today().isoformat(),
               'method': 'Chromium precise coverage per check, minus a bare start-up; Node-run parts from the check source',
               'parts': PARTS, 'checks': dict(sorted(res.items()))}, open(OUT, 'w', encoding='utf-8', newline='\n'), indent=1)
    gone = sorted(set(all_checks) - set(res))
    if missing or gone:
        print('FAIL map incomplete: ' + ', '.join(sorted(set(missing) | set(gone)))); sys.exit(1)
    print('wrote %s: %d checks' % (OUT, len(res)))

if __name__ == '__main__':
    main()
