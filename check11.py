from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1300)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1200)
        on=lambda: pg.locator('[data-onset]').first.inner_text()
        print('start vpk', await pg.input_value('#tn_vpk'), '|', await on())
        sig=pg.locator('[data-sig="a"]')
        print('sig sliders', await sig.count(), [await sig.nth(i).input_value() for i in range(await sig.count())])
        await pg.fill('#tn_vpk','20'); await pg.wait_for_timeout(500)
        print('typed 40 ->', await on(), '| sig', [await sig.nth(i).input_value() for i in range(await sig.count())])
        print('readout:', [l for l in (await pg.inner_text('#tRead')).split('\n') if 'Drive per grid' in l or 'onset' in l.lower() or 'Output power' in l])
        # snap on, drag tube range near the onset
        await pg.click('#tSnap'); await pg.wait_for_timeout(300)
        rng=pg.locator('#ts_vpk'); mx=float(await rng.get_attribute('max'))
        await rng.evaluate("(el,v)=>{el.value=v; el.dispatchEvent(new Event('input',{bubbles:true}))}", 36.5)
        await pg.wait_for_timeout(400)
        print('near onset 73 -> snapped', await pg.input_value('#tn_vpk'), '| max', mx)
        # signal slider in B-H card beyond onset
        await sig.nth(0).evaluate("(el,v)=>{el.value=v; el.dispatchEvent(new Event('input',{bubbles:true}))}", 47.5)
        await pg.wait_for_timeout(500)
        print('sig 95 -> tube', await pg.input_value('#tn_vpk'), '|', await on())
        print('warn:', [l for l in (await pg.inner_text('#tRead')).split('\n') if 'A2' in l][:2])
        print('readout P:', (await pg.inner_text('#readout')).replace('\n',' ')[:120])
        await pg.locator('.tctl').first.screenshot(path=fr('check11_v1.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
