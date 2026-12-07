from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1500,'height':1100}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1000)
        await pg.click('[data-tog="topo"] button[data-v="PP"]'); await pg.wait_for_timeout(1000)
        bx=await pg.locator('#cPlate').bounding_box()
        # drag Q
        q=await pg.evaluate("""()=>{return null}""")
        await pg.click('text=Datasheet curves underneath')
        await pg.set_input_files('#tImg',os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fittest', 'kt88.png')); await pg.wait_for_timeout(1500)
        print('msg:',await pg.inner_text('#tMsg'))
        await pg.evaluate("document.getElementById('cPlate').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300); bx=await pg.locator('#cPlate').bounding_box()
        await pg.mouse.click(bx['x']+100,bx['y']+400); await pg.wait_for_timeout(200)
        await pg.mouse.click(bx['x']+600,bx['y']+100); await pg.wait_for_timeout(800)
        print('msg:',await pg.inner_text('#tMsg'))
        await pg.fill('[data-tc="V2"]','450'); await pg.wait_for_timeout(500)
        # drag Q: find via plateMap not exposed; estimate Q from readouts: use canvas centre search
        before=await pg.input_value('#tn_Vb')
        await pg.screenshot(path=fr('check3_t5.png'))
        await pg.select_option('#tLoad','Vpmax'); await pg.wait_for_timeout(800)
        print('Vpmax slider', await pg.input_value('#tn_Vpmax'))
        await pg.fill('#tn_Vpmax','560'); await pg.wait_for_timeout(900)
        print([l for l in (await pg.inner_text('#tRead')).split('\n') if 'Z_aa' in l or 'Output power' in l])
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
