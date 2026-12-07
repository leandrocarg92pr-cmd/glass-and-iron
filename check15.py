from tests.wait import quiet, until
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await quiet(pg)
        hier=lambda: pg.locator('section.card[data-cid=design-hierarchy]').inner_text()
        print('SE:', (await hier()).replace('\n',' | ')[:900]); print()
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await quiet(pg)
        print('PP:', (await hier()).replace('\n',' | ')[:1100]); print()
        await pg.click('#sizeW'); await quiet(pg)
        print('after sizing:', await pg.inner_text('#sizeMsg'))
        print('drive:', await pg.input_value('#tn_vpk'), '|', await pg.locator('[data-onset]').first.inner_text())
        im=pg.locator('section.card', has=pg.locator('#cIm')); await im.scroll_into_view_if_needed()
        bb=await pg.locator('#cIm').bounding_box(); await pg.mouse.move(bb['x']+bb['width']*0.45, bb['y']+bb['height']*0.5); await quiet(pg)
        await pg.screenshot(path=fr('check15_m1.png'), clip={'x':bb['x']-30,'y':bb['y']-150,'width':bb['width']+60,'height':bb['height']+230})
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
