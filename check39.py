# Single-ended cathode drive (task 003): the acceptance table (linear case, 0.1 %), the default 300B / ECC99 case for both
# drivers against ngspice with the same tube laws (DC points, A and Z_o within 1 %), and the Driver tab in the app
from txpaths import APP, tmp, fr, NGSPICE
import asyncio, json, re, subprocess, sys
from playwright.async_api import async_playwright
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
def rel(a, b): return abs(a / b - 1) if b else abs(a)
# mode, R_ip, R_is, k_fb: A, Z_o, Z_in,k, driver load (mu_o 4, r_po 1 k, R'_L 2 k, mu_d 20, r_pd 7 k, n_i 2)
REF = [('cc', 0, 0, 0, 8.5106, 9750, 600, 2400), ('cc', 0, 0, 0.1, 7.9681, 6964.3, 760, 3040), ('cf', 0, 0, 0, 1.3937, 1416.7, 600, 2400), ('cf', 0, 0, 0.1, 1.1293, 1011.9, 760, 3040),
       ('cc', 400, 100, 0, 7.8431, 10750, 600, 3200), ('cc', 400, 100, 0.1, 7.3801, 7678.6, 760, 3840), ('cf', 400, 100, 0, 1.0782, 2416.7, 600, 3200), ('cf', 400, 100, 0.1, 0.9128, 1726.2, 760, 3840)]
o = json.loads(subprocess.run(['node', 'tests/extra/kdrv.js', tmp('c39_cc.cir'), tmp('c39_cf.cir')], capture_output=True, text=True, check=True).stdout)
for ref in REF:
    r = next(x for x in o['table'] if (x['mode'], x['Rip'], x['Ris'], x['kfb']) == ref[:4])
    e = max(rel(r['A'], ref[4]), rel(r['Zo'], ref[5]), rel(r['Zk'], ref[6]), rel(r['Ld'], ref[7]))
    need(e < 1e-3, f"{ref[0]} R_ip/R_is {ref[1]}/{ref[2]} k_fb {ref[3]}: A {r['A']:.4f} Z_o {r['Zo']:.1f} Z_in,k {r['Zk']:.1f} load {r['Ld']:.0f} (worst {e:.1e})")
# ngspice: the same circuit, same tube laws
for k, c in o['cases'].items():
    out = subprocess.run([NGSPICE, '-b', tmp(f"c39_{k}.cir")], capture_output=True, text=True, timeout=250).stdout
    v = lambda n: float(re.search(r'^' + re.escape(n) + r'\s*=\s*(\S+)', out, re.M).group(1))
    try:
        pairs = [('driver current', c['d']['I'], v('i(v.x1.vpd)')), ('driver cathode', c['d']['Vk'], v('v(x1.dk)')),
                 ('driver plate', c['d']['Vp'], v('v(x1.bdp)' if k.startswith('cf') else 'v(x1.dp)')),
                 ('output current', c['o']['I'], v('i(v.x1.vpo)')), ('output cathode', c['o']['Vk'], v('v(x1.kk)')), ('A', c['A'], v('vm(pa1)')), ('Z_o', c['Zo'], v('vm(pa2)'))]
    except AttributeError:
        need(False, f'{k}: ngspice output readable'); print(out[-1500:]); continue
    e = max(rel(a, s) for _, a, s in pairs)
    need(c['ok'] and e < 0.01, f"300B / ECC99 {k}: " + ', '.join(f'{n} {a:.5g}/{s:.5g}' for n, a, s in pairs) + f' (app/ngspice, worst {e:.1e})')
need(o['cases']['cc']['Pd'] < 3.5 and o['cases']['cf']['Pd'] < 3.5 and o['cases']['cc']['Po'] < 40 and o['cases']['cc']['d']['Rk'] > 0 and o['cases']['cf']['d']['VG'] < 0,
     f"default operating points within ratings: driver {o['cases']['cc']['Pd']:.2f} / {o['cases']['cf']['Pd']:.2f} W of 3.5 W, 300B {o['cases']['cc']['Po']:.1f} W of 40 W")

