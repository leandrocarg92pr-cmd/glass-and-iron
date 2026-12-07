from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={'width':1400,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(APP); await pg.wait_for_timeout(800)
        await pg.screenshot(path=fr('check_s1.png'),full_page=False)
        seq=[('topo','PP'),('core','TOR'),('dc','0'),('dc','1'),('gapMode','manual'),('gapMode','auto'),('app','PT'),('core','EI'),('dc','1'),('app','OPT'),('topo','SE'),('core','EI')]
        for t,v in seq:
            await pg.click(f'[data-tog="{t}"] button[data-v="{v}"]'); await pg.wait_for_timeout(300)
            ro=await pg.inner_text('#readout'); w=await pg.inner_text('#warns')
            print(t,v,'|',ro.replace('\n',' ')[:200],'| warn:',w[:150].replace('\n',' '))
            if (t,v)==('app','PT'): await pg.screenshot(path=fr('check_s2.png'))
        await pg.click('#addW'); await pg.wait_for_timeout(300)
        await pg.set_viewport_size({'width':390,'height':900}); await pg.wait_for_timeout(400)
        await pg.screenshot(path=fr('check_s3.png'),full_page=False)
        print('\n'.join(errs) or 'no errors')
        await b.close()
asyncio.run(main())
