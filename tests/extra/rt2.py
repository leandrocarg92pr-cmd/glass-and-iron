import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':1440,'height':1000})).new_page()
        errs=[]; pg.on('pageerror',lambda e: errs.append(e.stack[:700])); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        for lang in ['es','en','es','en']:
            await pg.click('#setOpen'); await pg.wait_for_timeout(200)
            await pg.select_option('[data-set=lang]',lang); await pg.wait_for_timeout(500)
            await pg.click('#setClose'); await pg.wait_for_timeout(300)
        # back to EN: check a label is English again
        print('nav after round trip:', await pg.evaluate("[...document.querySelectorAll('.secnav a')].map(e=>e.textContent).join(' | ')"))
        # reload persistence: set es, reload
        await pg.click('#setOpen'); await pg.wait_for_timeout(200)
        await pg.select_option('[data-set=lang]','es'); await pg.wait_for_timeout(400)
        await pg.click('#setClose'); await pg.wait_for_timeout(300)
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('persisted lang nav:', await pg.evaluate("[...document.querySelectorAll('.secnav a')].map(e=>e.textContent).join(' | ')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
