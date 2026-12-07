from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        for lab in [('Single-ended',None),('Push-pull',None),('Power',None)]:
            await pg.locator('header button', has_text=lab[0]).first.click(); await pg.wait_for_timeout(1600)
            print('==', lab[0], '| nav:', await pg.inner_text('#diagGo'))
            t=await pg.inner_text('#diagBox'); print('\n'.join(l for l in t.split('\n') if l.strip())[:2600]); print()
        await pg.locator('header button', has_text='Output').first.click(); await pg.wait_for_timeout(1500)
        await pg.fill('#f_el_BacPct','99'); await pg.press('#f_el_BacPct','Enter'); await pg.fill('#f_mat_Blim','2.5'); await pg.press('#f_mat_Blim','Enter'); await pg.wait_for_timeout(1500)
        await pg.check('#diagBad'); await pg.wait_for_timeout(300)
        print('== nonsense, problems only | nav:', await pg.inner_text('#diagGo')); print((await pg.inner_text('#diagBox'))[:1500])
        await pg.click('#diagGo'); await pg.wait_for_timeout(400)
        await pg.locator('[data-cid=diagnostics]').screenshot(path=fr('check26_G1.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
