from tests.wait import quiet, until
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+(e.stack or str(e))[:600])); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await quiet(pg)
        await pg.locator('header button', has_text='Push-pull').first.click(); await quiet(pg)
        geo=await pg.evaluate("()=>{const r=q=>document.querySelector(q).getBoundingClientRect(); return {ctl:r('#tubeBand .tctl'), plot:r('#tubeBand .tplot'), read:r('#tRead')}}")
        print('layout ctl x,y,w', [round(geo['ctl'][k]) for k in ('x','y','width')], 'plot', [round(geo['plot'][k]) for k in ('x','y','width')], 'read', [round(geo['read'][k]) for k in ('x','y','width')])
        print('blocks', await pg.locator('#tRead .tblk h3').all_inner_texts())
        full=(await pg.locator('#tRead').inner_text())
        await pg.locator('#tubeBand').screenshot(path=fr('check24_L0.png'))
        await pg.click('[data-lin=lin]'); await quiet(pg)
        print('lin fields', await pg.evaluate("[...document.querySelectorAll('[data-tl]')].map(i=>i.dataset.tl+'='+i.value)"))
        print('lin block', [l for l in (await pg.locator('#tRead').inner_text()).split('\n') if 'form' in l or 'Knee' in l or 'Output power' in l][:5])
        print('full P1 line', [l for l in full.split('\n') if 'Output power' in l])
        await pg.locator('#tubeBand').screenshot(path=fr('check24_L1.png'))
        await pg.click('[data-linf=nort]'); await quiet(pg)
        print('nort fields', await pg.evaluate("[...document.querySelectorAll('[data-tl]')].map(i=>i.dataset.tl+'='+i.value)"))
        await pg.fill('[data-tl=Rk]','300'); await pg.press('[data-tl=Rk]','Enter'); await quiet(pg)
        print('auto after edit', await pg.is_checked('#tLinAuto'), [l for l in (await pg.locator('#tRead').inner_text()).split('\n') if 'Knee' in l or 'Extraction' in l])
        await pg.select_option('#tLinM','tangent'); await quiet(pg)
        print('tangent', await pg.evaluate("[...document.querySelectorAll('[data-tl]')].map(i=>i.dataset.tl+'='+i.value)"), [l for l in (await pg.locator('#tRead').inner_text()).split('\n') if 'Output power' in l])
        # move B+ slider: follows Q
        await pg.fill('#tn_Vb','400'); await pg.press('#tn_Vb','Enter'); await quiet(pg)
        print('after Vb 400', await pg.evaluate("[...document.querySelectorAll('[data-tl]')].map(i=>i.dataset.tl+'='+i.value)"))
        await pg.select_option('#sPreset','300B'); await quiet(pg)
        print('300B lin fields', await pg.evaluate("[...document.querySelectorAll('[data-tl]')].map(i=>i.dataset.tl+'='+i.value)"))
        await pg.locator('#tubeBand').screenshot(path=fr('check24_L2.png'))
        await pg.click('[data-fam=own]'); await quiet(pg)
        print('back to full', await pg.locator('.linbox').count())
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
