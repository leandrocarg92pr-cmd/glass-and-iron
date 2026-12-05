import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1400,'height':900}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:200]))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        for topo,bm in [('SE','fixed'),('SE','cath'),('PP','cath'),('PP','zener')]:
            if topo=='PP': 
                if not await pg.evaluate("document.querySelector('[data-stopo=PP]')?.getAttribute('aria-pressed')==='true'"): await pg.click('[data-stopo="PP"]'); await pg.wait_for_timeout(900)
            await pg.select_option('#sBias',bm); await pg.wait_for_timeout(800)
            await pg.click('[data-ttab="op"]'); await pg.wait_for_timeout(600)
            ts=await pg.evaluate("""async()=>{const el=document.getElementById('ts_Iq');const out=[];for(let i=0;i<12;i++){const t0=performance.now();el.value=40+i;el.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));out.push(performance.now()-t0);}out.sort((a,b)=>a-b);return [out[6],out[11]]}""")
            print(topo,bm,'median/max ms',[round(x) for x in ts])
            await pg.click('[data-ttab="conn"]'); await pg.wait_for_timeout(500)
        print('errors',errs)
asyncio.run(main())
