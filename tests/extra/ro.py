import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':900}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300])); pg.on('console',lambda m: errs.append(m.type+' '+m.text[:200]) if m.type in ('error','warning') else None)
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        print('tiles', await pg.evaluate("document.querySelectorAll('#readout .ro').length"), 'visible', await pg.is_visible('#readout'))
        await pg.screenshot(path=fr('ro.png'))
        print(errs)
asyncio.run(main())
