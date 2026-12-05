from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, time
from playwright.async_api import async_playwright
JS = """async (n) => {
  const sl = document.querySelector('input[data-sig="a"]'); const sf = document.querySelector('input[data-sig="f"]');
  const t = []; for (let i = 0; i < n; i++) { const s = (i % 2 ? sl : sf); const lo=+s.min, hi=+s.max; s.value = lo + (hi-lo)*(0.3+0.4*((i*0.37)%1));
    const t0 = performance.now(); s.dispatchEvent(new Event("input", {bubbles:true})); await new Promise(r=>requestAnimationFrame(()=>r())); t.push(performance.now()-t0); }
  t.sort((a,b)=>a-b); return {median:t[t.length>>1], max:t[t.length-1]}; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1440,'height':1000}); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        print('hyst on  per input ms', await pg.evaluate(JS, 20))
        await pg.wait_for_timeout(600)
        print('after settle ok')
        cb = pg.locator('#f_mat_hyst')
        if await cb.count(): await pg.evaluate("document.querySelector('#f_mat_hyst').click()"); await pg.wait_for_timeout(800); print('hyst off per input ms', await pg.evaluate(JS, 20))
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
