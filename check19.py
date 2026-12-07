from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        # switch to PP EI template, 50 W
        btns = await pg.locator('header button').all_inner_texts(); print('header:', btns[:12])
        for t in ['Push-pull','PP']:
            l=pg.locator('header button', has_text=t)
            if await l.count(): await l.first.click(); await pg.wait_for_timeout(1500); break
        if await pg.locator('#tLink').count() and await pg.locator('#tLink').is_checked(): await pg.locator('#tLink').uncheck(); await pg.wait_for_timeout(1200)
        await pg.fill('#f_el_P','50'); await pg.fill('#f_el_Raa','3400'); await pg.press('#f_el_Raa','Enter'); await pg.press('#f_el_P','Enter'); await pg.wait_for_timeout(1500)
        print('hier:', (await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').first.inner_text()).replace('\n',' | ')[:600])
        print('od options', await pg.locator('#f_el_od option').all_inner_texts())
        t0=time.time(); await pg.click('#tradeRun')
        await pg.wait_for_function("document.querySelector('#tradeMsg') && /compared|No core/.test(document.querySelector('#tradeMsg').textContent)", timeout=60000)
        print('trade %.1fs'%(time.time()-t0), await pg.inner_text('#tradeMsg'))
        print((await pg.inner_text('#tradeBox'))[:900])
        await pg.locator('#tradeBox').screenshot(path=fr('check19_T1.png'))
        await pg.select_option('#f_el_od','12'); await pg.wait_for_timeout(1500)
        print('after 12dB:', (await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').first.inner_text()).replace('\n',' | ')[:500])
        print('stale?', 'run it again' in await pg.inner_text('#tradeBox'))
        await pg.locator('[data-trade]').first.click(); await pg.wait_for_timeout(1500)
        print('use:', await pg.inner_text('#tradeMsg'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
