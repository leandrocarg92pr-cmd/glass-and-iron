import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300]))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.locator('header [data-v="PP"]').first.click(); await pg.wait_for_timeout(1200)
        # push the plate over its rating to provoke black
        await pg.click('[data-ttab="op"]'); await pg.wait_for_timeout(400)
        await pg.fill('#tn_Vb','850'); await pg.press('#tn_Vb','Enter'); await pg.wait_for_timeout(1500)
        print('button:', await pg.inner_text('#diagGo'))
        card=pg.locator('section.card:has(#diagBox)'); await card.scroll_into_view_if_needed(); await card.screenshot(path=fr('diag5.png'))
        print('errors',errs)
asyncio.run(main())
