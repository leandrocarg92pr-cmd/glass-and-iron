import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:400]))
        await pg.goto(uri(fr('old/index.html'))); await pg.wait_for_timeout(1500)
        for v in ['PP','SE']:
            await pg.locator(f'header [data-v="{v}"]').first.click(); await pg.wait_for_timeout(800)
        await pg.locator('header [data-v="PT"]').first.click(); await pg.wait_for_timeout(800)
        await pg.locator('header [data-v="OPT"]').first.click(); await pg.wait_for_timeout(800)
        print('old errs',errs); errs.clear()
        await pg.goto(APP); await pg.wait_for_timeout(2500)
        print('tiles', await pg.evaluate("document.querySelectorAll('#readout .ro').length"), await pg.evaluate("document.body.className"))
        print('new errs',errs)
        await pg.screenshot(path=fr('olddl.png'))
asyncio.run(main())
