from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1300)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1200)
        await pg.locator('.tplot').first.screenshot(path=fr('check12_z1.png'))
        print([l for l in (await pg.inner_text('#tRead')).split('\n') if 'V_g1k' in l or 'onset' in l])
        await pg.fill('#sn_c','10'); await pg.wait_for_timeout(1200); await pg.fill('#tn_vpk','73.23'); await pg.wait_for_timeout(600)
        print([l for l in (await pg.inner_text('#tRead')).split('\n') if 'V_g1k' in l or 'onset' in l])
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
