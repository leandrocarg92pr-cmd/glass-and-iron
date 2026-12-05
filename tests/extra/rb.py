import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300]))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        print('normal:', await pg.inner_text('#diagGo'))
        f=pg.locator('[data-p="ei.kst"]').first; print('field', await f.count())
        await f.fill('1.6'); await f.press('Tab'); await pg.wait_for_timeout(1500)
        print('bad stacking:', await pg.inner_text('#diagGo'))
        card=pg.locator('section.card:has(#diagBox)'); await card.scroll_into_view_if_needed()
        await pg.locator('#diagBox tr.dg-rainbow').first.screenshot(path=fr('rb_row.png'))
        await pg.locator('#diagGo').screenshot(path=fr('rb_btn.png'))
        print(await pg.evaluate("[...document.querySelectorAll('#diagBox tr.dg-rainbow')].map(r=>r.innerText.replace(/\\s+/g,' '))"))
        print('errors',errs)
asyncio.run(main())
