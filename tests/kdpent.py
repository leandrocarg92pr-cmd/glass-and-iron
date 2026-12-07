"""The task 007 UI cases, shared by check45.py (asserts) and check46.py (golden dump): the 300B cathode-drive classic with the
EL34 pentode preset as output tube, one screen feed after another."""
from tests.wait import quiet

FEEDS = [('pent', 'gnd'), ('pent', 'cath'), ('ul', 'gnd'), ('wind', 'gnd'), ('wind', 'cath'), ('tri', None)]
DIAG = ("[...document.querySelectorAll('#diagBox tr')].map(r => r.classList.contains('dgh') ? 'H|' + r.innerText.trim() : "
        "(r.className.split(' ')[0] || '') + '|' + r.innerText.replace(/\\s+/g, ' ').trim())")
ROWS = "q => [...document.querySelectorAll(q + ' tr')].map(r => [...r.children].map(c => c.innerText.replace(/\\s+/g, ' ').trim()))"

async def settle(pg):
    await quiet(pg, 800, 90000)

async def tab(pg, t):
    await pg.evaluate("t => document.querySelector(`[data-ttab=${t}]`).click()", t); await settle(pg)

async def start(pg):
    await pg.select_option('#classicD', '300bkd'); await settle(pg)
    await tab(pg, 'conn')
    await pg.select_option('#sPreset', 'EL34'); await settle(pg)

async def feed(pg, md, ref):
    await tab(pg, 'conn')
    await pg.select_option('#sG2', md); await settle(pg)
    if ref:
        await pg.evaluate("k => { const b = document.querySelector(`[data-kg2=${k}]`); if (b && !b.disabled) b.click(); }", ref); await settle(pg)

async def diag(pg):
    await pg.evaluate("document.querySelector('#diagGo') && document.querySelector('#diagGo').click()")
    await pg.wait_for_timeout(3000)   # the diagnostics finish after the page goes quiet
    return await pg.evaluate(DIAG)
