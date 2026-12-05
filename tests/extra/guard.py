import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        await pg.goto(APP); await pg.wait_for_timeout(1200)
        print('normal: overlay?', await pg.evaluate("!!document.getElementById('gbUI')"), 'booted', await pg.evaluate("window.__glassBooted"))
        # corrupt the saved design so startup throws
        await pg.evaluate("""()=>{const j=JSON.parse(localStorage.getItem('txdesign-v1'));const k=j.key;j.stores[k].tube=12345;j.stores[k].W='x';localStorage.setItem('txdesign-v1',JSON.stringify(j));}""")
        await pg.reload(); await pg.wait_for_timeout(1500)
        ov=await pg.evaluate("!!document.getElementById('gbUI')"); print('corrupt: overlay?', ov)
        if ov: print((await pg.inner_text('pre'))[:200])
        await pg.screenshot(path=fr('guard.png'))
asyncio.run(main())
