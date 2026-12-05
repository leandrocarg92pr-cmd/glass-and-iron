# Linear pentode two-port (task 002): acceptance conductances, screen winding, constant beta against the previous release,
# ngspice on the exported subcircuit, and the Connection tab in both source forms and every screen feed
from txpaths import APP, repo, tmp, fr, NGSPICE
import asyncio, json, re, subprocess, sys
from playwright.async_api import async_playwright
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
def rel(a, b): return abs(a / b - 1) if b else abs(a)
AYUMI = json.load(open(repo('user-folder/Tube library/single files/6V6 (Ayumi).tube.json'), encoding='utf-8'))['model']
# extraction (constant beta row), currents and run() of the release before task 002: 6V6 (Ayumi), V_b 322, V_s 262, 30 mA, k = 0.4
OLD = {
 "tangent": {"X": {"gm": 0.003290010897802134, "rp": 97715.59829130303, "mus": 8.87240203788018, "Vco": -25.741727606230178, "Rk": 843.5141497544682, "k2": 0.0955814387336475, "V2r": 262},
  "pts": [[0.03, 0.002867443162009425], [0.07113099408879497, 0.006798802753561599], [0.0748712724540483, 0.007156303940976847], [0.017782748522198744, 0.0016997006883903998], [0, 0]], "P1max": 5.0244904770592855, "thd": 2.2239539040521388},
 "secant": {"X": {"gm": 0.004887999033548073, "rp": 97715.59829130303, "mus": 8.87240203788018, "Vco": -23.08814156386793, "Rk": 843.5141497544682, "k2": 0.0955814387336475, "V2r": 262},
  "pts": [[0.02999999999999999, 0.0028674431620094236], [0.07113099408879497, 0.006798802753561599], [0.09727207459007058, 0.00929740483792562], [0.017782748522198744, 0.0016997006883903998], [0, 0]], "P1max": 7.232178255975534, "thd": 4.206293373098982}}
T = dict(model=AYUMI, topo='PP', Vb=322, Vs=262, Iq=0.03, Raa=8000, x=0, c=0, drive=1)
JS = """(T) => {
  const K = { ...T, model: TUBE.PRESETS['6V6GT'] }, out = {};
  for (const [n, P] of [['koren', K], ['ayumi', T]]) for (const sr of ['own', 'beta']) {
    const X = TUBE.extractLin(P, 'tangent', sr), q = TUBE.linPorts(X), b = TUBE.solveBias(P);
    out[n + sr] = { ...q, IS: TUBE.currents(P.model, b.vg, 262, 322)[1], ISlin: TUBE.currents(X, b.vg, 262, 322)[1], IPlin: TUBE.currents(X, b.vg, 262, 322)[0] };
  }
  const X = TUBE.extractLin(T, 'tangent', 'own'), q = TUBE.linPorts(X), P4 = { ...T, x: 0.4 }, b = TUBE.solveBias(P4);
  out.wind = { G: q.gpp + 0.4 * (q.gps + q.gsp) + 0.16 * q.gss, gf: q.gmp + 0.4 * q.gms, lin: TUBE.smallSignal({ ...P4, model: X }, b.vg), full: TUBE.smallSignal(P4, b.vg) };
  const S = TUBE.extractLin(T, 'secant', 'own'), s = TUBE.linPorts(S);
  out.sec = { f: s.gmp / q.gmp, fs: s.gms / q.gms, same: ['gpp', 'gps', 'gsp', 'gss'].map(k => s[k] / q[k] - 1) };
  // large signal: screen zero when the plate row is cut off, untouched by the knee
  out.large = { knee: TUBE.currents(S, 0, 262, 15), free: TUBE.currents({ ...S, Rk: 0 }, 0, 262, 15), off: TUBE.currents(S, S.Vco - 40, 262, 322) };
  out.old = {};
  for (const m of ['tangent', 'secant']) {
    const Y = TUBE.extractLin(P4, m, 'beta'), bb = TUBE.solveBias({ ...P4, model: Y });
    const pts = [[bb.vg, 262, 322], [0, 262, 60], [0, 230, 200], [bb.vg + 8, 250, 15], [bb.vg - 30, 262, 500]].map(p => TUBE.currents(Y, ...p));
    const noRow = { ...Y }; delete noRow.srow;   // a model saved without the choice
    const r = TUBE.run({ ...P4, model: noRow, vpk: null, drive: 1, vfull: null, bmode: 'fixed' });
    out.old[m] = { X: Y, pts, P1max: r.P1max, thd: r.thd };
  }
  return out;
}"""
NET = """([T, sr]) => { const X = TUBE.extractLin(T, 'secant', sr), b = TUBE.solveBias({ ...T, model: X });
  const pts = [[b.vg, 322, 262], [b.vg + 1, 272, 242], [0, 20, 262], [X.Vco - 40, 322, 262]], l = ['linear two-port', TUBE.spiceSubckt(X, 'T1')];
  pts.forEach(([g, p, s], i) => l.push(`VP${i} p${i} 0 ${p}`, `VS${i} s${i} 0 ${s}`, `VG${i} g${i} 0 ${g}`, `X${i} p${i} s${i} g${i} 0 T1`));
  l.push('.options gmin=1e-15', '.control', 'set numdgt=10', 'op', ...pts.flatMap((_, i) => [`print i(vp${i})`, `print i(vs${i})`]), '.endc', '.end');
  return [l.join('\\n'), pts.map(([g, p, s]) => [p, ...TUBE.currents(X, g, s, p)])]; }"""

