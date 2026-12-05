import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
CASES=[('Single-ended','pent',0,'S1'),('Single-ended','ul',0,'S2'),('Single-ended','wind',0,'S3'),('Single-ended','tri',10,'S4'),
       ('Push-pull','ul',0,'P1'),('Push-pull','pent',0,'P2'),('Push-pull','wind',10,'P3'),('Push-pull','tri',0,'P4')]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':1500,'height':1100})).new_page()
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        for topo,g2,c,n in CASES:
            await pg.locator('header button', has_text=topo).first.click(); await pg.wait_for_timeout(800)
            await pg.select_option('#sG2', g2); await pg.wait_for_timeout(800)
            await pg.fill('#sn_c', str(c)); await pg.press('#sn_c','Enter'); await pg.wait_for_timeout(900)
            box=pg.locator('.schembox').first; await box.scroll_into_view_if_needed(); await box.screenshot(path=fr(f'{n}.png'))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
