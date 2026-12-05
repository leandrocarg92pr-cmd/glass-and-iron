# Zobel network card: curves with and without a series R–C, the calculator, and the engine behind it
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, re, sys
from playwright.async_api import async_playwright
CARD = 'section[data-cid="zobel-network"]'
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
async def rows(pg):
    return await pg.evaluate(f"Object.fromEntries([...document.querySelectorAll('{CARD} #zOut tr')].map(r=>[...r.cells].map(c=>c.innerText.replace(/\\s+/g,' ').trim())).map(c=>[c[0],c.slice(1)]))")
num = lambda s: float(re.findall(r'-?[\d.]+', s)[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 1000})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        head = await pg.inner_text('#readout')
        resp = await pg.inner_text('section[data-cid^="frequency-response"]')
        need(await pg.locator(CARD).count() == 1 and 'Zobel' not in resp, 'card present, nothing laid over the main response while off')
        r = await rows(pg); pk = next(v for k, v in r.items() if k.startswith('HF peaking'))
        need(len(pk) == 1 and num(pk[0]) > 3, f'speaker load alone rises at high frequency ({pk})')
        await pg.click('[data-zpos="sec"]'); await pg.wait_for_timeout(900); await pg.click('#zCalc'); await pg.wait_for_timeout(1500)
        r = await rows(pg); pk = next(v for k, v in r.items() if k.startswith('HF peaking')); z = [v for k, v in r.items() if k.startswith('Load the tubes see at 5')][0]
        need(num(pk[1]) < 0.5 and num(z[1]) < 0.5 * num(z[0]), f'calculated network flattens it ({pk}, {z})')
        said = await pg.inner_text(CARD + ' #zSaid')
        z1 = [v for k, v in r.items() if k.startswith('Load the tubes see at 1')][0]
        need(said.startswith('Searched with the speaker load') and 4.7 <= float(await pg.input_value('[data-zv="sec.R"]')) <= 8.2 and num(z1[1]) > 0.6 * num(z1[0]), f'searched with the transformer and speaker, without loading the tubes away ({z1})')
        need(any(k.startswith('Capacitor peak voltage') for k in r), 'part stresses listed')
        need('With speaker load and Zobel' in await pg.inner_text('section[data-cid^="frequency-response"]'), 'main response shows the network')
        need(await pg.inner_text('#readout') == head, 'headline figures unchanged')
        before = await rows(pg); await pg.fill('[data-zv="sec.C"]', '1'); await pg.wait_for_timeout(500)
        need(await rows(pg) != before, 'typing a value updates the table')
        await pg.fill('[data-zv="sec.C"]', '0'); await pg.wait_for_timeout(300)
        need(await pg.get_attribute('[data-zv="sec.C"]', 'aria-invalid') == 'true', 'a zero capacitor is refused')
        await pg.click('[data-zload="res"]'); await pg.wait_for_timeout(900); await pg.click('#zCalc'); await pg.wait_for_timeout(1500)
        need('needs no Zobel network' in await pg.inner_text(CARD + ' #zSaid'), 'a resistive load without a peak is told so')
        await pg.click('[data-zpos="off"]'); await pg.wait_for_timeout(900)
        r = await rows(pg); zp = next(v for k, v in r.items() if k.startswith('HF peaking'))[0]
        main_pk = next(l for l in (await pg.inner_text('section[data-cid^="frequency-response"]')).split('\n') if l.startswith('HF peaking')).split('\t')[1]
        need(zp == main_pk.strip(), f'main response and this card give the same peaking from 1 kHz ({main_pk}, {zp})')
        await pg.click('[data-zpos="pri"]'); await pg.wait_for_timeout(900)
        need(await pg.locator('[data-zv="pri.R"]').count() == 1, 'primary position has its own values')
        for topo in ['Single-ended', 'Power']:
            await pg.locator('header button', has_text=topo).first.click(); await pg.wait_for_timeout(1500)
            need(await pg.locator(CARD).count() == (0 if topo == 'Power' else 1), f'{topo}: card only for output transformers')
            if topo == 'Single-ended':
                se_pk = next(l for l in (await pg.inner_text('section[data-cid^="frequency-response"]')).split('\n') if l.startswith('HF peaking')).split('\t')[1]
                need(num(se_pk) >= 0, f'a response with no peak reads zero, not the insertion loss ({se_pk})')
        await pg.locator('header button', has_text='Single-ended').first.click(); await pg.wait_for_timeout(1500)
        await pg.set_viewport_size({'width': 390, 'height': 840}); await pg.wait_for_timeout(600)
        need(await pg.evaluate("document.documentElement.scrollWidth <= 391"), 'no sideways scroll at 390 px')
        need(not errs, f'no page errors {errs[:3]}')
        await b.close()
    print('check36 FAILED' if bad else 'check36 passed'); sys.exit(1 if bad else 0)
asyncio.run(main())
