"""Copyright and credit lines of SPICE files travel with the model: import, library file, netlist, converted fits, shipped library."""
import asyncio, json, os
import sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
from txpaths import APP
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FX = os.path.join(ROOT, 'tests', 'fixtures', 'spice')
AY = 'Copyright 2003--2008 by Ayumi Nakabayashi, All rights reserved.'
async def main():
    lib = json.load(open(os.path.join(ROOT, 'out', 'spice-tube-library.json'), encoding='utf-8'))['tubes']
    for t in lib:
        n = t['spice']['notice']; assert n and t['model']['notice'] == n and n in t['notes'], t['name']
        assert (n == AY) if t['family'] == 'ayumi' else True, (t['name'], n)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(1500)
        read = lambda n: open(os.path.join(FX, n), encoding='latin1').read()
        parse = lambda n: pg.evaluate("([s,n]) => TUBE.parseSpice(s,n).tubes.map(t => [t.name, t.notice || '', t.model.notice || ''])", [read(n), n])
        got = {n: await parse(n) for n in ('KT88.inc', 'Koren_Tube.lib', '6L6GC.INC', 'mixed.txt')}
        for n, l in got.items():
            print(n, len(l), sorted({x[1] for x in l})); assert l and all(x[1] and x[1] == x[2] for x in l), (n, l)
        assert got['KT88.inc'][0][1] == AY
        assert all('Norman Koren' in x[1] for x in got['Koren_Tube.lib'])
        assert '(fp)' in got['6L6GC.INC'][0][1] and 'Ayumi' not in got['6L6GC.INC'][0][1]
        for name, nt, _ in got['mixed.txt']:   # concatenated files: no author's line may spread to another's model
            assert not ('Ayumi' in nt and '(fp)' in nt), (name, nt)
        net = await pg.evaluate("s => { const M = TUBE.parseSpice(s).tubes[0].model; return [TUBE.spiceSubckt(M, 'X'), TUBE.convertModel(M, 'koren', {}).M.notice, TUBE.spiceSubckt({ ...M, notice: undefined }, 'X')] }", read('KT88.inc'))
        assert net[0].startswith('* Source model: ' + AY) and net[1] == AY and net[2].startswith('.SUBCKT')
        # a UTF-8 tube file keeps its characters on import; a Latin-1 SPICE file keeps its copyright sign
        await pg.evaluate("localStorage.setItem('txdesign-test-alltabs','1')"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.locator('header button', has_text='Push-pull').first.click(); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('[data-ttab=lib]').click()"); await pg.wait_for_timeout(500)
        cl = [t for t in lib if t['family'] == 'cl'][0]
        sp = read('KT88.inc').replace('Copyright', '\u00a9 Copyright', 1).encode('latin1')
        await pg.set_input_files('#libImp', [{'name': 'a.tube.json', 'mimeType': 'application/json', 'buffer': json.dumps(cl, ensure_ascii=False).encode('utf-8')}, {'name': 'k.inc', 'mimeType': 'text/plain', 'buffer': sp}])
        await pg.wait_for_timeout(800); await pg.click('#pickGo'); await pg.wait_for_timeout(1500)
        text = await pg.evaluate("localStorage.getItem('txdesign-tubelib')")
        assert cl['name'] in text and '\u00a9 Copyright 2003' in text and '\u00e2\u20ac' not in text
        assert not errs, errs; await b.close()
    print('notices ok: %d library entries' % len(lib))
asyncio.run(main())
