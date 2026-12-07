# Cathode drive with a pentode or tetrode output (task 007): the engine against live ngspice for every screen feed (small signal,
# large signal, screen current waveform, one A2 case), then the UI: screen controls, schematic, screen readouts and diagnostics
# against the engine's own values, windings as for grid drive, Spanish, screenshots
from tests.wait import quiet, until
from tests.kdpent import FEEDS, ROWS, settle, tab, start, feed, diag
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from txpaths import repo, tmp, fr, NGSPICE
from serve import app_url
import asyncio, json, math, re, subprocess
from concurrent.futures import ThreadPoolExecutor
sys.stdout.reconfigure(encoding='utf-8')
from playwright.async_api import async_playwright
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
close = lambda a, b, rel: abs(a - b) <= rel * abs(b)

# ---------- 1. engine against ngspice: driver EL34T 400 V, n_i 2, R_ip 200, R_is 40; output EL34 (Ayumi) 400 V, 60 mA, 3500 ohm
JS = r'''
const fs = require('fs'), T = require(process.argv[1]), lib = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const l = Array.isArray(lib) ? lib : (lib.tubes || lib.items), M = l.find(t => t.name === 'EL34 (Ayumi)').model;
const mk = (feed, x, Vs, ref, ex = {}) => ({ mode: 'cc', model: T.KD_POWER.EL34T, Vb: 400, Iq: 0.035, ni: 2, Rip: 200, Ris: 40, kfb: 0, s: -1, ...ex, out: { model: M, Vb: 400, Iq: 0.06, RL: 3500, g2feed: feed, x, Vs, g2ref: ref } });
const cases = { 'pent gnd': mk('pent', 0, 400, 'gnd'), 'pent cath': mk('pent', 0, 400, 'cath'), 'ul 43%': mk('ul', 0.43, 400, 'gnd'), 'wind gnd': mk('wind', 0.2, 300, 'gnd'), 'wind cath': mk('wind', 0.2, 300, 'cath'),
  'pent A2': mk('pent', 0, 400, 'gnd', { Iq: 0.06, ni: 3 }) };
const o = {};
for (const [n, D] of Object.entries(cases)) {
  const R = T.kdrvQ(D), a2 = n === 'pent A2', m = T.kdrvMax(D, R, { a2, N: 64 }), X = T.kdrvLarge(D, R, m.vmax);
  o[n] = { A: R.ss.A, Zo: R.ss.Zo, I: R.o.I, I2: R.o.I2, vmax: m.vmax, ok: R.ok && X.ok, Po: X.Po, thd: X.thd, ig2: X.ig2, igMax: X.igMax, net: T.kdrvNetlist(D, R), tran: T.kdrvTranNetlist(D, R, m.vmax) };
}
// I_o is the plate current for a screen feed and the strapped tube's whole current for the triode strap: match the currents
const ul1 = mk('ul', 1, 400, 'gnd'), tri = mk('tri', 1, 400, 'gnd', {}); tri.out.Iq = T.kdrvQ(ul1).o.Ik; const run = D => { const R = T.kdrvQ(D), X = T.kdrvLarge(D, R, 10); return [R.ss.A, R.ss.Zo, R.o.VG, X.Po, X.thd]; };
o.strap = [run(tri), run(ul1)];
process.stdout.write(JSON.stringify(o));
'''
o = json.loads(subprocess.run(['node', '-e', JS, repo('tube.js'), repo('out/spice-tube-library.json')], capture_output=True, text=True, check=True).stdout)

def spice(name, net):
    f = tmp(name); open(f, 'w').write(net)
    return subprocess.run([NGSPICE, '-b', f], capture_output=True, text=True, timeout=400).stdout
def val(out, k):
    m = re.search(r'^' + re.escape(k) + r'\s*=\s*([-\d.eE+]+)', out, re.M)
    return float(m.group(1)) if m else float('nan')
def run(item):
    i, (name, c) = item
    ac = spice(f'c45_{i}.cir', c['net'])
    dat = tmp(f'c45_{i}.dat')
    tr = spice(f'c45_{i}t.cir', c['tran'].replace('.endc', f'wrdata {dat} isc ipl\n.endc'))
    return name, c, ac, tr, [[float(v) for v in r.split()] for r in open(dat).read().split('\n') if r.strip()]

