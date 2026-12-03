import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from serve import app_url
URL = app_url()
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(URL); await pg.wait_for_timeout(1800)
        pressed=lambda: pg.evaluate("[...document.querySelectorAll('[data-tog] button[aria-pressed=true]')].map(b=>b.textContent).join(' | ')")
        T=lambda t: pg.locator('header button', has_text=t).first.click()
        print('start:', await pressed())
        await T('Push-pull'); await pg.wait_for_timeout(1200)
        await pg.fill('#tn_Vb','450'); await pg.press('#tn_Vb','Enter'); await pg.wait_for_timeout(1200)   # progress on the OPT
        await T('Power transformer'); await pg.wait_for_timeout(1500); print('PT:', await pressed())
        hier=await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').inner_text(); print([l for l in hier.split('\n') if l.startswith('Power stage')])
        print('PT windings:', await pg.evaluate("[...document.querySelectorAll('.wt tbody tr')].map(r=>[...r.querySelectorAll('input,select')].slice(0,5).map(i=>i.value).join(' '))"))
        await pg.select_option('#f_el_rect','gz34'); await pg.wait_for_timeout(1200)
        print('PT windings gz34:', await pg.evaluate("[...document.querySelectorAll('.wt tbody tr')].map(r=>[...r.querySelectorAll('input,select')].slice(0,5).map(i=>i.value).join(' '))"))
        await T('Toroid'); await pg.wait_for_timeout(1200); print('PT toroid:', await pressed())
        await T('Single-ended'); await pg.wait_for_timeout(1200)
        hier=await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').inner_text(); print('PT with SE stage:', [l for l in hier.split('\n') if l.startswith('Power stage')])
        await T('Push-pull'); await pg.wait_for_timeout(800)
        await T('Output transformer'); await pg.wait_for_timeout(1500); print('back to OPT:', await pressed(), 'Vb', await pg.input_value('#tn_Vb'))
        await pg.reload(); await pg.wait_for_timeout(1800); print('after reload:', await pressed())
        await T('Power transformer'); await pg.wait_for_timeout(1500); print('PT after reload:', await pressed())
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
