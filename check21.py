from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        for topo in ['Single-ended','Push-pull']:
            await pg.locator('header button', has_text=topo).first.click(); await pg.wait_for_timeout(1500)
            t0=time.time(); await pg.click('#sizeW'); await pg.wait_for_function("!/Searching/.test(document.querySelector('#sizeMsg').textContent)", timeout=60000)
            print(topo, 'size %.1fs'%(time.time()-t0), await pg.inner_text('#sizeMsg'))
            print('  mat', await pg.locator('#matSel2').input_value(), 'Bac', await pg.inner_text('#tBac'), 'readout', (await pg.inner_text('#readout')).replace('\n',' ')[:160])
        # run comparison, use a row, check analysis frequency follows and comparison not stale
        await pg.click('#tradeRun'); await pg.wait_for_function("/compared/.test(document.querySelector('#tradeMsg').textContent)")
        await pg.locator('[data-trade]').nth(1).click(); await pg.wait_for_timeout(2000)
        print('use:', await pg.inner_text('#tradeMsg'))
        print('stale after use?', 'run it again' in await pg.inner_text('#tradeBox'))
        print('BH f:', (await pg.locator('#sigBH').inner_text()).split('\n')[0], '| el.f', await pg.input_value('#f_el_f'))
        await pg.fill('#f_el_J','3.5'); await pg.press('#f_el_J','Enter'); await pg.wait_for_timeout(1500)
        print('stale after J change?', 'run it again' in await pg.inner_text('#tradeBox'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
