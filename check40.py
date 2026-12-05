# Ultralinear tap at 0 %: the screen sits on B+ (SE: the B+ end of the primary; PP: the centre tap), labelled in the
# schematic, and "Apply windings" gives the primary the plate current only. A 100 % tap (screen on the plate) carries both.
from txpaths import APP, fr
import asyncio, sys
from playwright.async_api import async_playwright
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
# the design state is private to the app: read it back from what it saves, and through its own functions
PRI = """(k) => { const w = TUBE.run(tubeParams()).wind, W = JSON.parse(localStorage.getItem('txdesign-v1')).stores[k].W, P = W.filter(v => v.role === 'pri');
  return { ids: P.map(v => v.id), Idc: P.map(v => Math.abs(v.Idc)), plate: w.plate.dc, both: w.screenPart.dc,
    svg: [...document.querySelectorAll('#tubeBand svg text')].map(t => t.textContent).join(' | ') }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1450, 'height': 1000}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        for topo, lab in [('Single-ended', 'screen → B+'), ('Push-pull', 'screens → B+')]:
            await pg.locator('header button', has_text=topo).first.click(); await pg.wait_for_timeout(1500)
            await pg.select_option('#sPreset', '6V6GT'); await pg.wait_for_timeout(1500)
            await pg.select_option('#sG2', 'ul'); await pg.wait_for_timeout(1500)
            for x in (0, 1):
                await pg.evaluate(f"setTube('x', {x}); quickTube()"); await pg.wait_for_timeout(1500)
                await pg.click('#tApply'); await pg.wait_for_timeout(1500)
                r = await pg.evaluate(PRI, 'OPT-' + ('PP' if topo == 'Push-pull' else 'SE') + '-EI')
                want, other = (r['plate'], r['both']) if x == 0 else (r['both'], r['plate'])
                need(r['both'] > r['plate'] * 1.02 and all(abs(i / want - 1) < 1e-3 for i in r['Idc']) and len(r['ids']) == (2 if topo == 'Push-pull' else 1),
                     f"{topo}, tap {x * 100:.0f} %: primary {r['ids']} carries {r['Idc'][0] * 1e3:.2f} mA DC ({'plate only' if x == 0 else 'plate and screen'}; other {other * 1e3:.2f} mA)")
                need((lab in r['svg']) == (x == 0), f"{topo}, tap {x * 100:.0f} %: schematic {'shows' if x == 0 else 'does not show'} '{lab}'")
                if x == 0: await pg.locator('#tubeBand svg').first.screenshot(path=fr(f'c40_{topo[:2]}.png'))
        need(not errs, f'no page errors {errs}')
        await b.close()
asyncio.run(main())
sys.exit(1 if bad else 0)
