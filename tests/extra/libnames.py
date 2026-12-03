# a library file saved under a mangled non-ASCII name is renamed to its ASCII name on load, the old one goes to the Trash
import asyncio, json, re
from playwright.async_api import async_playwright
MOCK = open(__file__.replace('tests/extra/libnames.py','check29.py')).read().split('MOCK = r"""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)))
        t={"kind":"txdesign-tube","v":1,"id":"Tx1","name":"12AT7 (Child–Langmuir)","notes":"","family":"cl","fam":"cl","base":"tri","model":{"type":"tri","mu":60,"ex":1.4,"kg1":460,"kp":300,"kvb":300,"Pa":2.5}}
        D='~/Documents/Glass and Iron'
        seed = MOCK.replace("const dirs = new Set();", "const dirs = new Set(); dirs.add('%s'); dirs.add('%s/Tube library'); files.set('%s/Tube library/12AT7 (Childâ€“Langmuir).tube.json', %s);" % (D, D, D, json.dumps(json.dumps(t))))
        await pg.add_init_script(seed)
        await pg.goto('file:///home/claude/tx/index.html'); await pg.wait_for_timeout(2500)
        print(await pg.evaluate("[...window.__files.keys()].filter(k=>k.includes('Tube library'))"))
        print('errors', errs)
asyncio.run(main())
