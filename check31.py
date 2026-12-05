from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, sys, subprocess
from playwright.async_api import async_playwright
async def case(pg, topo, g2=None, c=None, tag=''):
    await pg.locator('header button', has_text=topo).first.click(); await pg.wait_for_timeout(1200)
    if g2: await pg.select_option('#sG2', g2); await pg.wait_for_timeout(1000)
    if c is not None: await pg.fill('#sn_c', str(c)); await pg.press('#sn_c','Enter'); await pg.wait_for_timeout(1200)
    await pg.evaluate("document.querySelector('#spiceBox details.box').open=true")
    await pg.select_option('#spSim','ng'); await pg.wait_for_timeout(200)
    logs=[]
    for bt,fn in [('#spTran',tmp(f'c_{tag}_tran.cir')),('#spAC',tmp(f'c_{tag}_ac.cir'))]:
        async with pg.expect_download() as d: await pg.click(bt)
        await (await d.value).save_as(fn)
        lg=fn.replace('.cir','.log'); subprocess.run([NGSPICE,'-b',fn,'-o',lg],capture_output=True,timeout=300); logs.append(lg)
    await pg.set_input_files('#spLog', logs); await pg.wait_for_timeout(800)
    rows=await pg.evaluate("[...document.querySelectorAll('#spiceBox table.res tr')].map(r=>r.innerText.replace(/\\s+/g,' ').trim())")
    print('==',tag); print('\n'.join(rows))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':1000}, accept_downloads=True); pg=await ctx.new_page(); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await case(pg,'Push-pull',None,None,'ppul')
        await case(pg,'Push-pull','wind',10,'ppwind')
        await case(pg,'Single-ended','pent',0,'se')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
