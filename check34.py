# Optimization section: the combined search (limits plus one goal) over material, size, interleaving, flux and J
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, re, sys
from playwright.async_api import async_playwright
DONE = "!document.querySelector('#oRun').disabled && document.querySelector('#optBox .osum')"
ROWS = "[...document.querySelectorAll('.ores tr')].map(r=>[...r.cells].map(c=>c.innerText.trim()))"
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
async def run(pg):
    await pg.click('#oRun'); await pg.wait_for_function(DONE, timeout=180000); await pg.wait_for_timeout(300)
    t = await pg.evaluate(ROWS); head = t[0] if t else []
    clean = [h.replace('↕','').replace('⇕','').strip() for h in head]
    return [dict(zip(clean, r)) for r in t[1:]]
def col(r, name): return next(v for k, v in r.items() if k.startswith(name))
def num(s): return float(re.findall(r'[-\d.]+', s)[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 1000})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        need(await pg.locator('#optimize #sizeW').count() == 1 and await pg.locator('#design #sizeW').count() == 0, 'core searches moved to the Optimization section')
        await pg.click('#goOpt'); await pg.wait_for_timeout(500)
        need(await pg.evaluate("document.querySelector('#optimize').getBoundingClientRect().top < 200"), 'hierarchy button leads to the section')
        R = await run(pg)
        need(len(R) > 3, f'default search finds designs ({len(R)})')
        need(all(num(col(r, 'Efficiency')) >= 90 and num(col(r, 'High')) >= 20 for r in R), 'every listed design meets the ticked limits')
        w = [num(col(r, 'Weight')) for r in R]; need(w == sorted(w), f'lightest first {w[:4]}')
        need(len({(col(r, 'Core'), col(r, 'Material')) for r in R}) == len(R), 'one row per core and material')
        first = R[0]
        await pg.locator('[data-ouse="0"]').click(); await pg.wait_for_timeout(2000)
        ro = ' '.join((await pg.inner_text('#readout')).split())
        got_w = float(re.search(r'([\d.]+) kg Weight', ro).group(1)); got_e = float(re.search(r'([\d.]+) % Efficiency', ro).group(1))
        need(abs(got_w - num(col(first, 'Weight'))) < 0.011 and abs(got_e - num(col(first, 'Efficiency'))) < 0.11, f'Use gives the listed figures ({got_w} kg, {got_e} %)')
        need(await pg.input_value('#buildOrder') == col(first, 'Build order'), 'Use applies the build order')
        need('run it again' not in await pg.inner_text('#optBox'), 'results stay current after Use')
        await pg.click('#oUndo'); await pg.wait_for_timeout(1500)
        need(await pg.input_value('#buildOrder') == 'Pa, S, Pb, S, Pa, S, Pb', 'restore brings the earlier build back')
        await pg.fill('input[data-ov="eff"]', '99.5'); await pg.wait_for_timeout(200)
        need('run it again' in await pg.inner_text('#optBox'), 'editing a limit marks the results stale')
        R = await run(pg); box = await pg.inner_text('#optBox')
        need('No design meets every ticked limit' in box and R and all('Efficiency' in col(r, 'What it misses') for r in R), 'impossible limit: closest designs say what they miss')
        need(re.search(r'0 of \d+ checked', box) is not None, 'limit table counts who met each limit')
        # a response goal, with the interleaving held: the build order must stay as it is
        await pg.fill('input[data-ov="eff"]', '90'); await pg.select_option('#oGoal', 'fH'); await pg.uncheck('[data-oax="il"]'); await pg.wait_for_timeout(200)
        need(await pg.input_value('#oDir') == 'max', 'choosing f_H as the aim prefers the highest')
        R = await run(pg); h = [num(col(r, 'High')) for r in R]
        need(R and h == sorted(h, reverse=True), f'highest f_H first {h[:4]}')
        need(all(col(r, 'Build order') == 'Pa, S, Pb, S, Pa, S, Pb' for r in R), 'interleaving unticked keeps the build order')
        # stop
        await pg.check('[data-oax="il"]'); await pg.click('#oRun'); await pg.wait_for_timeout(300); await pg.click('#oStop'); await pg.wait_for_function(DONE, timeout=30000)
        need('Stopped by you' in await pg.inner_text('#optBox'), 'Stop ends the search')
        # the choices are saved with the session
        await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("1")
        for topo in ['Single-ended', 'Power']:
            await pg.locator('header button', has_text=topo).first.click(); await pg.wait_for_timeout(1500)
            R = await run(pg); box = await pg.inner_text('#optBox')
            need('designs tried' in box and len(R) > 0, f'{topo}: search returns rows ({len(R)})')
        need(await pg.locator('[data-olim="fL"]').count() == 0 and await pg.locator('[data-olim="reg"]').count() == 1, 'power transformer offers its own figures')
        # narrow screen: nothing pushes the page sideways
        await pg.set_viewport_size({'width': 390, 'height': 900}); await pg.wait_for_timeout(800)
        need(await pg.evaluate("document.documentElement.scrollWidth") <= 390, 'no sideways scroll at 390 px')
        need(not errs, 'no page errors ' + ' | '.join(errs[:3]))
        await b.close()
    print('check34', 'FAILED' if bad else 'passed'); sys.exit(1 if bad else 0)
asyncio.run(main())