# the numbers of the first full run: a change of the model shows here
PIN = {'pent gnd': (23.1645, 77373, 8.972, 15.51), 'pent cath': (25.6031, 105115, 13.372, 18.08), 'ul 43%': (20.4637, 13604, 10.290, 15.11),
       'wind gnd': (22.5221, 25549, 9.773, 15.53), 'wind cath': (24.3088, 23626, 13.956, 17.69), 'pent A2': (None, None, 32.74, 25.66)}
cases = [(n, o[n]) for n in PIN]
with ThreadPoolExecutor(2) as ex:
    res = list(ex.map(run, enumerate(cases)))
print('case       | A app / ng        | Z_o app / ng (ohm) | P_o app / tran (W) | THD app / tran (%) | i_g2 worst, % of peak')
for name, c, ac, tr, rows in res:
    A, Zo = val(ac, 'vm(pa1)'), val(ac, 'vm(pa2)')
    Po, thd = val(tr, 'po'), float((re.search(r'THD:\s*([\d.eE+-]+)', tr) or [0, 'nan'])[1])
    t, s, N = [r[0] for r in rows], [r[1] for r in rows], len(c['ig2'])
    def at(x):
        lo, hi = 0, len(t) - 1
        while hi - lo > 1:
            md = (lo + hi) // 2
            lo, hi = (md, hi) if t[md] <= x else (lo, md)
        return s[lo] + (s[hi] - s[lo]) * (x - t[lo]) / (t[hi] - t[lo])
    ng = [at(0.698 + 1e-3 * k / N) for k in range(N)]
    err = 100 * max(abs(a - b) for a, b in zip(ng, c['ig2'])) / max(ng)
    print(f"{name:10} | {c['A']:.4f} / {A:.4f} | {c['Zo']:.0f} / {Zo:.0f} | {c['Po']:.3f} / {Po:.3f} | {c['thd']:.2f} / {thd:.2f} | {err:.2f}")
    need(c['ok'] and close(c['A'], A, 0.01) and close(c['Zo'], Zo, 0.01), f'{name}: A and Z_o within 1 % of ngspice')
    need(close(c['Po'], Po, 0.05) and close(c['thd'], thd, 0.10), f'{name}: P_o within 5 %, THD within 10 % of the ngspice transient')
    need(err <= 5, f'{name}: screen current waveform within 5 % of peak ({err:.2f} %)')
    pA, pZ, pP, pT = PIN[name]
    need((pA is None or (close(c['A'], pA, 1e-4) and close(c['Zo'], pZ, 1e-3))) and close(c['Po'], pP, 2e-3) and close(c['thd'], pT, 5e-3), f'{name}: the pinned values')
need(o['pent A2']['igMax'] > 0.005, f"A2 case draws grid current ({o['pent A2']['igMax'] * 1e3:.1f} mA peak)")
need(all(close(a, b, 1e-6) for a, b in zip(*o['strap'])), f"a 100 % tap equals the triode strap: {o['strap']}")

# ---------- 2. UI
NOW = r'''(() => { const r = kdRun(), L = kdLarge(), so = stageOut(), X = L.Lmax, s = sessionObj(), st = s.stores[s.key];
  const net = TUBE.kdrvNetlist(r.D, r), tran = TUBE.kdrvTranNetlist(r.D, r, L.vmax);
  return { out: { feed: r.D.out.g2feed || null, ref: r.D.out.g2ref || null, Vs: r.D.out.Vs || 0, Eb: r.D.out.Vb }, saved: st.tube.cd.g2ref, Eb: r.D.out.Vb, I: r.o.I, Ik: r.o.Ik, I2: r.o.I2, Vg2k: r.o.Vg2k || 0, Pg2q: r.Pg2 || 0, Zo: r.ss.Zo,
    scr: !!X.scr, ip: X.ip, ig2: X.ig2 || [], ig2_: X.ig2_ || null, vg2k_: X.vg2k_ || null, Pg2: X.Pg2 || 0, ipm: X.ip_.mean, idm: X.id_.mean, Ebd: r.D.Vb, Po: X.Po,
    so: { Rsrc: so.ss.Rsrc, wind: so.wind }, net: !!net && !!tran, g2pin: !!net && /\bg2\b/.test(net) }; })()'''
