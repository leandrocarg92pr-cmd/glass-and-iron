import os as _wo, sys as _ws; _ws.path.insert(0, _wo.path.dirname(_wo.path.dirname(_wo.path.abspath(__file__)))); from wait import quiet, until
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from serve import app_url
URL = app_url()
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300])); pg.on('dialog',lambda d: asyncio.ensure_future(d.accept()))
        st=lambda: pg.evaluate("(()=>{const j=JSON.parse(localStorage.getItem('txdesign-v1')||'null');return j?j.key+' '+j.stores[j.key].tube.key+' Vb'+j.stores[j.key].tube.Vb:'none'})()")
        tube=lambda: pg.evaluate("document.querySelector('#sPreset')?document.querySelector('#sPreset').selectedOptions[0].text:'?'")
        await pg.goto(URL); await quiet(pg)
        print('fresh boot tube:', await tube(), '| stored:', await st())
        await pg.click('header [data-v="SE"]'); await quiet(pg)
        print('after SE click stored:', await st())
        await pg.reload(); await quiet(pg)
        print('reload (bootLast off) tube:', await tube(), 'topo PP?', await pg.evaluate("document.querySelector('header [data-v=PP]').getAttribute('aria-pressed')"), '| stored:', await st())
        await pg.check('#bootLastChk'); await quiet(pg)
        print('after tick (confirm accepted → reload) tube:', await tube(), 'topo SE?', await pg.evaluate("document.querySelector('header [data-v=SE]').getAttribute('aria-pressed')"))
        await pg.click('#resetD'); await quiet(pg); print('reset on SE tube:', await tube())
        await pg.click('header [data-v="PP"]'); await quiet(pg)
        await pg.evaluate("document.querySelector('#tn_Vb')"); 
        await pg.click('#resetD'); await quiet(pg); print('reset on PP tube:', await tube(), await st())
        await pg.evaluate("document.querySelector('#diagGo').click()"); await quiet(pg); print(await pg.inner_text('#diagGo'))
        await pg.uncheck('#bootLastChk'); await pg.reload(); await quiet(pg); print('unticked reload tube:', await tube())
        print('errs',errs)
asyncio.run(main())
