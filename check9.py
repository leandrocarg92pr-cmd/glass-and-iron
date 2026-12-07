from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        card=pg.locator('section.card', has=pg.locator('#cBH'))
        await card.scroll_into_view_if_needed(); await card.screenshot(path=fr('check9_bh1.png'))
        print('range', await pg.inner_text('#bhVal'))
        await pg.locator('#bhRange').fill('4'); await pg.wait_for_timeout(300)
        print('range', await pg.inner_text('#bhVal'))
        card=pg.locator('section.card', has=pg.locator('#cBH')); await card.screenshot(path=fr('check9_bh2.png'))
        await pg.click('button[data-bh="log"]'); await pg.wait_for_timeout(800)
        await pg.click('button[data-bh="lin"]'); await pg.wait_for_timeout(800)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1000)
        await pg.click('[data-tog="app"] button[data-v="PT"]'); await pg.wait_for_timeout(800)
        card=pg.locator('section.card', has=pg.locator('#cBH')); await card.scroll_into_view_if_needed(); await card.screenshot(path=fr('check9_bh3.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
