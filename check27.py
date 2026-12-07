from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await pg.wait_for_timeout(2000)
        card=pg.locator('section.card[data-cid=efficiency]'); print('cards', await card.count())
        print((await pg.inner_text('#sigEff')))
        await card.scroll_into_view_if_needed(); await card.screenshot(path=fr('check27_E1.png'))
        # move frequency slider of the efficiency card
        sl=card.locator('input[data-sig=f]'); await sl.fill('1.3'); await sl.dispatch_event('input'); await pg.wait_for_timeout(400)
        print('after f=20 Hz:', await pg.inner_text('#sigEff'))
        t0=time.time()
        for v in ['1.5','2','2.5','3']:
            await sl.fill(v); await sl.dispatch_event('input'); await pg.wait_for_timeout(50)
        print('4 moves %.2fs'%(time.time()-t0))
        await pg.locator('header button', has_text='Push-pull').first.click(); await pg.wait_for_timeout(1500)
        print('PP:', await pg.inner_text('#sigEff'))
        for th in ['neon','vintage']:
            await pg.click('#setOpen'); await pg.select_option('[data-set=theme]', th); await pg.click('#setClose'); await pg.wait_for_timeout(500)
            await pg.evaluate("scrollTo(0,0)"); await pg.screenshot(path=f'TH_{th}.png')
            await card.scroll_into_view_if_needed(); await card.screenshot(path=f'E_{th}.png')
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
