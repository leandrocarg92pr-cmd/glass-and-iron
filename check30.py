from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        T=lambda t: pg.locator('header button', has_text=t).first.click()
        for topo in ['Push-pull','Single-ended']:
          await T(topo); await pg.wait_for_timeout(800)
          await T('Power transformer'); await pg.wait_for_timeout(1200)
          for core in ['EI core','Toroid']:
            await pg.locator('header button', has_text=core.split()[0]).first.click(); await pg.wait_for_timeout(1000)
            for bt in ['#sizeW','#sizeV']:
                await pg.evaluate(f"document.querySelector('{bt}').click()"); 
                for k in range(60):
                    await pg.wait_for_timeout(500); t=await pg.locator('#sizeMsg').inner_text()
                    if t and not t.startswith('Search'): break
                print(topo, core, bt, '->', t[:160])
          await T('Output transformer'); await pg.wait_for_timeout(800)
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
