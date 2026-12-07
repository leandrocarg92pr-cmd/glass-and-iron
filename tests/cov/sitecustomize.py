"""JS coverage hook for tests/mkmap.py: active only when GI_COVERAGE names an output file.

mkmap.py runs each check with this folder on PYTHONPATH, so Python imports this module at start-up and the checks
need no edits. It wraps Playwright's async API: every new page starts Chromium's precise coverage (CDP
Profiler.startPreciseCoverage) before its first navigation, and the coverage is taken before each goto, reload and
close. Every function V8 reports (count 0 too) is mapped back to the source part it comes from by replaying
build.py's splice (provenance.py) and written to GI_COVERAGE as
{part: [[start, end, startLine, endLine, name, ran], ...]}: start/end are character offsets in the part's text,
lines are 1-based and inclusive, ran is 1 if the function was called at least once in this check.
V8 lists only the functions it compiled: a function never parsed in any check is absent (its lines fall to the
enclosing function, or are top-level)."""
import atexit, json, os, re, sys

OUT = os.environ.get('GI_COVERAGE')
if OUT:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from provenance import Provenance
    PV = Provenance()
    fns = {}          # (part, start, end) -> [start, end, startLine, endLine, name, ran]

    async def take(sess):
        try:
            res = await sess.send('Profiler.takePreciseCoverage')
        except Exception:
            return
        for sc in res.get('result', []):
            if not re.search(r'index\.html|Glass%20and%20Iron\.html|localhost', sc.get('url', '')): continue
            try:
                src = (await sess.send('Debugger.getScriptSource', {'scriptId': sc['scriptId']}))['scriptSource']
            except Exception:
                continue
            for fn in sc.get('functions', []):
                r = fn['ranges'][0]
                m = PV.locate(src, r['startOffset'], r['endOffset'])
                if not m: continue
                part, a, b, la, lb = m
                e = fns.setdefault((part, a, b), [a, b, la, lb, fn.get('functionName', ''), 0])
                if r['count'] > 0: e[5] = 1
        dump()

    def dump():
        out = {}
        for (p, _, _), e in sorted(fns.items()): out.setdefault(p, []).append(e)
        with open(OUT, 'w', encoding='utf-8') as f: json.dump(out, f)

    atexit.register(dump)

    from playwright.async_api import Browser, BrowserContext, Page
    sessions = {}     # page -> CDP session

    async def start(page):
        if page in sessions: return
        try:
            s = await page.context.new_cdp_session(page)
            await s.send('Profiler.enable'); await s.send('Debugger.enable')
            await s.send('Profiler.startPreciseCoverage', {'callCount': True, 'detailed': False})
            sessions[page] = s
        except Exception:
            pass

    def wrap_new_page(cls):
        orig = cls.new_page
        async def new_page(self, *a, **k):
            pg = await orig(self, *a, **k); await start(pg); return pg
        cls.new_page = new_page
    wrap_new_page(Browser); wrap_new_page(BrowserContext)

    def before(cls, name, pages):
        orig = getattr(cls, name)
        async def f(self, *a, **k):
            for pg in pages(self):
                if pg in sessions: await take(sessions[pg])
            return await orig(self, *a, **k)
        setattr(cls, name, f)
    before(Page, 'goto', lambda s: [s]); before(Page, 'reload', lambda s: [s]); before(Page, 'close', lambda s: [s])
    before(BrowserContext, 'close', lambda s: list(s.pages))
    before(Browser, 'close', lambda s: [pg for c in s.contexts for pg in c.pages])

    # a check that leaves its browser open ends at `async with async_playwright()`: take what is left there
    from playwright.async_api._context_manager import PlaywrightContextManager
    _exit = PlaywrightContextManager.__aexit__
    async def __aexit__(self, *a):
        for pg in list(sessions):
            try:
                if not pg.is_closed(): await take(sessions[pg])
            except Exception:
                pass
        return await _exit(self, *a)
    PlaywrightContextManager.__aexit__ = __aexit__
