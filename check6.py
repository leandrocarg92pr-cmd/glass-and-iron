from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1000)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1000)
        for vb in ['380','430','470']:
            await pg.fill('#tn_Vb',vb); await pg.wait_for_timeout(900)
            await pg.locator('#tubeBand .tplot').screenshot(path=f'b{vb}.png')
            print(vb, (await pg.inner_text('#tLegend')).replace('\n',' | ')[:200])
        # (the lock-axes button was removed: the axes are fixed by their own sliders)
        await pg.select_option('#tCurves','conn'); await pg.wait_for_timeout(400)
        await pg.select_option('#sG2','pent'); await pg.wait_for_timeout(600)
        await pg.uncheck('#sSameVs'); await pg.wait_for_timeout(600)
        print('Vs slider present:', await pg.locator('#tn_Vs').count())
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
