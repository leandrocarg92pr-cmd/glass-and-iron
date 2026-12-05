import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300]))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.select_option('#sBias','cath'); await pg.wait_for_timeout(800)
        await pg.fill('[data-sb="Ck"]','10'); await pg.wait_for_timeout(1200)
        card=pg.locator('.card:has(#cResp)')
        for v in ['all','tx','st']:
            await pg.click(f'button[data-rview="{v}"]'); await pg.wait_for_timeout(900)
            card=pg.locator('.card:has(#cResp)'); await card.scroll_into_view_if_needed(); await card.screenshot(path=fr(f'R_{v}.png'))
        rows=await pg.evaluate("""()=>[...document.querySelectorAll('#diagBox tr')].map(r=>r.innerText.replace(/\s+/g,' ')).filter(t=>/stage|Combined|R_k|Grid leak|Bias shift|Input cap/.test(t))""")
        print('\n'.join(rows)); print('errors',errs)
asyncio.run(main())
