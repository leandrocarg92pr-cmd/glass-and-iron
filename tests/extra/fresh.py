import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from serve import app_url
URL = app_url()
import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); 
        for lang in ['en','es']:
            pg=await b.new_page(viewport={'width':1400,'height':900}); errs=[]
            pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
            pg.on('console',lambda m: errs.append(m.type+' '+m.text) if m.type in('error','warning') else None)
            await pg.goto(URL); await pg.wait_for_timeout(1500)
            if lang=='es':
                await pg.evaluate("(()=>{const k='txdesign-ui';const u=JSON.parse(localStorage.getItem(k)||'{}');u.set=Object.assign(u.set||{},{lang:'es'});localStorage.setItem(k,JSON.stringify(u));})()")
                await pg.reload(); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=fr(f'fresh_{lang}.png'))
            print(lang, errs[:10])
asyncio.run(main())
