import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:200]))
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        await pg.click('[data-stopo="PP"]'); await pg.wait_for_timeout(900)
        for bm in ['fixed','cath']:
            await pg.select_option('#sBias',bm); await pg.wait_for_timeout(600)
            for sh in ['shared','each']:
                await pg.click(f'[data-ksh="{sh}"]'); await pg.wait_for_timeout(700)
                await pg.locator('#schemFig .schembox').screenshot(path=fr(f'SH_{bm}_{sh}.png'))
        print(errs)
asyncio.run(main())
