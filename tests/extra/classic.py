import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300])); pg.on('dialog',lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.select_option('#classicD','6v6pp'); await pg.wait_for_timeout(2500)
        print('topo', await pg.evaluate("document.querySelector('header [data-v=PP]').getAttribute('aria-pressed')"))
        await pg.evaluate("document.querySelector('#diagGo').click()"); await pg.wait_for_timeout(1200)
        print('diag btn', await pg.inner_text('#diagGo'))
        print([r for r in await pg.evaluate("[...document.querySelectorAll('#diagBox tr[class^=dg-]')].map(r=>r.className.split(' ')[0])") if r not in ('dg-blue','dg-green','dg-info')])
        print('RO', await pg.evaluate("[...document.querySelectorAll('#readout .ro')].length"), await pg.evaluate("getComputedStyle(document.querySelector('#readout')).gridTemplateColumns"))
        await pg.evaluate("window.scrollTo(0,0)"); await pg.screenshot(path=fr('classic.png'))
        card=pg.locator('section.card:has(#diagBox)'); await card.scroll_into_view_if_needed(); await card.screenshot(path=fr('classic_diag.png'))
        await pg.set_viewport_size({'width':1000,'height':900}); await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(300); await pg.screenshot(path=fr('classic_mid.png'),clip={'x':0,'y':0,'width':1000,'height':330})
        print('errs',errs)
asyncio.run(main())
