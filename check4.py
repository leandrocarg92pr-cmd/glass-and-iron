from tests.wait import quiet, until
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1200}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(APP); await quiet(pg)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await quiet(pg)
        await pg.click('button[data-ttab="fit"]'); await quiet(pg)
        await pg.set_input_files('#fImg',repo('fittest/kt88.png')); await quiet(pg)
        await pg.evaluate("document.getElementById('cFit').scrollIntoView({block:'center'})"); await quiet(pg)
        bx=await pg.locator('#cFit').bounding_box(); cw=bx['width']; ch=bx['height']
        # plot area: l=58,r=12,t=10,b=40 ; image 1000x700 fills it
        pw=cw-70; ph=ch-50
        tox=lambda ix: bx['x']+58+ix/1000*pw; toy=lambda iy: bx['y']+10+iy/700*ph
        await pg.mouse.click(tox(80),toy(640)); await pg.wait_for_timeout(200)
        await pg.mouse.click(tox(960),toy(40)); await quiet(pg)
        await pg.fill('[data-fc="V1"]','0'); await pg.fill('[data-fc="I1"]','0'); await pg.fill('[data-fc="V2"]','500'); await pg.fill('[data-fc="I2"]','400'); await quiet(pg)
        await pg.fill('[data-fs="vg2"]','250'); await pg.fill('[data-fa="count"]','9'); await pg.fill('[data-fa="step"]','-5')
        await pg.click('#fFam'); await quiet(pg)
        await pg.screenshot(path=fr('check4_f1.png'))
        # drag one point a bit
        bx=await pg.locator('#cFit').bounding_box()
        await pg.click('#fRun'); await quiet(pg)
        print((await pg.inner_text('#fRead'))[:1200])
        await pg.screenshot(path=fr('check4_f2.png'),full_page=False)
        await pg.click('#fUse'); await quiet(pg)
        print('preset now', await pg.input_value('#sPreset'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
