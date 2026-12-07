from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        t0=time.time(); await pg.goto(APP); await pg.wait_for_timeout(1800)
        print('load %.1fs'%(time.time()-t0))
        print('hier:', (await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').inner_text()).replace('\n',' | ')[:700])
        bh=pg.locator('section.card', has=pg.locator('#cBH')); await bh.scroll_into_view_if_needed(); await bh.screenshot(path=fr('check17_J1.png'))
        print('losses:', (await pg.locator('section.card', has_text='Losses, heat and weight').inner_text()).replace('\n',' | ')[:500])
        print('leak:', (await pg.locator('section.card[data-cid=leakage-inductance]').inner_text())[:160].replace('\n',' '))
        t0=time.time(); await pg.select_option('#f_el_rating','sine'); await pg.wait_for_timeout(1500); print('sine switch %.1fs'%(time.time()-t0))
        print('hier sine:', (await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').inner_text()).replace('\n',' | ')[:300])
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
