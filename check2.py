from tests.wait import quiet, until
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(APP); await quiet(pg)
        await pg.screenshot(path=fr('check2_t1.png'))
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await quiet(pg)
        await pg.screenshot(path=fr('check2_t2.png'))
        print(await pg.inner_text('#tRead'))
        # drag Q
        box=await pg.locator('#cPlate').bounding_box()
        q=await pg.evaluate("()=>1")
        # slider c
        await pg.fill('#sn_c','10'); await quiet(pg)
        print('--- c=10%'); print((await pg.inner_text('#tRead'))[:900])
        await pg.click('#tApply'); await quiet(pg)
        print('build', await pg.input_value('#buildOrder'))
        print(await pg.inner_text('#readout'))
        await pg.select_option('#sPreset','300B'); await quiet(pg)
        await pg.click('[data-tog="topo"] button[data-v="SE"]'); await quiet(pg)
        await pg.select_option('#sPreset','300B'); await quiet(pg)
        await pg.screenshot(path=fr('check2_t3.png'))
        await pg.click('[data-tog="app"] button[data-v="PT"]'); await quiet(pg)
        print('PT band hidden:', await pg.evaluate("document.getElementById('tubeBand').hidden"))
        await pg.click('[data-tog="app"] button[data-v="OPT"]'); await quiet(pg)
        await pg.set_viewport_size({'width':390,'height':900}); await quiet(pg); await pg.screenshot(path=fr('check2_t4.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
