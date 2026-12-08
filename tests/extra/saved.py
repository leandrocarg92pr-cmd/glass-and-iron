"""Saved browser data must never leave the app without its top figures.
1. Readout strip switched off in the saved settings (the state a downloaded copy picked up): the app says so and
   one button brings the figures back.
2. "Open the last session" with a saved design that lacks any one field: the app starts and shows the figures.
--shard i/n tries every n-th damaged session only (release.py runs the n shards side by side)."""
import asyncio, copy, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
from txpaths import APP as URL
PROBE = """({n: document.querySelectorAll('#readout .ro').length, h: document.getElementById('readout').getBoundingClientRect().height,
  nan: /NaN/.test(document.getElementById('readout').innerText), overlay: !!document.getElementById('gbUI'),
  off: document.getElementById('roOff').getBoundingClientRect().height, warn: document.getElementById('warns').innerText})"""
SHARD, SHARDS = map(int, sys.argv[sys.argv.index('--shard') + 1].split('/')) if '--shard' in sys.argv else (1, 1)
async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def boot(items):
            ctx = await b.new_context(viewport={'width': 1314, 'height': 700}); pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await ctx.add_init_script("if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');for(const [k,v] of Object.entries(%s))localStorage.setItem(k,v)}" % json.dumps({k: json.dumps(v) for k, v in items.items()}))
            await pg.goto(URL); await pg.wait_for_timeout(600)
            return ctx, pg, errs
        # 1. hidden strip
        ctx, pg, errs = await boot({'txdesign-ui': {'set': {'readout': False, 'theme': 'vintage', 'text': 115, 'density': 'compact'}}})
        r = await pg.evaluate(PROBE)
        if not (r['h'] == 0 and r['off'] > 0): bad.append(('hidden strip: no notice', r))
        await pg.click('#roShow'); await pg.wait_for_timeout(300); r = await pg.evaluate(PROBE)
        if not (r['n'] == 8 and r['h'] > 50 and r['off'] == 0): bad.append(('hidden strip: button did not restore', r))
        if await pg.evaluate("JSON.parse(localStorage.getItem('txdesign-ui')).set.readout") is not True: bad.append(('choice not saved', {}))
        if errs: bad.append(('errors', errs))
        # a real saved session to damage
        await pg.locator('header [data-v="SE"]').first.click(); await pg.wait_for_timeout(200)
        await pg.locator('header [data-v="PP"]').first.click(); await pg.wait_for_timeout(500)
        ses = json.loads(await pg.evaluate("localStorage.getItem('txdesign-v1')")); await ctx.close()
        S = ses['stores'][ses['key']]
        paths = [(a,) for a in S] + [(a, c) for a in ('el', 'tube', 'ins', 'mat', 'ei', 'gap') if isinstance(S.get(a), dict) for c in S[a]]
        paths += [('tube', 'model', c) for c in S['tube']['model']]
        todo = (paths + [('proj',), ('proj.cores',)])[SHARD - 1::SHARDS]
        for path in todo:
            t = copy.deepcopy(ses)
            if path == ('proj',): del t['proj']
            elif path == ('proj.cores',): del t['proj']['cores']
            else:
                d = t['stores'][t['key']]
                for x in path[:-1]: d = d[x]
                del d[path[-1]]
            ctx, pg, errs = await boot({'txdesign-ui': {'set': {'bootLast': True}}, 'txdesign-v1': t})
            r = await pg.evaluate(PROBE)
            if r['overlay'] or r['n'] != 8 or r['nan'] or errs: bad.append(('session missing ' + '.'.join(path), {'tiles': r['n'], 'overlay': r['overlay'], 'errs': errs[:1], 'warn': r['warn'][:90]}))
            await ctx.close()
        # a complete session is left alone
        ctx, pg, errs = await boot({'txdesign-ui': {'set': {'bootLast': True}}, 'txdesign-v1': ses})
        r = await pg.evaluate(PROBE)
        if 'filled with the default' in r['warn']: bad.append(('complete session reported as incomplete', r['warn']))
        await ctx.close(); await b.close()
    for x in bad: print(*x)
    print(len(todo), 'of', len(paths) + 2, 'incomplete sessions tried,', len(bad), 'failures')
    sys.exit(1 if bad else 0)
asyncio.run(main())