# the design state is private to the app: read it back from what it saves, and through its own functions
LIN = "JSON.parse(localStorage.getItem('txdesign-v1')).stores['OPT-PP-EI'].tube.lin"
RUN = "(()=>{ const P = tubeParams(), r = TUBE.run({ ...P, vpk: null, drive: 1 }); return { P1: r.P1max, G: r.ss.G, gf: r.ss.gf, x: P.x, c: P.c, srow: P.model.srow, q: TUBE.linPorts(P.model) }; })()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1450, 'height': 1000}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        ev = pg.evaluate
        o = await ev(JS, T)
        # acceptance table, tangent, 0.5 %  (g_mp, g_ms mA/V; the rest uA/V; I_S mA)
        for key, name, ref in [('korenown', '6V6GT Koren', [3.548, 0.4384, 4.137, 400.7, 0, 44.96, 2.861]), ('ayumiown', '6V6 (Ayumi)', [3.290, 0.3145, 10.23, 370.8, -0.699, 36.37, 2.867])]:
            q = o[key]; v = [q['gmp'] * 1e3, q['gms'] * 1e3, q['gpp'] * 1e6, q['gps'] * 1e6, q['gsp'] * 1e6, q['gss'] * 1e6, q['IS'] * 1e3]
            need(all(rel(a, r) < 0.005 if r else abs(a) < 1e-3 for a, r in zip(v, ref)), name + ' partials ' + ', '.join(f'{a:.4g}' for a in v))
            need(rel(q['ISlin'], q['IS']) < 1e-9 and rel(q['IPlin'], 0.03) < 1e-6, name + ' linear model passes through Q')
        q = o['ayumibeta']
        need(rel(q['gsp'] * 1e6, 0.978) < 0.005 and rel(q['gss'] * 1e6, 35.44) < 0.005 and rel(q['gms'] * 1e3, 0.3145) < 0.005, f"constant beta row: g_sp {q['gsp']*1e6:+.4f}, g_ss {q['gss']*1e6:.3f} uA/V, g_ms {q['gms']*1e3:.4f} mA/V")
        w = o['wind']
        need(rel(w['G'] * 1e6, 164.1) < 0.001 and rel(w['gf'] * 1e3, 3.416) < 0.001, f"winding k 0.4: G {w['G']*1e6:.2f} uS, g_f {w['gf']*1e3:.4f} mA/V")
        need(rel(w['lin']['G'], w['G']) < 0.001 and rel(w['lin']['gf'], w['gf']) < 0.001, 'smallSignal on the linear model matches the formula to 0.1 %')
        need(rel(w['lin']['G'], w['full']['G']) < 0.01 and rel(w['lin']['gf'], w['full']['gf']) < 0.01, 'linear model matches the full model to 1 %')
        s = o['sec']
        need(s['f'] > 1.05 and rel(s['f'], s['fs']) < 1e-9 and max(map(abs, s['same'])) < 1e-9, f"secant: g_mp and g_ms stretched by {s['f']:.4f}, the other four tangent")
        L = o['large']
        need(L['knee'][0] < L['free'][0] and abs(L['knee'][1] - L['free'][1]) < 1e-15 and L['off'] == [0, 0], 'knee limits the plate only; both rows zero at plate cutoff')
        for m in ('tangent', 'secant'):
            a, r = o['old'][m], OLD[m]
            e = max([rel(a['X'][k], r['X'][k]) for k in r['X']] + [rel(x, y) for p1, p2 in zip(a['pts'], r['pts']) for x, y in zip(p1, p2)] + [rel(a['P1max'], r['P1max']), rel(a['thd'], r['thd'])])
            need(e < 1e-9, f'constant beta and models without the choice reproduce the previous release, {m} (worst {e:.1e})')
        # ngspice on the exported subcircuit: at Q, moved, inside the knee, cut off
        for sr in ('own', 'beta'):
            net, pts = await ev(NET, [T, sr])
            f = tmp(f'c38_{sr}.cir'); open(f, 'w').write(net)
            out = subprocess.run([NGSPICE, '-b', f], capture_output=True, text=True, timeout=120).stdout
            val = lambda k: -float(re.search(re.escape(k) + r'\s*=\s*(\S+)', out).group(1))
            worst = 0; shown = []
            for i, (vp, ip, ig2) in enumerate(pts):
                for name, app in [('p', ip), ('s', ig2)]:
                    sp = val(f'i(v{name}{i})')
                    if name == 'p': sp -= vp / 1e9    # RAK, 1 G across plate and cathode, belongs to the netlist
                    worst = max(worst, rel(sp, app) if app > 1e-6 else abs(sp - app) / 1e-3); shown.append(f'{sp*1e3:.4f}/{app*1e3:.4f}')
            need(worst < 0.001, f'ngspice, {sr} screen row (worst {worst:.1e}) mA ngspice/app ' + ' '.join(shown[:4]))
        # the Connection tab
        await pg.select_option('#classicD', '6v6pp'); await pg.wait_for_timeout(2500)
        await pg.click('#tubeBand [data-lin="lin"]'); await pg.wait_for_timeout(2500)
        need((await ev(LIN))["srow"] == 'own', 'a new linear model takes own screen slopes')
        read = lambda: ev("Object.fromEntries([...document.querySelectorAll('#tubeBand [data-tl],#tubeBand [data-ld]')].map(i=>[i.dataset.tl||i.dataset.ld, +i.value]))")
        await pg.click('[data-linf="nort"]'); await pg.wait_for_timeout(500); N = await read()
        await pg.click('[data-linf="thev"]'); await pg.wait_for_timeout(500); V = await read()
        e = max(rel(V['mu'], N['gm'] * N['rp']), rel(V['mups'], N['gps'] * N['rp'] / 1000), rel(V['musg'], N['gms'] * N['rs']), rel(V['musp'], N['gsp'] * N['rs'] / 1000),
                rel(V['rp'], N['rp']), rel(V['rs'], N['rs']), rel(V['gmV'], N['gm']), rel(V['gps'], N['gps']), rel(V['gms'], N['gms']), rel(V['gsp'], N['gsp']))
        need(e < 2e-3, f'voltage-source and current-source fields agree (worst {e:.1e})')
        txt = await pg.inner_text('#tRead')
        need(all(t in txt for t in ('Plate, voltage form', 'Screen, current form', 'own slopes')) and 'Screen winding k' not in txt, 'readout: both rows in both forms, no winding line for a fixed screen')
        async def typed(**v):
            for k, x in v.items(): await pg.fill(f'[data-tl="{k}"]', x); await pg.press(f'[data-tl="{k}"]', 'Tab'); await pg.wait_for_timeout(900)
            await pg.wait_for_timeout(900); return await ev(LIN)
        L0 = await ev(LIN); L1 = await typed(rp='50')
        need(rel(L1['rp'], 5e4) < 1e-9 and rel(L1['gm'] * L1['rp'], L0['gm'] * L0['rp']) < 1e-9 and rel(L1['mus'], L0['mus']) < 1e-9 and L1['gms'] == L0['gms'] and not L1['auto'], 'voltage form: typing r_p keeps the mu values')
        L2 = await typed(rs='20')
        need(rel(L2['gms'] / L2['gss'], L1['gms'] / L1['gss']) < 1e-9 and rel(L2['gss'], 5e-5) < 1e-9, 'voltage form: typing r_s keeps mu_sg and mu_sp')
        await pg.click('[data-linf="nort"]'); await pg.wait_for_timeout(500)
        L3 = await typed(gm='5', rp='80')
        need(rel(L3['gm'] / L3['mus'], L2['gm'] / L2['mus']) < 1e-9 and L3['gms'] == L2['gms'] and rel(L3['gm'], 5e-3) < 1e-9, 'current form: typing g_mp and r_p keeps g_ps and the screen row')
        L4 = await typed(gsp='-0.5')
        need(rel(L4['gsp'], -5e-7) < 1e-9, 'a negative g_sp can be typed')
        # switching the row with typed values keeps the typed plate row
        await pg.select_option('#tLinS', 'beta'); await pg.wait_for_timeout(1800)
        L5 = await ev(LIN)
        need(L5['srow'] == 'beta' and rel(L5['gm'], 5e-3) < 1e-9 and await ev("tubeParams().model.srow") == 'beta' and await pg.locator('[data-tl="k2"]').count() == 1, 'constant beta selectable, typed plate row kept')
        await pg.select_option('#tLinS', 'own'); await pg.wait_for_timeout(1000)
        await pg.check('#tLinAuto'); await pg.wait_for_timeout(1800)
        # every screen feed
        for md in ('pent', 'ul', 'wind', 'tri'):
            await pg.select_option('#sG2', md); await pg.wait_for_timeout(2500)
            r = await ev(RUN)
            x, q = r['x'], r['q']; G = q['gpp'] + x * (q['gps'] + q['gsp']) + x * x * q['gss']; txt = await pg.inner_text('#tRead')
            need(r['P1'] > 1 and r['srow'] == 'own' and (r['c'] > 0 or (rel(r['G'], G) < 0.001 and rel(r['gf'], q['gmp'] + x * q['gms']) < 0.001)) and ('Screen winding k' in txt) == (x > 0),
                 f"screen feed {md}: k {x:.2f}, {r['P1']:.1f} W, G {r['G']*1e6:.1f} uS against {G*1e6:.1f}")
            if md == 'ul':
                await pg.locator('.linbox').screenshot(path=fr('c38_box_nort.png'))
                await pg.locator('#tRead .tblk', has_text='Linear model in use').screenshot(path=fr('c38_read.png'))
                await pg.click('[data-linf="thev"]'); await pg.wait_for_timeout(500); await pg.locator('.linbox').screenshot(path=fr('c38_box_thev.png')); await pg.click('[data-linf="nort"]')
        v = await ev(f"[stageFromOPT().P1, {RUN}.P1]")
        need(rel(v[0], v[1]) < 0.01, f'power transformer link uses the same two-port ({v[0]:.2f} W, {v[1]:.2f} W)')
        # a design saved before the screen row had its own slopes
        old = await ev("""(()=>{ const o = JSON.parse(localStorage.getItem('txdesign-v1'));
          o.stores['OPT-PP-EI'].tube.lin = { on: true, form: 'thev', method: 'secant', auto: false, gm: 0.004, rp: 90000, mus: 9, Vco: -22, Rk: 800, k2: 0.1, V2r: 262, tri: false };
          o.key = 'OPT-PP-EI'; return JSON.stringify(o) })()""")
        c2 = await b.new_context(viewport={'width': 1450, 'height': 1000}); p2 = await c2.new_page()
        p2.on('pageerror', lambda e: errs.append(str(e)[:300]))
        await p2.add_init_script("localStorage.setItem('txdesign-test-alltabs','1'); localStorage.setItem('txdesign-ui', JSON.stringify({set:{bootLast:true}})); localStorage.setItem('txdesign-v1'," + json.dumps(old) + ")")
        await p2.goto(APP); await p2.wait_for_timeout(3000)
        r = await p2.evaluate("(()=>{ const M = tubeParams().model; return [M.type, M.srow, M.gm, TUBE.currents(M, -10, 262, 300)] })()")
        ip = 0.004 * (-10 + 22) + 300 / 90000
        need(r[0] == 'lin' and r[1] == 'beta' and r[2] == 0.004 and rel(r[3][0], ip) < 1e-12 and rel(r[3][1], 0.1 * ip) < 1e-12, f'an older saved linear model loads as constant beta, values unchanged {r[:3]}')
        need(await p2.locator('#tLinS').input_value() == 'beta', 'and the screen row selector shows it')
        await c2.close()
        # a triode keeps the single source
        await pg.select_option('#sPreset', '300B'); await pg.wait_for_timeout(3000)
        info = await ev("(()=>{ const M = tubeParams().model; return [M.type, M.tri, M.srow || '', M.gm > 0] })()")
        need(await pg.locator('#tLinS').count() == 0 and await pg.locator('.linsvg svg').count() == 1 and info == ['lin', True, '', True], f'triode: one source, no screen row {info}')
        await pg.locator('.linbox').screenshot(path=fr('c38_box_tri.png'))
        need(not errs, f'no page errors {errs}')
        await b.close()
asyncio.run(main())
sys.exit(1 if bad else 0)
