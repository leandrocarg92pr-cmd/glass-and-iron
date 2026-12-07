from tests.wait import quiet, until
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from serve import app_url
URL = app_url()
from txpaths import fr
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(URL); await quiet(pg)
        await pg.click('#setOpen'); await quiet(pg)
        print('dialog open', await pg.evaluate("document.querySelector('#setDlg').open"))
        await pg.locator('#setDlg').screenshot(path=fr('check23_S1.png'))
        await pg.select_option('[data-set=theme]','dark'); await pg.select_option('[data-set=text]','115'); await pg.select_option('[data-set=plotH]','360'); await pg.select_option('[data-set=density]','compact')
        await quiet(pg)
        print('theme', await pg.evaluate("document.documentElement.dataset.theme"), 'fs', await pg.evaluate("getComputedStyle(document.body).fontSize"), 'fig h', await pg.evaluate("document.querySelector('#cResp').parentElement.getBoundingClientRect().height"), 'compact', await pg.evaluate("document.body.classList.contains('compact')"))
        await pg.uncheck('[data-set=notes]'); await pg.wait_for_timeout(200)
        print('notes hidden', await pg.evaluate("getComputedStyle(document.querySelector('.card .cbody > p.note')).display"))
        await pg.click('[data-stab=sliders]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-rng="tube.Vb"][data-i="1"]','600'); await pg.press('[data-rng="tube.Vb"][data-i="1"]','Tab'); await quiet(pg)
        print('Vb slider max', await pg.get_attribute('#ts_Vb','max'))
        await pg.fill('[data-rng="core.ei.S"][data-i="1"]','100'); await pg.press('[data-rng="core.ei.S"][data-i="1"]','Tab'); await quiet(pg)
        print('S slider max', await pg.get_attribute('#cs_ei_S','max'))
        await pg.click('[data-stab=plots]'); await pg.wait_for_timeout(200)
        await pg.fill('[data-plt=racFmax]','2e6'); await pg.press('[data-plt=racFmax]','Tab'); await pg.fill('[data-plt=sigFmax]','5000'); await pg.press('[data-plt=sigFmax]','Tab')
        await pg.fill('[data-plt=cmpStacks]','1, 1.5'); await pg.press('[data-plt=cmpStacks]','Tab'); await pg.fill('[data-plt=cmpPowers]','0.05, 0.5'); await pg.press('[data-plt=cmpPowers]','Tab'); await quiet(pg)
        print('sig f max', await pg.get_attribute('input[data-sig=f]','max'))
        await pg.click('#setClose'); await pg.click('#manOpen'); await pg.wait_for_timeout(200)
        print('manual len', len(await pg.inner_text('#manualBox')))
        await pg.click('#manualBox [data-go=man-recipes]'); await quiet(pg)
        await pg.locator('#manDlg').screenshot(path=fr('check23_S2.png'))
        await pg.click('#manClose'); await quiet(pg)
        await pg.click('#tradeRun'); await pg.wait_for_function("/compared/.test(document.querySelector('#tradeMsg').textContent)", timeout=60000)
        print('trade hdr', [h for h in await pg.locator('#tradeBox th').all_inner_texts()][-3:], await pg.inner_text('#tradeMsg'))
        # persistence
        await pg.reload(); await quiet(pg)
        print('after reload theme', await pg.evaluate("document.documentElement.dataset.theme"), 'Vb max', await pg.get_attribute('#ts_Vb','max'))
        await pg.screenshot(path=fr('check23_S3.png'))
        await pg.click('#setOpen'); await pg.wait_for_timeout(200)
        await pg.click('[data-stab=display]'); await pg.click('#setReset'); await quiet(pg)
        print('after reset theme', await pg.evaluate("document.documentElement.dataset.theme"), 'Vb max', await pg.get_attribute('#ts_Vb','max'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
