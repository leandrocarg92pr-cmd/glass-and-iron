from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':900}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=fr('check16_L0.png'), full_page=True)
        for sec in ['design','construction','analysis','docs']:
            print(sec, 'cards:', await pg.locator(f'#{sec} section.card').count(), 'boxes:', await pg.locator(f'#{sec} details.box').count())
        await pg.click('.secnav a[href="#analysis"]'); await pg.wait_for_timeout(700)
        print('active:', await pg.locator('.secnav a[aria-current=true]').inner_text())
        await pg.screenshot(path=fr('check16_L1.png'))
        # input in a moved box still works
        await pg.fill('#f_ei_S','50'); await pg.wait_for_timeout(900)
        print('S applied:', await pg.input_value('#cn_ei_S'))
        await pg.click('[data-tog="app"] button[data-v="PT"]'); await pg.wait_for_timeout(900)
        print('PT freq heading:', await pg.inner_text('#hFreq'), '| tube hidden', await pg.evaluate("document.getElementById('tubeBand').hidden"))
        await pg.set_viewport_size({'width':390,'height':860}); await pg.goto(APP + '#construction'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=fr('check16_L2.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
