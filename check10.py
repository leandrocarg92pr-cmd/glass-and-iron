from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1300)
        async def show(tag):
            print(tag, '| BH:', (await pg.inner_text('#sigBH')).replace('\n',' ')[:170]); print('   IM:', (await pg.inner_text('#sigIm')).replace('\n',' ')[:220])
        await show('SE default')
        r=pg.locator('section.card', has=pg.locator('#cIm')).locator('[data-sig="f"]')
        await r.fill('1'); await pg.wait_for_timeout(400); await show('SE 10 Hz')
        await pg.locator('section.card', has=pg.locator('#cBH')).scroll_into_view_if_needed()
        await pg.locator('section.card', has=pg.locator('#cBH')).screenshot(path=fr('check10_s_bh.png'))
        await pg.locator('section.card', has=pg.locator('#cIm')).screenshot(path=fr('check10_s_im.png'))
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1200); await show('PP default')
        await pg.click('[data-tog="app"] button[data-v="PT"]'); await pg.wait_for_timeout(1000); await show('PT')
        await pg.click('#tOn') if False else None
        await pg.click('[data-tog="app"] button[data-v="OPT"]'); await pg.wait_for_timeout(1000)
        await pg.uncheck('#tOn'); await pg.wait_for_timeout(1200); await show('PP no tube')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
