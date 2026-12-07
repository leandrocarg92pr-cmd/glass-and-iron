from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        for topo in ['Push-pull','Single-ended']:
            await pg.locator('header button', has_text=topo).first.click(); await pg.wait_for_timeout(1500)
            for btn in ['#sizeW','#sizeV']:
                t0=time.time(); await pg.click(btn); await pg.wait_for_function("!/Searching/.test(document.querySelector('#sizeMsg').textContent)", timeout=60000); await pg.wait_for_timeout(600)
                print(topo, btn, '%.1fs'%(time.time()-t0), (await pg.inner_text('#sizeMsg'))[:330])
                cur=await pg.evaluate("()=>{const r=[...document.querySelectorAll('#tradeBox tr')].find(t=>/\\(current\\)/.test(t.innerText)); return r? r.innerText.replace(/\\s+/g,' ').slice(0,200):'none'}")
                print('   current row:', cur)
                print('   hier core:', [l for l in (await pg.locator('#grpSpec section.card[data-cid=design-hierarchy]').first.inner_text()).split('\n') if l.startswith('4 · Core')])
        hdr=await pg.locator('#tradeBox th').all_inner_texts(); print('headers', hdr)
        print('first cell is Use:', await pg.evaluate("document.querySelector('#tradeBox table tr:nth-child(2) td').innerText"))
        await pg.click('[data-tax=v]'); await pg.wait_for_timeout(400)
        await pg.locator('#tradeBox').screenshot(path=fr('check25_T5.png'))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
