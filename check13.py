import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto('file:///home/claude/tx/index.html'); await pg.wait_for_timeout(1300)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1200)
        leg=lambda: pg.inner_text('#tLegend')
        print('default:', (await leg()).split('\n')[0])
        await pg.select_option('#sG2','wind'); await pg.wait_for_timeout(800)
        await pg.fill('#tn_Vs','300'); await pg.wait_for_timeout(800)
        print('Vs=300:', (await leg()).split('\n')[0]); await pg.locator('.tplot').first.screenshot(path='y300.png')
        await pg.fill('#tn_Vs','200'); await pg.wait_for_timeout(800)
        print('Vs=200:', (await leg()).split('\n')[0]); await pg.locator('.tplot').first.screenshot(path='y200.png')
        # fit tab screen voltage 170 -> op tab datasheet mode
        await pg.click('button[data-ttab="fit"]'); await pg.wait_for_timeout(500)
        await pg.fill('[data-fs="vg2"]','170'); await pg.wait_for_timeout(300)
        await pg.click('button[data-ttab="op"]'); await pg.wait_for_timeout(800)
        await pg.select_option('#tCurves','sheet'); await pg.wait_for_timeout(600)
        print('datasheet mode:', (await leg()).split('\n')[0], '| field', await pg.input_value('[data-tt="Vg2ref"]'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())

async def snapcase():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto('file:///home/claude/tx/index.html'); await pg.wait_for_timeout(1300)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1200)
        await pg.click('#tSnap'); await pg.wait_for_timeout(400)
        await pg.select_option('#sG2','wind'); await pg.wait_for_timeout(800)
        for vs in ['300','200']:
            await pg.fill('#tn_Vs',vs); await pg.wait_for_timeout(900)
            rows=[l for l in (await pg.inner_text('#tRead')).split('\n') if 'highest V_g1k' in l or 'onset /' in l]
            print('snap on, Vs',vs,'| drive',await pg.input_value('#tn_vpk'),'|',rows)
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(snapcase())
