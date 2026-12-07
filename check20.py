from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        await pg.locator('header button', has_text='Single-ended').first.click(); await pg.wait_for_timeout(1500)
        print('mat sel', await pg.locator('#matSel2').input_value())
        await pg.select_option('#matSel2','NO35'); await pg.wait_for_timeout(1500)
        print('Bac/Bmax after NO35:', await pg.inner_text('#tBac'), await pg.inner_text('#tBpk'))
        print('hier material:', [l for l in (await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').first.inner_text()).split('\n') if 'Material' in l][:1])
        await pg.select_option('#matSel2','GO-EI'); await pg.wait_for_timeout(1500)
        print('back GO:', await pg.inner_text('#tBac'), await pg.inner_text('#tBpk'))
        t0=time.time(); await pg.click('#tradeRun')
        await pg.wait_for_function("/compared|No core/.test(document.querySelector('#tradeMsg').textContent)", timeout=60000)
        print('trade %.1fs'%(time.time()-t0), await pg.inner_text('#tradeMsg'))
        print((await pg.inner_text('#tradeBox')).split('Core × stack')[1][:700])
        await pg.locator('#tradeBox').screenshot(path=fr('check20_T2.png'))
        await pg.locator('[data-tmat="NI80"]').uncheck(); await pg.click('#tradeRun')
        await pg.wait_for_function("/compared|No core/.test(document.querySelector('#tradeMsg').textContent)", timeout=60000)
        print('without NI80:', await pg.inner_text('#tradeMsg'))
        await pg.locator('[data-trade]').nth(2).click(); await pg.wait_for_timeout(1500); print('use:', await pg.inner_text('#tradeMsg'), await pg.locator('#matSel2').input_value())
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
