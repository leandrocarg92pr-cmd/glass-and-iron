from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1000)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.getElementById('cPlate').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
        bx=await pg.locator('#cPlate').bounding_box()
        # locate Q: axes fixed; read from sliders
        axV=float(await pg.input_value('#tn_axV')); axI=float(await pg.input_value('#tn_axI'))
        vb=float(await pg.input_value('#tn_Vb')); iq=float(await pg.input_value('#tn_Iq'))
        pw=bx['width']-58-12; ph=bx['height']-50
        qx=bx['x']+58+vb/axV*pw; qy=bx['y']+10+(1-iq/axI)*ph
        print('axes',axV,axI,'Q',vb,iq)
        t0=time.time()
        await pg.mouse.move(qx,qy); await pg.mouse.down()
        for k in range(1,25): await pg.mouse.move(qx+k*40,qy-k*30)   # run off to the top right and beyond
        await pg.mouse.move(qx+2000,qy-2000); await pg.mouse.move(qx-3000,qy+3000); await pg.mouse.move(qx+50,qy-40)
        await pg.mouse.up(); await pg.wait_for_timeout(1500)
        print('after drag: Vb',await pg.input_value('#tn_Vb'),'Iq',await pg.input_value('#tn_Iq'),'axV',await pg.input_value('#tn_axV'),'%.1fs'%(time.time()-t0))
        await pg.fill('#tn_Vb','1e9'); await pg.press('#tn_Vb','Tab'); await pg.wait_for_timeout(1200)
        print('typed 1e9 ->',await pg.input_value('#tn_Vb'))
        await pg.fill('#tn_axV','400'); await pg.wait_for_timeout(500)
        await pg.click('#tFitAx'); await pg.wait_for_timeout(500)
        print('fit scale ->',await pg.input_value('#tn_axV'),await pg.input_value('#tn_axI'))
        print('readout:', (await pg.inner_text('#readout')).replace('\n',' ')[:160])
        await pg.locator('#tubeBand .tgrid').first.screenshot(path=fr('check7_d1.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
