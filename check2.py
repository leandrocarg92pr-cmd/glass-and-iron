from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='t1.png')
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='t2.png')
        print(await pg.inner_text('#tRead'))
        # drag Q
        box=await pg.locator('#cPlate').bounding_box()
        q=await pg.evaluate("()=>1")
        # slider c
        await pg.fill('#sn_c','10'); await pg.wait_for_timeout(900)
        print('--- c=10%'); print((await pg.inner_text('#tRead'))[:900])
        await pg.click('#tApply'); await pg.wait_for_timeout(1200)
        print('build', await pg.input_value('#buildOrder'))
        print(await pg.inner_text('#readout'))
        await pg.select_option('#sPreset','300B'); await pg.wait_for_timeout(1000)
        await pg.click('[data-tog="topo"] button[data-v="SE"]'); await pg.wait_for_timeout(1000)
        await pg.select_option('#sPreset','300B'); await pg.wait_for_timeout(1000)
        await pg.screenshot(path='t3.png')
        await pg.click('[data-tog="app"] button[data-v="PT"]'); await pg.wait_for_timeout(600)
        print('PT band hidden:', await pg.evaluate("document.getElementById('tubeBand').hidden"))
        await pg.click('[data-tog="app"] button[data-v="OPT"]'); await pg.wait_for_timeout(800)
        await pg.set_viewport_size({'width':390,'height':900}); await pg.wait_for_timeout(500); await pg.screenshot(path='t4.png')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
