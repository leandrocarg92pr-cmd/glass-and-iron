# Push-pull class AB design card: closed forms against the task 001 acceptance numbers and TUBE.ideal, and the card itself
from txpaths import APP
import asyncio, re, sys
from playwright.async_api import async_playwright
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
def near(v, ref, dec):   # ref as written in the task: half a unit of its last decimal
    return abs(v - ref) <= 0.51 * 10 ** -dec
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1450, 'height': 1000})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        ev = pg.evaluate
        # A
        A = await ev("CLASSAB.analyse(430, .05, 6600, 50)")
        need(near(A['lambda'], .38372, 5) and near(A['abar'], .88372, 5), f"A: lambda {A['lambda']:.5f}, alpha bar {A['abar']:.5f}")
        for a, P, D, eta in [(A['lambda'], 8.250, 17.375, 19.19), (.6, 20.171, 15.865, 38.86), (A['abar'], 43.758, 12.665, 63.34)]:
            v = await ev(f"[CLASSAB.Pout({a},430,1650), CLASSAB.D({a},430,.05,1650), 100*CLASSAB.eta({a},430,.05,1650)]")
            need(near(v[0], P, 3) and near(v[1], D, 3) and near(v[2], eta, 2), f"A at alpha {a:.5f}: {v[0]:.3f} W, {v[1]:.3f} W, {v[2]:.2f} %")
        need(near(A['worst']['D'], 21.5, 3) and A['worst']['a'] == 0, 'A: worst dissipation 21.500 W at idle')
        need(near(100 * A['shareSig'], 43.4, 1) and near(100 * A['sharePow'], 18.9, 1), f"A: class A share {100*A['shareSig']:.1f} % / {100*A['sharePow']:.1f} %")
        # B
        B = await ev("CLASSAB.analyse(430, .03, 6600, 50)")
        need(near(B['lambda'], .23023, 5) and near(B['aLoc'], .5853, 4) and near(B['worst']['D'], 12.917, 3) and abs(B['worst']['a'] - B['aLoc']) < 1e-9, f"B: lambda {B['lambda']:.5f}, alpha' {B['aLoc']:.4f}, D {B['worst']['D']:.3f} W")
        need(near(await ev("CLASSAB.D(0,430,.03,1650)"), 12.9, 3) and near(await ev("CLASSAB.lambdaStar"), .23065, 5), 'B: idle 12.900 W, lambda* 0.23065')
        # C (alpha' is 0.614047: the task first said 0.6141, a double rounding of the reference's 0.61405)
        C = await ev("CLASSAB.design(50, .4, 25, .6, .8)")
        need(near(C['lambda'], .16206, 5) and near(C['aLoc'], .61405, 5) and near(C['B'], 405.8, 1) and near(1000 * C['Iq'], 36.97, 2) and near(C['Raa'], 3558, 0) and near(C['Dw'], 20, 3), f"C: {C}")
        for args, why in [("50,.4,25,.8,.8", 'order'), ("200,2,25,.6,.8", 'complex'), ("50,.4,25,.8,.80001", None), ("120,.4,25,.4,.9", None)]:
            r = await ev(f"CLASSAB.design({args})")
            if why: need(r.get('err') == why, f"helper refuses ({args}): {r.get('err')}")
        r = await ev("CLASSAB.design(455,.1,25,.6,.8)"); need(r.get('err') == 'full', f"helper refuses a worst case beyond full drive: {r.get('err')}")
        # closed forms against TUBE.ideal at five drive levels, class B limit included
        worst = await ev("""(()=>{let w=0; for (const Iq of [.05,.03,1e-7]) for (const a of [.1,.3,.5,.7,.88]) { const T={topo:'PP',Raa:6600,Vb:430,Iq}, i=TUBE.ideal(T,a*430);
            w=Math.max(w, Math.abs(CLASSAB.D(a,430,Iq,1650)/i.Pd-1), Math.abs(CLASSAB.Pout(a,430,1650)/i.Pout-1)); } return w;})()""")
        need(worst < 1e-3, f'closed forms equal TUBE.ideal within 0.1 % (worst {worst:.1e})')
        # the card
        await pg.click('[data-ttab="ana"]'); await pg.wait_for_timeout(1500)
        need(await pg.locator('#abBox #cAB').count() == 1, 'card in the Analysis tab (push-pull)')
        table = "[...document.querySelectorAll('#abTab tr')].slice(1).map(r=>[...r.cells].map(c=>c.innerText.trim()))"
        rows = await ev(table)
        lam = await ev("""[...document.querySelectorAll('#abSum tr')].map(r=>r.cells[1].innerText)""")
        s = await ev("JSON.parse(localStorage.getItem('txdesign-v1')||'null')")
        diff = []
        for row in [r for r in rows if 'ᾱ' in r[0]]:
            a, P, D = float(row[1]), float(row[2]), float(row[4])
            diff.append((a, P, D))
        need(len(diff) == 5 and all(r[3] != '—' for r in rows), f'five drive levels with the full simulation beside them {rows}')
        # this drive: the card's ideal values are the ones TUBE.ideal gives in the Load table
        load = await ev("[...document.querySelectorAll('#tRead tr')].find(r=>r.cells[0].innerText.startsWith('Straight-line output')).cells[1].innerText")
        now = rows[-1]; lp, ld = [float(x) for x in re.findall(r'[\d.]+', load)[:2]]
        need(abs(float(now[2]) - lp) <= 0.051 + 1e-3 * lp and abs(float(now[4]) - ld) <= 0.051 + 1e-3 * ld, f'this drive matches the straight-line row ({now[2]}, {now[4]} / {load})')
        before = lam[:]
        # introduction, and the plot's curve selector
        intro = await pg.inner_text('#abBox .abintro')
        need(all(s in intro for s in ['α', 'α*', 'p0', 'pmax', 'Pref', 'PD', 'Eb', 'RB', 'Vkn']) and not any(s in intro for s in 'λγρ') and await pg.locator('#abBox .abintro dt').count() == 12, 'introduction with the symbol definitions')
        shot = "document.querySelector('#cAB').toDataURL()"
        await pg.locator('#cAB').scroll_into_view_if_needed(); await pg.mouse.move(0, 0); await pg.wait_for_timeout(500)
        both = await ev(shot); seen = [both]
        for v in ['ideal', 'full']:
            await pg.click(f'[data-abview="{v}"]'); await pg.mouse.move(0, 0); await pg.wait_for_timeout(500); seen.append(await ev(shot))
            need(await pg.get_attribute(f'[data-abview="{v}"]', 'aria-pressed') == 'true' and await pg.locator('[data-abview][aria-pressed="true"]').count() == 1, f'{v} selected')
        need(len(set(seen)) == 3, 'each selection draws a different plot')
        need(len(await ev(table)) == len(rows), 'the table keeps both models')
        await pg.click('[data-abview="both"]'); await pg.mouse.move(0, 0); await pg.wait_for_timeout(500)
        await pg.fill('[data-ab="Vs"]', '80'); await pg.wait_for_timeout(700)
        need((await ev("""[...document.querySelectorAll('#abSum tr')].map(r=>r.cells[1].innerText)"""))[1] != before[1], 'a typed knee voltage changes alpha bar')
        await pg.fill('[data-ab="r"]', '0.5'); await pg.wait_for_timeout(500)
        need('must be larger' in await pg.inner_text('#abDes') and await pg.is_disabled('#abApply'), 'rho below gamma is refused with a message')
        for k, v in [('Vs', '50'), ('Is', '400'), ('W', '25'), ('r', '0.8')]: await pg.fill(f'[data-ab="{k}"]', v)
        await pg.wait_for_timeout(700)
        await pg.click('#abApply'); await pg.wait_for_timeout(1500)
        said = await pg.inner_text('#abSaid'); load = await pg.inner_text('#tRead')
        need(said.startswith('Applied'), f'Apply: {said}')
        sm = await ev("[...document.querySelectorAll('#abSum tr')].map(r=>r.cells[1].innerText)")
        need(abs(float(sm[0]) - .16206) < 5e-4, f'after Apply the stage has the designed lambda ({sm[0]})')
        await pg.set_viewport_size({'width': 390, 'height': 840}); await pg.wait_for_timeout(700)
        need(await ev("document.documentElement.scrollWidth <= 391"), 'no sideways scroll at 390 px')
        await pg.set_viewport_size({'width': 1450, 'height': 1000})
        await pg.locator('header button', has_text='Single-ended').first.click(); await pg.wait_for_timeout(1500)
        await pg.click('[data-ttab="ana"]'); await pg.wait_for_timeout(1000)
        need(await pg.locator('#abBox').count() == 0, 'no card for single-ended')
        need(not errs, f'no page errors {errs[:3]}')
        await b.close()
    print('check37 FAILED' if bad else 'check37 passed'); sys.exit(1 if bad else 0)
asyncio.run(main())
