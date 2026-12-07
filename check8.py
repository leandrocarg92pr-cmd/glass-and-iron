from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1200)
        await pg.locator('#cCore').scroll_into_view_if_needed(); cb=await pg.locator('#cCore').bounding_box()
        for dx in range(0,600,6):
            await pg.mouse.move(cb['x']+60+dx, cb['y']+cb['height']*0.45)
            if (await pg.inner_text('#cHover')).startswith('Section'): break
        print('hover:', await pg.inner_text('#cHover'))
        await pg.locator('#coreBand').screenshot(path=fr('check8_c1.png'))
        await pg.fill('#cn_ei_S','60'); await pg.wait_for_timeout(900)
        print('box field S:', await pg.input_value('#f_ei_S'))
        await pg.select_option('#cSize','44.45'); await pg.wait_for_timeout(900)
        await pg.click('[data-tog="app"] button[data-v="PT"]'); await pg.wait_for_timeout(800)
        await pg.click('[data-tog="core"] button[data-v="TOR"]'); await pg.wait_for_timeout(900)
        await pg.locator('#cCore').scroll_into_view_if_needed(); cb=await pg.locator('#cCore').bounding_box()
        for dx in range(0,400,8):
            await pg.mouse.move(cb['x']+cb['width']*0.62+dx, cb['y']+cb['height']*0.5)
            t=await pg.inner_text('#cHover')
            if t.startswith('Section'): print('tor hover:',t[:120]); break
        await pg.locator('#coreBand').screenshot(path=fr('check8_c2.png'))
        await pg.set_viewport_size({'width':390,'height':900}); await pg.wait_for_timeout(500)
        await pg.locator('#cFigCore').screenshot(path=fr('check8_c3.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