READ = "[...document.querySelectorAll('#tRead .tblk tr')].map(r => [r.cells[0].innerText, r.cells[1].innerText])"
ENG = "(() => { const D = kdParams(), R = TUBE.kdrvQ(D); return { A: R.ss.A, Zo: R.ss.Zo, Zk: R.ss.Zk, Ld: R.ss.Ld, Id: R.d.I, Io: R.o.I, VG: R.o.VG }; })()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1450, 'height': 1100}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(APP); await pg.wait_for_timeout(2000)
        await pg.locator('header button', has_text='Single-ended').first.click(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('[data-ttab=conn]').click()"); await pg.wait_for_timeout(500)
        await pg.select_option('#sPreset', '300B'); await pg.wait_for_timeout(2000)
        run0 = await pg.evaluate("(() => { const r = TUBE.run({ ...tubeParams(), vpk: null, drive: 1 }); return [r.P1max, r.thd] })()")
        # task 006: the cathode-driven stage is a topology of the Connection card (it was a Driver-tab option)
        need(await pg.locator('[data-stopo=CD]').count() == 1, 'single-ended: the cathode-driven topology offered in the Connection card')
        await pg.click('[data-stopo=CD]'); await pg.wait_for_timeout(3000)
        for mode in ('cc', 'cf'):
            await pg.evaluate("document.querySelector('[data-ttab=conn]').click()"); await pg.wait_for_timeout(500)
            await pg.click(f'[data-dkm="{mode}"]'); await pg.wait_for_timeout(1200)
            for kfb in ('0', '0.1'):
                await pg.evaluate("document.querySelector('[data-ttab=conn]').click()"); await pg.wait_for_timeout(500)
                await pg.fill('[data-cv="kfb"]', kfb); await pg.wait_for_timeout(1200)
                sch = await pg.locator('#schemFig svg.schem').count()
                await pg.evaluate("document.querySelector('[data-ttab=ana]').click()"); await pg.wait_for_timeout(1200)
                rows = dict(await pg.evaluate(READ)); e = await pg.evaluate(ENG)
                num = lambda key: float(re.sub(r'[^0-9.\-]', '', rows[key].split('×')[0].split('(')[0].replace('k', '')))
                A = num('Gain A, driver grid to output plate')
                need(rel(A, e['A']) < 2e-3 and sch == 1 and 'Cathode drive, large signal' in await pg.inner_text('body'),
                     f"app, {mode}, k_fb {kfb}: table A {A} against the engine {e['A']:.4f}; schematic and the large-signal table shown")
            if mode == 'cc': await pg.locator('#tRead').screenshot(path=fr('c39_cc.png'))
        run1 = await pg.evaluate("(() => { const r = TUBE.run({ ...tubeParams(), vpk: null, drive: 1 }); return [r.P1max, r.thd] })()")
        need(run0 == run1, f'the output stage results do not change with cathode drive ({run0[0]:.3f} W)')
        await pg.evaluate("document.querySelector('[data-ttab=ana]').click()"); await pg.wait_for_timeout(1500)
        ana = await pg.inner_text('#tubeBand')
        need('Cathode drive' in ana and 'Drive stage' in ana and 'Whole stage' in ana, 'Analysis tab: the cathode-driven tables, grouped (drive stage, whole stage)')
        # a pentode output (not triode-connected) is refused with a message
        await pg.evaluate("document.querySelector('[data-ttab=conn]').click()"); await pg.wait_for_timeout(500)
        await pg.select_option('#sPreset', '6V6GT'); await pg.wait_for_timeout(2000)
        await pg.evaluate("document.querySelector('[data-ttab=op]').click()"); await pg.wait_for_timeout(800)
        need('needs a triode or a triode-connected output tube' in await pg.inner_text('#tubeBand'), 'a pentode output asks for a triode or triode connection')
        need(not errs, f'no page errors {errs}')
        await b.close()
asyncio.run(main())
sys.exit(1 if bad else 0)
