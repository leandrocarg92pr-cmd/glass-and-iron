from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1440,'height':1000}); pg=await ctx.new_page(); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.locator('header button', has_text='Push-pull').first.click(); await pg.wait_for_timeout(1200)
        rd=lambda: pg.evaluate("[...document.querySelectorAll('#tRead tr')].slice(1,3).map(r=>r.innerText.replace(/\\s+/g,' ').trim()).join(' | ')")
        print('segs', await pg.evaluate("[...document.querySelectorAll('[data-fam],[data-lin]')].map(b=>b.textContent+(b.getAttribute('aria-pressed')==='true'?'*':''))"))
        print('koren', await rd())
        for fam in ['ayumi','cl']:
            await pg.click(f'[data-fam={fam}]'); await pg.wait_for_timeout(4000)
            print(fam, await rd(), '|', (await pg.locator('#tubeBand .blk .note').first.inner_text())[:150])
        await pg.click('[data-fam=own]'); await pg.wait_for_timeout(1500); print('own', await rd())
        # library import of SPICE files
        await pg.evaluate("document.querySelector('[data-ttab=lib]').click()"); await pg.wait_for_timeout(500)
        fx=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests', 'fixtures', 'spice')
        files=[os.path.join(fx, n) for n in ('EL34.inc','KT88.inc','300B.inc','5U4G.inc','Koren_Tube.lib','6L6GC.INC','mixed.txt')]
        await pg.set_input_files('#libImp', files); await pg.wait_for_timeout(1000)
        print(await pg.locator('.pickbox h3').inner_text()); print((await pg.locator('.pickbox p.note').first.inner_text())[:200])
        await pg.click('[data-pickset=power]'); await pg.wait_for_timeout(300); print(await pg.locator('.pickbox h3').inner_text())
        await pg.click('#pickGo'); await pg.wait_for_timeout(1500)
        print('library rows', await pg.evaluate("document.querySelectorAll('table.lib tr').length-1"))
        await pg.fill('#libQ','EL34'); await pg.wait_for_timeout(500); print(await pg.evaluate("[...document.querySelectorAll('table.lib tr')].slice(1).map(r=>r.cells[1].innerText.split('\\n')[0]+' / '+r.cells[2].innerText).join(' ; ')"))
        await pg.locator('[data-lib-use]').first.click(); await pg.wait_for_timeout(1500)
        print('using', await pg.evaluate("document.querySelector('#sPreset').selectedOptions[0].textContent"), await rd())
        print('segs', await pg.evaluate("[...document.querySelectorAll('[data-fam],[data-lin]')].map(b=>b.textContent+(b.getAttribute('aria-pressed')==='true'?'*':''))"))
        await pg.locator('#tubeBand').screenshot(path=repo('AY.png'))
        # lab compare
        await pg.evaluate("document.querySelector('[data-ttab=fit]').click()"); await pg.wait_for_timeout(500)
        if await pg.locator('#fClear').count(): await pg.click('#fClear')
        await pg.click('#fFam'); await pg.wait_for_timeout(400); await pg.click('#fCmp'); await pg.wait_for_timeout(15000)
        print(await pg.evaluate("[...document.querySelectorAll('table.cmp tr')].map(r=>r.innerText.replace(/\\s+/g,' ').trim()).join('\\n')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
