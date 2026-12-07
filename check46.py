# Cathode drive with a pentode output (task 007): print-only dump, kept in tests/golden, of every number the app shows for the
# screen feeds: output pane, whole-stage table, Analysis tab tables and the output and whole-stage diagnostics
from tests.wait import quiet
from tests.kdpent import FEEDS, ROWS, settle, tab, start, feed, diag
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from serve import app_url
import asyncio, re
sys.stdout.reconfigure(encoding='utf-8')
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'channel': 'msedge'} if os.name == 'nt' else {})); errs = []
        pg = await b.new_page(viewport={'width': 1450, 'height': 1100})
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(app_url()); await quiet(pg); await start(pg)
        for md, ref in FEEDS:
            print('==', md, ref or '')
            await feed(pg, md, ref)
            await tab(pg, 'op')
            for row in await pg.evaluate(ROWS, '#cdBody'): print(' op ', ' | '.join(row))
            await tab(pg, 'ana')
            for row in await pg.evaluate(ROWS, '#tubeBand'):
                if row and re.search(r'(?i)screen|output|gain|power|current|dissipation', row[0]): print(' ana', ' | '.join(row))
            rows, on = await diag(pg), False
            for r in rows:
                if r.startswith('H|'): on = r[2:] in ('Output stage', 'Interstage', 'Whole stage')
                elif on: print(' dg ', r)
        print('errs', errs)
        await b.close()
asyncio.run(main())
