from tests.wait import quiet, until
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await quiet(pg)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await quiet(pg)
        leg=lambda: pg.inner_text('#tLegend')
        print('default:', (await leg()).split('\n')[0])
        await pg.select_option('#sG2','wind'); await quiet(pg)
        await pg.fill('#tn_Vs','300'); await quiet(pg)
        print('Vs=300:', (await leg()).split('\n')[0]); await pg.locator('.tplot').first.screenshot(path=fr('check13_y300.png'))
        await pg.fill('#tn_Vs','200'); await quiet(pg)
        print('Vs=200:', (await leg()).split('\n')[0]); await pg.locator('.tplot').first.screenshot(path=fr('check13_y200.png'))
        # fit tab screen voltage 170 -> op tab datasheet mode
        await pg.click('button[data-ttab="fit"]'); await quiet(pg)
        await pg.fill('[data-fs="vg2"]','170'); await quiet(pg)
        await pg.click('button[data-ttab="op"]'); await quiet(pg)
        await pg.select_option('#tCurves','sheet'); await quiet(pg)
        print('datasheet mode:', (await leg()).split('\n')[0], '| field', await pg.input_value('[data-tt="Vg2ref"]'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())

async def snapcase():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await quiet(pg)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await quiet(pg)
        await pg.click('#tSnap'); await quiet(pg)
        await pg.select_option('#sG2','wind'); await quiet(pg)
        for vs in ['300','200']:
            await pg.fill('#tn_Vs',vs); await quiet(pg)
            rows=[l for l in (await pg.inner_text('#tRead')).split('\n') if 'highest V_g1k' in l or 'onset /' in l]
            print('snap on, Vs',vs,'| drive',await pg.input_value('#tn_vpk'),'|',rows)
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(snapcase())
