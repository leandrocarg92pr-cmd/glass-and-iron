import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); 
        for lang in ['en','es']:
            pg=await b.new_page(viewport={'width':1400,'height':900}); errs=[]
            pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
            pg.on('console',lambda m: errs.append(m.type+' '+m.text) if m.type in('error','warning') else None)
            await pg.goto('file:///home/claude/tx/index.html'); await pg.wait_for_timeout(1500)
            if lang=='es':
                await pg.evaluate("(()=>{const k='txdesign-ui';const u=JSON.parse(localStorage.getItem(k)||'{}');u.set=Object.assign(u.set||{},{lang:'es'});localStorage.setItem(k,JSON.stringify(u));})()")
                await pg.reload(); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f'/tmp/fr/fresh_{lang}.png')
            print(lang, errs[:10])
asyncio.run(main())
