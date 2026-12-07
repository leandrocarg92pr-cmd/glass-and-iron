import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from serve import app_url
URL = app_url()
from txpaths import fr
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1500,'height':1100}); pg=await ctx.new_page(); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(1300)
        ro=lambda: pg.inner_text('#readout')
        await pg.click('[data-tog="gapMode"] button[data-v="none"]'); await pg.wait_for_timeout(1000)
        t=(await ro()).replace('\n',' '); print('SE gap None:', t[:200]); print('  gap card present:', await pg.locator('#cGap').count())
        await pg.click('[data-tog="gapMode"] button[data-v="auto"]'); await pg.wait_for_timeout(1000)
        print('SE gap Auto:', (await ro()).replace('\n',' ')[:200])
        # cursor on response
        cv=pg.locator('#cResp'); await cv.scroll_into_view_if_needed(); bb=await cv.bounding_box()
        await pg.mouse.move(bb['x']+bb['width']*0.25, bb['y']+bb['height']*0.5); await pg.wait_for_timeout(300)
        await pg.locator('section.card', has=cv).screenshot(path=fr('check14_k1.png'))
        # THD drive slider (shared)
        thd=pg.locator('section.card', has=pg.locator('#cThd'))
        print('THD table:', (await pg.inner_text('#sigThd')).replace('\n',' '))
        await thd.locator('[data-sig="a"]').evaluate("(el)=>{el.value=10; el.dispatchEvent(new Event('input',{bubbles:true}))}"); await pg.wait_for_timeout(400)
        print('THD at 10 V p-p:', (await pg.inner_text('#sigThd')).replace('\n',' '), '| tube field', await pg.input_value('#tn_vpk'))
        tb=await pg.locator('#cThd').bounding_box(); await pg.mouse.move(tb['x']+tb['width']*0.4, tb['y']+tb['height']*0.5); await pg.wait_for_timeout(200)
        await thd.screenshot(path=fr('check14_k2.png'))
        # Rac toggles
        rac=pg.locator('section.card', has=pg.locator('#cRac'))
        await rac.locator('button[data-rac="xlin"]').click(); await pg.wait_for_timeout(200)
        rb=await pg.locator('#cRac').bounding_box(); await pg.mouse.move(rb['x']+rb['width']*0.6, rb['y']+rb['height']*0.5); await pg.wait_for_timeout(200)
        await rac.screenshot(path=fr('check14_k3.png'))
        # collapse a card and reload
        await pg.locator('section.card', has=pg.locator('#cResp')).locator('.ctog').click(); await pg.wait_for_timeout(200)
        await pg.locator('#coreBand .ctog').click(); await pg.wait_for_timeout(200)
        await pg.reload(); await pg.wait_for_timeout(1300)
        print('after reload: response card closed:', await pg.locator('section.card.closed').count(), '| core band closed:', await pg.evaluate("document.getElementById('coreBand').classList.contains('closed')"))
        await pg.locator('section.card.closed:has(#cResp) .ctog').click(); await pg.wait_for_timeout(500)
        print('reopened, canvas width', (await pg.locator('#cResp').bounding_box())['width'])
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
