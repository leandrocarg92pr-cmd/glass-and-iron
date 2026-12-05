# preamp stage: the app against ngspice (same tube law), and its place in the app
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, json, re, subprocess, sys
from playwright.async_api import async_playwright
bad = []
def check(name, ok, info=''):
    print(('pass ' if ok else 'FAIL ') + name + ' ' + str(info))
    if not ok: bad.append(name)
def spice(f):
    return subprocess.run([NGSPICE, '-b', f], capture_output=True, text=True, timeout=250).stdout
app = json.loads(subprocess.run(['node', 'tests/extra/pre.js', tmp('c_pre.cir'), tmp('c_pre1.cir')], capture_output=True, text=True, check=True).stdout)
out = spice(tmp('c_pre.cir'))
def val(k): return float(re.search(r'^' + re.escape(k) + r'\s*=\s*(\S+)', out, re.M).group(1))
for name, a, s, tol in [('plate voltage', app['Vp'], val('v(p1)'), 0.001), ('cathode voltage', app['Vk'], val('v(k1)'), 0.001), ('preamp gain', app['gain'], val('gpre'), 0.002),
                        ('driver gain', app['drvGain'], val('gdrv'), 0.002), ('driver input resistance', app['Rin'], val('rin1'), 0.003), ('coupling corner', app['fl'], val('fl'), 0.01)]:
    check(name, abs(a / s - 1) < tol, f'app {a:.6g} ngspice {s:.6g}')
thd = float(re.search(r'THD:\s*(\S+) %', spice(tmp('c_pre1.cir'))).group(1))
check('preamp distortion, stage on its own', abs(app['thd'] / thd - 1) < 0.02, f"app {app['thd']:.5f} % ngspice {thd:.5f} %")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1450, 'height': 1000}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        await pg.select_option('#classicD', '6v6pp'); await pg.wait_for_timeout(2500)
        rows = lambda: pg.evaluate("[...document.querySelectorAll('#diagBox tr[class^=dg-]')].map(r=>[r.className.split(' ')[0].slice(3), r.innerText.replace(/\\s+/g,' ')])")
        def row(R, n): return next((r for r in R if n in r[1]), None)
        order = await pg.evaluate("[...document.querySelectorAll('#tubeBand [data-ttab]')].map(b=>b.dataset.ttab).join()")
        check('tabs in workflow order, analysis last', order == 'conn,op,pre,drv,gain,fit,lib,ana', order)
        R = await rows(); s = row(R, 'Input sensitivity')
        check('classic: input sensitivity blue', s and s[0] == 'blue', s and s[1][:70])
        check('classic: every check blue, green or info', all(r[0] in ('blue', 'green', 'info') for r in R), [r for r in R if r[0] not in ('blue', 'green', 'info')])
        check('preamp diagnostics listed', all(row(R, n) for n in ('Preamp headroom', 'Preamp plate dissipation', 'Preamp distortion')))
        card = await pg.inner_text('section.card:has(#cResp)'); check('stage response names the preamp', 'preamp' in card)
        await pg.click('[data-ttab="gain"]'); await pg.wait_for_timeout(800)
        g = [float(x) for x in await pg.evaluate("[...document.querySelectorAll('#gainBox table tr')].slice(1).map(r=>r.cells[2].innerText.replace(/[^0-9.]/g,''))")]
        check('five rows in the gain chain, preamp first', len(g) == 5 and 'Preamp' in await pg.inner_text('#gainBox table'), g)
        sens = await pg.evaluate("(()=>{const c=gainChain(); return [c.vin/Math.SQRT2, c.st[0].vout/c.st[0].vin, c.st[1].vin]})()")
        await pg.click('[data-ttab="pre"]'); await pg.wait_for_timeout(600); await pg.click('#pOn'); await pg.wait_for_timeout(1500)
        R = await rows(); s = row(R, 'Input sensitivity'); off = await pg.evaluate("gainChain().vin/Math.SQRT2")
        check('preamp off: sensitivity is the driver input', abs(off * math_sq2 - sens[2]) < 0.01 and s[0] == 'green' and not row(R, 'Preamp headroom'), (off, sens))
        check('preamp divides the sensitivity by its gain', abs(off / sens[0] / sens[1] - 1) < 0.02, (off / sens[0], sens[1]))
        await pg.click('#pOn'); await pg.wait_for_timeout(1500)
        await pg.fill('[data-pv="Cc"]', '0.0001'); await pg.wait_for_timeout(1500)
        R = await rows(); s = row(R, 'Tube stage low'); check('a tiny coupling capacitor raises the stage low corner', s and s[0] not in ('blue',), s and s[1][:70])
        # a session saved before the preamp existed
        await pg.evaluate("localStorage.setItem('txdesign-ui', JSON.stringify({set:{bootLast:true}}))")
        await pg.fill('[data-pv="Cc"]', '0.1'); await pg.wait_for_timeout(2000)
        old = await pg.evaluate("(()=>{const o=JSON.parse(localStorage.getItem('txdesign-v1')); Object.values(o.stores).forEach(s=>{if(s&&s.tube)delete s.tube.pre}); return JSON.stringify(o)})()")
        await pg.add_init_script("if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('txdesign-v1'," + json.dumps(old) + ")}")
        await pg.reload(); await pg.wait_for_timeout(2500)
        n = await pg.evaluate("document.querySelectorAll('#readout .ro').length")
        await pg.click('[data-ttab="pre"]'); await pg.wait_for_timeout(800)
        on = await pg.is_checked('#pOn'); R = await rows()
        check('older session loads with the preamp off', not on and n == 8 and not row(R, 'Preamp headroom') and row(R, 'Input sensitivity')[0] == 'green', (on, n))
        check('no page errors', not errs, errs)
        await b.close()
math_sq2 = 2 ** 0.5
asyncio.run(main())
sys.exit(1 if bad else 0)
