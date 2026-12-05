import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
SC = {
 'PP': ["text=Push-pull"],
 'PT': ["text=Power transformer"],
 'TOR': ["text=Toroid"],
 'PP+PT': ["text=Push-pull","text=Power transformer"],
 'DCoff+gapnone': ["text=DC off","#topbar >> text=None"],
 'schem closed': ["#schemBand .bandx, #schemBand [data-close], #schemBand button[aria-label*=lose]"],
 'stage off': ["text=Use a tube stage"],
 'tri 300B': ["select#sPreset=300B"],
 'wind': ["select#sG2=wind"],
 'pent': ["select#sG2=pent"],
 'tri-conn': ["select#sG2=tri"],
 'es+PP+wind': ["lang","text=Push-pull","select#sG2=wind"],
}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for name,acts in SC.items():
            ctx=await b.new_context(viewport={'width':1400,'height':900}); pg=await ctx.new_page(); errs=[]
            pg.on('pageerror',lambda e: errs.append(str(e)[:300]))
            await pg.goto(APP); await pg.wait_for_timeout(1200)
            for a in acts:
                try:
                    if a=='lang':
                        await pg.evaluate("(()=>{const k='txdesign-ui';const u=JSON.parse(localStorage.getItem(k)||'{}');u.set=Object.assign(u.set||{},{lang:'es'});localStorage.setItem(k,JSON.stringify(u));})()"); await pg.reload(); await pg.wait_for_timeout(1200); continue
                    if a.startswith('select'):
                        sel,v=a.split('=',1); opts=await pg.eval_on_selector(sel.replace('select',''),'e=>[...e.options].map(o=>o.value+"|"+o.text)')
                        val=next((o.split('|')[0] for o in opts if v in o),None); await pg.select_option(sel.replace('select',''),val)
                    else: await pg.locator(a).first.click(timeout=3000)
                    await pg.wait_for_timeout(500)
                except Exception as e: errs.append('ACT '+a+': '+str(e)[:120])
            await pg.reload(); await pg.wait_for_timeout(1800)
            ok=await pg.evaluate("()=>({ro:document.querySelectorAll('#ro .k, .ro .v, .readout *').length, txt:document.body.innerText.length})")
            print(name, ok, errs)
            await ctx.close()
asyncio.run(main())
