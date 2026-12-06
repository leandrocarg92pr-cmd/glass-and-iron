# Cathode-driven output stage as a topology (task 006): a design saved by task 005 (Driver tab, topology 'kdrv') opens as
# conn 'cd' with the same numbers, the topology selector, the stage result that specifies the output transformer
# (P = P_o, R_src = Z_o), the Voltage driver tab in English and Spanish, the four diagnostic groups, the classic design,
# and screenshots of the Connection card and the Load line card at 1450 and 700 px in both languages; task 006b: the DC balance
# record, the out-of-balance marker and diagnostic, Rebalance, Restore previous, Keep balanced, a typed I_dq (en and es)
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
from txpaths import APP, repo, fr
from serve import app_url
import asyncio, json
sys.stdout.reconfigure(encoding='utf-8')
from playwright.async_api import async_playwright
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
SES = json.load(open(repo('tests/fixtures/kdrv-300b-task005.txsession.json'), encoding='utf-8'))
REF = json.load(open(repo('tests/fixtures/kdrv-300b-task005.ref.json'), encoding='utf-8'))
same = lambda a, b: abs(a - b) <= 1e-6 * max(1, abs(b))
def deep(a, b, path=''):
    if isinstance(b, dict): return [x for k in b for x in deep(a.get(k) if isinstance(a, dict) else None, b[k], path + '.' + k)]
    if isinstance(b, list): return [x for i, v in enumerate(b) for x in deep(a[i] if isinstance(a, list) and i < len(a) else None, v, f'{path}[{i}]')]
    if isinstance(b, (int, float)) and not isinstance(b, bool): return [] if isinstance(a, (int, float)) and same(a, b) else [f'{path}: {a} vs {b}']
    return [] if a == b else [f'{path}: {a} vs {b}']
NOW = r'''(() => { const r = kdRun(), L = kdLarge(), B = kdBal(), X = L.Lmax, pk = o => JSON.parse(JSON.stringify(o)), so = stageOut();
 return { ss: pk(r.ss), d: pk(r.d), o: pk(r.o), Pd: r.Pd, Po: r.Po, vlim: L.vlim, vmax: L.vmax,
  Lmax: { Po: X.Po, thd: X.thd, h2: X.h2, h3: X.h3, fund: X.fund, dcAT: X.dcAT, ip_: X.ip_, id_: X.id_, ik_: X.ik_, vpko_: X.vpko_, vpkd_: X.vpkd_, Pdd: X.Pdd, Pdo: X.Pdo, vi: X.vi },
  bal: { max: B.max, rms: B.rms, d: B.d, th: B.th }, mm: 1e3 * TUBE.kdrvBalance(r.D, r, 'minimax').Idq, mm1: 1e3 * TUBE.kdrvBalance({ ...r.D, alpha: 1 }, r, 'minimax').Idq,
  alpha: r.D.alpha, Idq: 1e3 * r.D.Iq, cd: kdOn(), conn: document.querySelector('[data-stopo=CD]') && document.querySelector('[data-stopo=CD]').getAttribute('aria-pressed'),
  so: so && { P: so.P1max, Rsrc: so.ss.Rsrc, cd: so.cd, ac: so.wind.plate.ac, dc: so.wind.plate.dc, Raa: so.P.Raa },
  el: Object.fromEntries(['P', 'Rsrc', 'Idc', 'Raa'].map(k => [k, +((document.getElementById('f_el_' + k) || {}).value)])) }; })()'''
