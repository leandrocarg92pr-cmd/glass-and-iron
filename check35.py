# Optimization recipes: each button fills in limits and the aim and runs the combined search; own limits can be put back
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, sys
from playwright.async_api import async_playwright
DONE = "!document.querySelector('#oRun').disabled && document.querySelector('#optBox .osum')"
ON = "[...document.querySelectorAll('[data-olim]:checked')].map(c=>c.dataset.olim).sort()"
PRESSED = "[...document.querySelectorAll('[data-orec][aria-pressed=true]')].map(b=>b.dataset.orec)"
bad = []
def need(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
async def recipe(pg, k):
    await pg.click(f'[data-orec="{k}"]'); await pg.wait_for_timeout(200); await pg.wait_for_function(DONE, timeout=240000); await pg.wait_for_timeout(300)
    return await pg.evaluate("document.querySelectorAll('[data-ouse]').length")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 1000})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(APP); await pg.wait_for_timeout(1800)
        own = await pg.evaluate(ON)
        need(await pg.locator('[data-orec]').count() == 5, 'output transformers offer five recipes')
        n = await recipe(pg, 'guitar')
        need(n > 0 and await pg.evaluate(ON) == ['eff', 'fH', 'fL'] and await pg.input_value('input[data-ov="fL"]') == '70', f'guitar recipe sets its limits and finds designs ({n})')
        need(await pg.evaluate(PRESSED) == ['guitar'] and await pg.locator('#oSee').is_visible(), 'the recipe in force is marked and leads to the results')
        n = await recipe(pg, 'small')
        need(n > 0 and await pg.input_value('#oGoal') == 'vol', f'smallest box aims at volume ({n})')
        await pg.click('#oOwn'); await pg.wait_for_timeout(300)
        need(await pg.evaluate(ON) == own and await pg.evaluate(PRESSED) == [], 'own limits come back after trying two recipes')
        await recipe(pg, 'guitar'); await pg.fill('input[data-ov="eff"]', '86'); await pg.wait_for_timeout(300)
        need(await pg.evaluate(PRESSED) == [] and not await pg.locator('#oOwn').is_visible(), 'editing a limit drops the recipe mark')
        await pg.click('[data-orec="thd"]'); await pg.wait_for_timeout(300)
        need(await pg.locator('#oStopR').is_visible() and await pg.locator('[data-orec="hifi"]').is_disabled(), 'while searching: Stop by the recipes, other recipes wait')
        await pg.click('#oStopR'); await pg.wait_for_function(DONE, timeout=30000)
        await pg.locator('header button', has_text='Power').first.click(); await pg.wait_for_timeout(1500)
        need(await pg.locator('[data-orec]').count() == 4, 'power transformers offer their own four')
        for k in ['light', 'stiff', 'cool', 'ptsmall']:
            n = await recipe(pg, k); need(n > 0, f'power recipe {k} finds designs ({n})')
        await pg.set_viewport_size({'width': 390, 'height': 840}); await pg.wait_for_timeout(500)
        need(await pg.evaluate("document.documentElement.scrollWidth <= 391"), 'no sideways scroll at 390 px')
        need(not errs, f'no page errors {errs[:3]}')
        await b.close()
    print('check35 FAILED' if bad else 'check35 passed'); sys.exit(1 if bad else 0)
asyncio.run(main())
