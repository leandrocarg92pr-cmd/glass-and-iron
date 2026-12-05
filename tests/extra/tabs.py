import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300]))
        pg.on('console',lambda m: errs.append('console '+m.text[:300]) if m.type=='error' else None)
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        tabs=await pg.eval_on_selector_all('[data-ttab]','e=>e.map(x=>x.textContent+(x.getAttribute("aria-pressed")=="true"?"*":""))'); print('tabs',tabs)
        band=pg.locator('#tubeBand')
        async def shot(n):
            await pg.wait_for_timeout(500); await band.screenshot(path=fr(f'T_{n}.png'))
        await shot('conn_fixed')
        await pg.select_option('#sBias','cath'); await pg.wait_for_timeout(600); await shot('conn_cath')
        print('Rk placeholder', await pg.get_attribute('[data-auto="Rk"]','placeholder'))
        await pg.click('[data-stopo="PP"]'); await pg.wait_for_timeout(900); await pg.select_option('#sBias','cath'); await pg.wait_for_timeout(700); await shot('conn_pp_cath')
        await pg.click('[data-ksh="each"]'); await pg.wait_for_timeout(600); await shot('conn_pp_each')
        await pg.select_option('#sBias','zener'); await pg.wait_for_timeout(600); await shot('conn_pp_zener')
        await pg.click('[data-ttab="op"]'); await shot('op')
        await pg.click('[data-ttab="ana"]'); await shot('ana')
        await pg.click('[data-ttab="fit"]'); await shot('fit')
        await pg.click('[data-ttab="lib"]'); await shot('lib')
        print('errors',errs)
asyncio.run(main())
