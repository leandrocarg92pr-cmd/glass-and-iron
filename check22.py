from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        w1=await pg.evaluate("()=>[document.querySelector('#specInputs').getBoundingClientRect().width, document.querySelector('#grpSpec').getBoundingClientRect().width, document.querySelector('#specInputs').getBoundingClientRect().top < document.querySelector('#grpSpec').getBoundingClientRect().top]")
        print('widths spec/hier, stacked:', w1)
        print('T labels:', await pg.inner_text('#tBac'), await pg.inner_text('#tBpk'), 'pct', await pg.input_value('#f_el_BacPct'), await pg.input_value('#f_el_BpkPct'), 'Blim', await pg.input_value('#f_mat_Blim'))
        await pg.fill('#f_el_BacPct','40'); await pg.press('#f_el_BacPct','Enter'); await pg.wait_for_timeout(1500)
        print('after 40 %:', await pg.inner_text('#tBac'), [l for l in (await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').first.inner_text()).split('\n') if 'flux rule' in l])
        await pg.select_option('#matSel2','NO35'); await pg.wait_for_timeout(1500)
        print('NO35:', await pg.inner_text('#tBac'), await pg.inner_text('#tBpk'), 'Blim', await pg.input_value('#f_mat_Blim'))
        print('outZ opts', await pg.locator('#outZ option').all_inner_texts(), await pg.locator('#outZ').input_value())
        await pg.select_option('#outZ','4'); await pg.wait_for_timeout(1500)
        print('winding val after 4 Ω:', await pg.evaluate("()=>[...document.querySelectorAll('input[data-f=val]')].map(i=>i.value)"), [l for l in (await pg.locator('section.card', has_text='Windings').first.inner_text()).split('\n')][:4])
        await pg.click('#tradeRun'); await pg.wait_for_function("/compared/.test(document.querySelector('#tradeMsg').textContent)", timeout=60000)
        print((await pg.inner_text('#tradeBox')).split('Core × stack')[1][:900])
        await pg.locator('#grpSpec').screenshot(path=fr('check22_D1.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
