import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300]))
        pg.on('console',lambda m: errs.append('console '+m.text[:300]) if m.type=='error' else None)
        await pg.goto('file:///home/claude/tx/index.html'); await pg.wait_for_timeout(1500)
        band=pg.locator('#tubeBand')
        async def shot(n): await pg.wait_for_timeout(700); await band.screenshot(path=f'/tmp/fr/D_{n}.png')
        await pg.click('[data-ttab="drv"]'); await shot('se_cc')
        await pg.click('[data-ttab="gain"]'); await shot('se_gain')
        await pg.locator('header [data-v="PP"]').first.click(); await pg.wait_for_timeout(1000)
        await pg.click('[data-ttab="drv"]'); await shot('pp_ltp')
        await pg.select_option('#dTopo','cath'); await shot('pp_cath')
        await pg.click('[data-ttab="gain"]'); await shot('pp_gain')
        await pg.click('[data-ttab="ana"]'); await shot('pp_ana')
        rows=await pg.evaluate("""()=>[...document.querySelectorAll('#diagBox tr')].map(r=>r.innerText.replace(/\\s+/g,' ')).filter(t=>/Driver|Input sens/.test(t))""")
        print('\n'.join(rows)); print('errors',errs)
asyncio.run(main())