W = "(() => { const s = sessionObj(); return (s.stores[s.key].W || []).map(w => [w.id, w.role, w.val === '' ? w.share : w.val, w.I, w.Idc]); })()"
BTNS = "[...document.querySelectorAll('[data-kg2]')].map(b => [b.dataset.kg2, b.getAttribute('aria-pressed'), b.disabled, b.innerText.trim()])"
SCH = "(document.querySelector('.schembox svg') || {}).textContent || ''"
def rms(a):
    m = sum(a) / len(a)
    return math.sqrt(sum((x - m) ** 2 for x in a) / len(a))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'channel': 'msedge'} if os.name == 'nt' else {})); url = app_url(); errs = []
        pg = await b.new_page(viewport={'width': 1450, 'height': 1100})
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(url); await quiet(pg); await start(pg)
        for md, ref in FEEDS:
            tag = f'{md} {ref or ""}'.strip()
            await feed(pg, md, ref)
            btns, sch, n = await pg.evaluate(BTNS), (await pg.evaluate(SCH)).replace('\u200b', ''), await pg.evaluate(NOW)
            if md == 'tri':
                need(not btns and not n['scr'] and n['out']['feed'] is None and 'V_s' not in sch and 'UL tap' not in sch, f'{tag}: no screen selector, the triode path')
            else:
                press = {k: (v == 'true', dis) for k, v, dis, _ in btns}
                need(n['out']['feed'] == md and n['out']['ref'] == ref and press[ref][0] and press['cath'][1] == (md == 'ul'), f'{tag}: feed and decoupling reach the engine; selector {btns}')
                need({'pent': 'Vs ', 'wind': 'screen winding', 'ul': 'to the UL tap'}[md] in sch and ('choke' in sch) == (ref == 'cath'), f'{tag}: schematic shows the screen circuit')
            need(n['net'] and (md == 'tri' or n['g2pin']), f'{tag}: both netlists, with the screen node')
            await tab(pg, 'op')
            rows = {r[0]: r[1] for r in await pg.evaluate(ROWS, '#cdBody') if len(r) >= 2}
            dg = await diag(pg)
            find = lambda name: next((r for r in dg if f' {name} ' in r), '')
            if md == 'tri':
                need(not any(k.startswith('Screen') for k in rows) and not find('Output screen current'), f'{tag}: no screen rows')
            else:
                s = n['ig2_']
                need(rows.get('Screen current, min / mean / max') == f"{s['min']*1e3:.1f} / {s['mean']*1e3:.1f} / {s['max']*1e3:.1f} mA", f"{tag}: screen current row {rows.get('Screen current, min / mean / max')}")
                need(rows.get('Screen to cathode, min / max') == f"{n['vg2k_']['min']:.0f} / {n['vg2k_']['max']:.0f} V" and rows.get('Screen dissipation') == f"{n['Pg2']:.2f} W", f"{tag}: screen voltage {rows.get('Screen to cathode, min / max')}, dissipation {rows.get('Screen dissipation')}")
                need(rows.get('Screen current Ig2, idle') == f"{n['I2']*1e3:.2f} mA" and rows.get('Screen dissipation, idle', '').startswith(f"{n['Pg2q']:.2f} W"), f"{tag}: idle screen rows")
                Pscr = (n['Eb'] if md == 'ul' else n['out']['Vs']) * s['mean']
                eff = 100 * n['Po'] / (n['Eb'] * n['ipm'] + Pscr + n['Ebd'] * n['idm'])
                need(rows.get('Screen supply: current / power') == f"{s['mean']*1e3:.1f} mA / {Pscr:.2f} W" and rows.get('Efficiency Po / (all supplies)') == f'{eff:.1f} %', f'{tag}: screen supply {Pscr:.2f} W, efficiency {eff:.1f} %')
                need(f"{max(n['Pg2q'], n['Pg2']):.2f} W of 8 W" in find('Output screen dissipation with cathode drive'), f'{tag}: screen dissipation diagnostic')
                need(f"{n['Vg2k']:.0f} V of" in find('Output screen voltage against the rating') and f"{n['vg2k_']['max']:.0f} V of" in find('Output peak screen voltage against the rating'), f'{tag}: screen voltage diagnostics')
                need(f"{n['I2']*1e3:.2f} mA idle, {s['mean']*1e3:.2f} mA mean, {s['max']*1e3:.1f} mA peak" in find('Output screen current') and f"{n['vg2k_']['min']:.0f} to {n['vg2k_']['max']:.0f} V" in find('Screen-to-cathode swing'), f'{tag}: screen current and swing diagnostics')
                need(close(n['Ik'], n['I'] + n['I2'], 1e-9), f"{tag}: cathode current {n['Ik']*1e3:.2f} mA = plate + screen")
                w = n['so']['wind']
                both = [a + b2 for a, b2 in zip(n['ip'], n['ig2'])]
                need(close(w['screen']['ac'], rms(n['ig2']), 1e-6) and close(w['screen']['dc'], s['mean'], 1e-6) and close(w['screenPart']['ac'], rms(both), 1e-6) and close(w['plate']['ac'], rms(n['ip']), 1e-6) and n['so']['Rsrc'] == n['Zo'],
                     f"{tag}: transformer: screen {w['screen']['ac']*1e3:.2f} / {w['screen']['dc']*1e3:.2f} mA, R_src = Z_o {n['Zo']:.0f} ohm")
            if md != 'tri':
                await tab(pg, 'op')
                await pg.evaluate("document.querySelector('#tApply').click()"); await settle(pg)
                cd = await pg.evaluate(W)
                ids = [x[0] for x in cd]
                want = {'pent': ['P', 'S'], 'ul': ['P', 'Sg', 'S'], 'wind': ['P', 'G2', 'S']}[md]
                cur = {x[0]: (x[3], x[4]) for x in cd}
                src = {'P': w['plate'], 'Sg': w['screenPart'], 'G2': w['screen']}
                need(ids == want and all(abs(cur[i][0] - src[i]['ac']) < 6e-5 and abs(cur[i][1] - src[i]['dc']) < 6e-5 for i in want[:-1]), f'{tag}: rebuilt windings {cd}')
            if tag in ('wind cath', 'ul gnd'):
                for t in ['conn', 'op']:
                    await tab(pg, t); await pg.locator('#tubeBand').screenshot(path=fr(f"c45_en_{md}_{t}.png"))
        need((await pg.evaluate("(() => { const s = sessionObj(); return s.stores[s.key].tube.cd.g2ref; })()")) == 'cath', 'the decoupling choice is saved in the design (S.tube.cd.g2ref)')
        # Spanish
        await feed(pg, 'wind', 'cath')
        await pg.evaluate("(()=>{const k='txdesign-ui';const u=JSON.parse(localStorage.getItem(k)||'{}');u.set=Object.assign(u.set||{},{lang:'es',bootLast:true});localStorage.setItem(k,JSON.stringify(u));})()")
        await pg.reload(); await quiet(pg); await start(pg); await feed(pg, 'wind', 'cath')
        text = await pg.evaluate("document.querySelector('#tubeBand').innerText")
        btns = await pg.evaluate(BTNS)
        need('Pantalla desacoplada a' in text and [x[3] for x in btns] == ['masa', 'cátodo'], f'Spanish selector {btns}')
        await pg.locator('#tubeBand').screenshot(path=fr('c45_es_conn.png'))
        await tab(pg, 'op'); text = await pg.evaluate("document.querySelector('#cdBody').innerText")
        left = [s for s in ['Screen current', 'Screen to cathode', 'Screen dissipation', 'Screen supply', 'all supplies', 'following the plate', 'Rebuild the windings'] if s in text]
        need(not left and 'Corriente de pantalla' in text, f'Spanish output pane, English left: {left}')
        await pg.locator('#tubeBand').screenshot(path=fr('c45_es_op.png'))
        dg = ' '.join(await diag(pg))
        left = [s for s in ['Output screen', 'Screen-to-cathode', 'screen decoupled', 'all supplies', 'mA idle'] if s in dg]
        need(not left and 'Excursión pantalla' in dg, f'Spanish diagnostics, English left: {left}')
        need(not errs, f'no page errors {errs[:3]}')
        await b.close()
asyncio.run(main())
if bad: print('FAIL', len(bad), 'checks'); sys.exit(1)
print('ALL OK')