DIAG = "[...document.querySelectorAll('#diagBox tr')].map(r => r.classList.contains('dgh') ? 'H|' + r.innerText.trim() : (r.className.split(' ')[0] || '') + '|' + r.innerText.replace(/\\s+/g, ' ').slice(0, 120))"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'channel': 'msedge'} if os.name == 'nt' else {})); url = app_url(); errs = []
        pg = await b.new_page(viewport={'width': 1450, 'height': 1100})
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(url); await pg.wait_for_timeout(1500)
        # 1. migration: the task-005 session opens as conn 'cd', every number the same
        await pg.evaluate("o => sessionLoad(o, 'fixture')", SES); await pg.wait_for_timeout(5000)
        await pg.evaluate("document.querySelector('[data-ttab=conn]').click()"); await pg.wait_for_timeout(1500)
        n = await pg.evaluate(NOW)
        need(n['cd'] and n['conn'] == 'true', 'the saved kdrv design opens as the cathode-driven topology (CD pressed)')
        diff = deep(n, {k: REF[k] for k in REF if k != 'grid'})
        need(not diff, f'migrated session: kdRun, kdLarge, kdBal and minimax equal the task-005 capture to 1e-6 (Linux float noise ~1e-8; Windows matches to 1e-9) ({len(diff)} differ{": " + "; ".join(diff[:4]) if diff else ""})')
        X = n['Lmax']
        need(abs(X['Po'] - 10.857) <= 0.005 * 10.857 and abs(X['thd'] - 9.51) <= 0.1 and abs(n['alpha'] - 0.0879) <= 0.005 and abs(n['Idq'] - 35.0) <= 0.2 and abs(n['mm1'] - 37.16) <= 0.2,
             f"brief numbers: P_o {X['Po']:.3f} W, THD {X['thd']:.2f} %, alpha {n['alpha']:.4f}, I_dq {n['Idq']:.2f} mA, minimax at alpha 1 {n['mm1']:.2f} mA (10.857, 9.51, 0.0879, 35.00, 37.16)")
        # 2. the stage result specifies the transformer
        so, el = n['so'], n['el']
        need(so and so['cd'] and same(so['P'], X['Po']) and same(so['Rsrc'], n['ss']['Zo']) and so['Raa'] == 3500,
             f"stageOut: P {so and so['P']:.4f} W = P_o, R_src {so and so['Rsrc']:.1f} ohm = Z_o, R_aa 3500")
        need(abs(el['P'] - round(X['Po'], 2)) < 0.006 and abs(el['Rsrc'] - n['ss']['Zo']) < 1 and el['Raa'] == 3500,
             f"transformer card: P {el['P']} W, R_src {el['Rsrc']} ohm, R_aa {el['Raa']} ohm")
        g = REF['grid']['wind']['plate']
        need(so['ac'] > g['ac'] and same(so['dc'], X['ip_']['mean']), f"AC primary current {so['ac']*1e3:.2f} mA (grid-driven {g['ac']*1e3:.2f} mA), DC {so['dc']*1e3:.2f} mA")
        # 3. tabs, panes, diagnostics
        tab = await pg.evaluate("document.querySelector('[data-ttab=drv]').innerText.trim()")
        need(tab == 'Voltage driver', f'the Driver tab reads "{tab}"')
        await pg.evaluate("document.querySelector('[data-ttab=op]').click()"); await pg.wait_for_timeout(2500)
        panes = await pg.evaluate("[...document.querySelectorAll('#cdOp .cdpane')].map(h => h.innerText.trim())")
        cv = await pg.evaluate("['cKdO','cKdD','cKdW','cKdP'].filter(id => { const c = document.getElementById(id); return c && c.width > 0; })")
        need(panes == ['Output tube', 'Drive tube', 'Interaction'] and len(cv) == 4, f'Load line card: panes {panes}, plots {cv}')
        await pg.evaluate("document.querySelector('#diagGo') && document.querySelector('#diagGo').click()"); await pg.wait_for_timeout(2500)
        rows = await pg.evaluate(DIAG)
        heads = [r[2:] for r in rows if r.startswith('H|')]
        need(all(h in heads for h in ['Output stage', 'Drive stage', 'Interstage', 'Whole stage']), f'diagnostic groups: {heads}')
        worse = [r for r in rows if r.split('|')[0] in ('dg-red', 'dg-yellow', 'dg-black', 'dg-rainbow')]
        print('     migrated design keeps its saved transformer (f_L 5 Hz); rows below green:', len(worse)); [print('       ', r) for r in worse]
        # 4. the classic design, the selector both ways, a grid-driven design untouched
        await pg.select_option('#classicD', '300bkd'); await pg.wait_for_timeout(6000)
        c = await pg.evaluate(NOW)
        await pg.evaluate("document.querySelector('#diagGo') && document.querySelector('#diagGo').click()"); await pg.wait_for_timeout(2500)
        worse = [r for r in await pg.evaluate(DIAG) if r.split('|')[0] in ('dg-red', 'dg-yellow', 'dg-black', 'dg-rainbow')]
        need(not worse, f'300B classic: no red, yellow or black rows ({worse[:3]})')
        need(c['cd'] and same(c['Lmax']['Po'], X['Po']) and same(c['Lmax']['thd'], X['thd']), f"300B classic: cd, P_o {c['Lmax']['Po']:.6f} W, THD {c['Lmax']['thd']:.4f} %")
        await pg.evaluate("document.querySelector('[data-ttab=conn]').click()"); await pg.wait_for_timeout(800)
        await pg.click('[data-stopo=SE]'); await pg.wait_for_timeout(2500)
        se = await pg.evaluate("(() => { const s = stageOut(), t = runTube(); return { cd: kdOn(), same: s === t || (s && t && s.P1max === t.P1max && s.ss.Rsrc === t.ss.Rsrc), tab: document.querySelector('[data-ttab=drv]').innerText.trim() }; })()")
        need(not se['cd'] and se['same'], 'Single-ended: grid-driven again, stageOut is the tube stage itself')
        await pg.click('[data-stopo=CD]'); await pg.wait_for_timeout(3000)
        back = await pg.evaluate("kdOn() && !!kdLarge()")
        need(back, 'Single-ended, cathode-driven: back to the cathode-driven stage')
        # task 006b: the balance record, the out-of-balance marker, Rebalance, Restore previous, Keep balanced (in each language)
        CD = "(() => { const d = ensureCd(); return { Iqd: +d.Iqd, kal: +d.kal, keep: !!d.keepBal, stale: !!document.querySelector('#kdStale'), txt: (document.querySelector('#kdStale') || {}).innerText || '', rest: !!document.querySelector('[data-kbr=restore]:not([disabled])') }; })()"
        MM = "(() => { const r = kdRun(); return 1e3 * TUBE.kdrvBalance(r.D, r, 'minimax').Idq; })()"
        async def tab(tb): await pg.evaluate(f"document.querySelector('[data-ttab={tb}]').click()"); await pg.wait_for_timeout(1500)
        async def setcv(k, v): await tab('conn'); await pg.fill(f'[data-cv="{k}"]', str(v)); await pg.wait_for_timeout(2500); await tab('op')
        async def diagrow(name):
            await pg.evaluate("document.querySelector('#diagGo') && document.querySelector('#diagGo').click()"); await pg.wait_for_timeout(2000)
            return [r for r in await pg.evaluate(DIAG) if name in r]
        STALE = {'en': ('Out of balance: I_dq was set for other inputs.', 'Interstage balance out of date'),
                 'es': ('Desbalanceado: I_dq se fijó para otras entradas.', 'Balance del interetapa desactualizado')}
        async def balance_steps(lang):
            msg, row = STALE[lang]
            await pg.select_option('#classicD', '300bkd'); await pg.wait_for_timeout(6000); await tab('op')
            c = await pg.evaluate(CD)
            need(not c['stale'] and not await diagrow(row), f'[{lang}] 300B classic: balance record, not out of balance')
            await pg.evaluate("kdRebalance()"); await pg.wait_for_timeout(5000); c = await pg.evaluate(CD)
            need(abs(c['kal'] - 0.0879) < 5e-5 and abs(c['Iqd'] - 35.0) < 0.006 and not c['stale'], f"[{lang}] Rebalance on the flattened classic: alpha {c['kal']}, I_dq {c['Iqd']} mA (0.0879, 35.00)")
            await pg.click('[data-kbal=minimax]'); await pg.wait_for_timeout(5000); c0 = await pg.evaluate(CD)
            await setcv('ni', 2.5); c = await pg.evaluate(CD); dr = await diagrow(row)
            need(c['stale'] and c['txt'].strip().endswith(msg.replace('I_dq', 'Idq')) and c['Iqd'] == c0['Iqd'] and dr and dr[0].startswith('dg-yellow'),
                 f"[{lang}] Minimax, then n_i 2 -> 2.5: marker \"{c['txt'].strip()}\", I_dq kept {c['Iqd']} mA, diagnostic {dr[:1]}")
            want = await pg.evaluate(MM)
            await pg.click('[data-kbr=rebal]'); await pg.wait_for_timeout(5000); c = await pg.evaluate(CD); dr = await diagrow(row)
            need(abs(c['Iqd'] - want) < 0.006 and not c['stale'] and not dr, f"[{lang}] Rebalance: I_dq {c['Iqd']} mA = minimax for n_i 2.5 ({want:.3f}), marker and diagnostic cleared")
            await tab('op'); await pg.click('[data-kbr=restore]'); await pg.wait_for_timeout(4000); c = await pg.evaluate(CD)
            need(c['Iqd'] == c0['Iqd'] and c['kal'] == c0['kal'] and c['stale'] and not c['rest'], f"[{lang}] Restore previous: I_dq {c['Iqd']} mA, alpha {c['kal']} back, marker back, nothing more to restore")
            await pg.check('#kdKeep'); await pg.wait_for_timeout(5000); c = await pg.evaluate(CD)
            need(c['keep'] and not c['stale'] and abs(c['Iqd'] - want) < 0.006, f"[{lang}] Keep balanced ticked: rebalanced to {c['Iqd']} mA, no marker")
            await setcv('ni', 2); await pg.wait_for_timeout(3000); c = await pg.evaluate(CD); want2 = await pg.evaluate(MM)
            need(not c['stale'] and abs(c['Iqd'] - want2) < 0.006, f"[{lang}] Keep balanced, n_i back to 2: I_dq {c['Iqd']} mA ({want2:.3f}), no marker")
            await pg.uncheck('#kdKeep'); await pg.wait_for_timeout(1500)
            await setcv('Iqd', 36); await setcv('ni', 2.2); c = await pg.evaluate(CD)
            need(not c['stale'] and c['Iqd'] == 36 and not await diagrow(row), f"[{lang}] typed I_dq 36 mA, then n_i 2.2: no marker, no diagnostic")
            await pg.select_option('#classicD', '300bkd'); await pg.wait_for_timeout(6000)
        # 5. Spanish, and screenshots in both languages at 1450 and 700 px
        for lang in ['en', 'es']:
            await pg.evaluate(f"(()=>{{const k='txdesign-ui';const u=JSON.parse(localStorage.getItem(k)||'{{}}');u.set=Object.assign(u.set||{{}},{{lang:'{lang}',bootLast:true}});localStorage.setItem(k,JSON.stringify(u));}})()")
            await pg.reload(); await pg.wait_for_timeout(5000)
            if lang == 'es':
                t = await pg.evaluate("document.querySelector('[data-ttab=drv]').innerText.trim()")
                need(t == 'Excitador de tensión', f'Spanish tab reads "{t}"')
            await balance_steps(lang)
            for w in [1450, 700]:
                await pg.set_viewport_size({'width': w, 'height': 1100})
                for tb in ['conn', 'op']:
                    await pg.evaluate(f"document.querySelector('[data-ttab={tb}]').click()"); await pg.wait_for_timeout(2500)
                    await pg.locator('#tubeBand').screenshot(path=fr(f'c44_{lang}_{w}_{tb}.png'))
                if w == 1450:
                    for m in ['flat', 'minimax']:
                        btn = pg.locator('#kdFlat' if m == 'flat' else f'#cdOp [data-kbal="{m}"]').first
                        if await btn.count(): await btn.click(); await pg.wait_for_timeout(3000)
                        await pg.locator('#cdOp').screenshot(path=fr(f'c44_{lang}_{m}.png'))
        need(not errs, f'no page errors ({errs[:2]})')
        await b.close()
asyncio.run(main())
print('ALL OK' if not bad else f'{len(bad)} FAILED'); sys.exit(1 if bad else 0)
