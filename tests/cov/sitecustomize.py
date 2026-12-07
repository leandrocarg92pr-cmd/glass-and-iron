"""JS coverage hook for tests/mkmap.py: active only when GI_COVERAGE names an output file.

mkmap.py runs each check with this folder on PYTHONPATH, so Python imports this module at start-up and the checks
need no edits. It wraps Playwright's async API: every new page starts Chromium's precise coverage (CDP
Profiler.startPreciseCoverage) before its first navigation, and the coverage is taken before each goto, reload and
close. Functions that ran are mapped to the source part they come from (the files build.py splices into
index.html) and written to GI_COVERAGE as {part: [function start offsets]}."""
import atexit, json, os, re

OUT = os.environ.get('GI_COVERAGE')
if OUT:
    ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    _read = lambda f: open(os.path.join(ROOT, f), encoding='utf-8').read()
    PARTS = re.findall(r"\('/\*[A-Z0-9]+\*/',\s*'([\w.]+)'\)", _read('build.py'))
    TEXT = {p: _read(p).strip() for p in PARTS if p != 'ui.js'}   # stripped: a part's last newline may differ
    ran = {}          # part -> set of function start offsets (UTF-16 units, relative to the part's text in its block)
    seg_cache = {}    # script source hash -> list of (start, end, part, base)

    def u16(s):
        return len(s.encode('utf-16-le')) // 2

    def segments(src):
        """Byte ranges of a script block that belong to each part, in UTF-16 offsets."""
        key = hash(src)
        if key in seg_cache: return seg_cache[key]
        segs = []
        for p, t in TEXT.items():
            i = src.find(t)
            if i >= 0:
                a = u16(src[:i]); segs.append((a, a + u16(t), p))
        segs.sort()
        rest = 'ui.js' if any(p == 'i18n.js' for *_, p in segs) else None   # the UI block: what no sub-part covers is ui.js
        if rest is None and not segs: rest = 'shell.html'                   # the shell's own inline scripts
        seg_cache[key] = (segs, rest); return seg_cache[key]

    def part_of(src, off):
        segs, rest = segments(src)
        for a, b, p in segs:
            if a <= off < b: return p, off - a
        return rest, off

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
                if r['count'] <= 0: continue
                p, off = part_of(src, r['startOffset'])
                if p: ran.setdefault(p, set()).add(off)
        dump()

    def dump():
        with open(OUT, 'w', encoding='utf-8') as f: json.dump({p: sorted(v) for p, v in ran.items()}, f)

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
