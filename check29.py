import asyncio, json, os
from playwright.async_api import async_playwright
MOCK = r"""
(() => { const files = new Map(); window.__files = files; const dirs = new Set();
 const fs = { exists: async p => files.has(p) || dirs.has(p), mkdir: async p => { dirs.add(p); }, writeFile: async (p, d) => { files.set(p, d); },
   readFile: async p => { if (!files.has(p)) throw new Error('ENOENT ' + p); return files.get(p); },
   readdir: async d => [...files.keys()].filter(k => k.startsWith(d + '/') && !k.slice(d.length + 1).includes('/')).map(k => ({ name: k.slice(d.length + 1), isFile: true, isDirectory: false })),
   stat: async p => ({ mtimeMs: Date.now(), size: (files.get(p) || '').length }) };
 const desk = { fs, permissions: { state: async () => 'granted', request: async () => ({ 'full-access': 'granted' }) }, shell: { trashItem: async p => { files.delete(p); }, openPath: async () => {} }, app: { dock: { setIcon: async () => {} } }, install: { state: async () => 'installed' } };
 window.claude = { use: async c => c === 'desktop' ? desk : c === 'downloads' ? { save: async o => { window.__dl = o; } } : null }; })();
"""
async def lab(pg):
    await pg.evaluate("document.querySelector('[data-ttab=fit]').click()"); await pg.wait_for_timeout(500)
    if await pg.locator('#fClear').count(): await pg.click('#fClear'); await pg.wait_for_timeout(300)
    await pg.click('#fFam'); await pg.wait_for_timeout(500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # ---------- browser view (no desktop app)
        ctx=await b.new_context(viewport={'width':1440,'height':1000}, accept_downloads=True); pg=await ctx.new_page(); await pg.add_init_script("localStorage.setItem('txdesign-test-alltabs','1')")
        errs=[]; pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto('file:///home/claude/tx/index.html'); await pg.wait_for_timeout(1800)
        if not await pg.is_checked('#tOn'): await pg.click('#tOn'); await pg.wait_for_timeout(800)
        print('tabs:', await pg.evaluate("[...document.querySelectorAll('[data-ttab]')].map(b=>b.textContent)"))
        await lab(pg)
        print('families:', await pg.evaluate("[...document.querySelectorAll('#fModel option')].map(o=>o.value)"))
        await pg.click('#fCmp'); await pg.wait_for_timeout(6000)
        print(await pg.evaluate("[...document.querySelectorAll('table.cmp tr')].map(r=>r.innerText.replace(/\\s+/g,' ').trim()).join('\\n')"))
        await pg.locator('[data-cmp-use=poly3]').click(); await pg.wait_for_timeout(600)
        print('readout head:', await pg.locator('#fRead h3').first.inner_text(), '| fModel', await pg.input_value('#fModel'))
        await pg.fill('#fLibName','EL34 test'); await pg.click('#fLib'); await pg.wait_for_timeout(500)
        await pg.locator('[data-cmp-lib=table]').click(); await pg.wait_for_timeout(500)
        await pg.click('#fUse'); await pg.wait_for_timeout(1500)
        print('model panel:', (await pg.locator('#tubeBand details summary', has_text='Model and ratings').first.inner_text()))
        print('preset select:', await pg.evaluate("(()=>{const s=document.querySelector('#sPreset');return [...s.querySelectorAll('optgroup')].map(g=>g.label+': '+[...g.children].map(o=>o.textContent).join(', ')).join(' / ')+' | sel='+s.options[s.selectedIndex].textContent})()"))
        print('tube read:', (await pg.locator('#tRead').inner_text())[:200].replace('\n',' | '))
        # library tab
        await pg.evaluate("document.querySelector('[data-ttab=lib]').click()"); await pg.wait_for_timeout(500)
        print('library:', await pg.evaluate("[...document.querySelectorAll('table.lib tr')].map(r=>r.innerText.replace(/\\s+/g,' ').trim()).join('\\n')"))
        async with pg.expect_download() as d: await pg.locator('[data-lib-exp]').first.click()
        dl=await d.value; path='/tmp/t1.tube.json'; await dl.save_as(path); o=json.load(open(path)); print('export:', dl.suggested_filename, o['kind'], o['model']['type'], 'traces', len(o['fit']['traces']) if o.get('fit') else 0)
        await pg.locator('[data-lib-del]').first.click(); await pg.wait_for_timeout(300)
        await pg.set_input_files('#libImp', path); await pg.wait_for_timeout(800)
        print('after delete+import:', await pg.evaluate("document.querySelectorAll('table.lib tr').length-1"))
        await pg.locator('[data-lib-lab]').first.click(); await pg.wait_for_timeout(800)
        print('open in lab: fModel', await pg.input_value('#fModel'), 'traces', await pg.evaluate("document.querySelectorAll('[data-fsel]').length"))
        # library entry via the preset select
        await pg.evaluate("document.querySelector('[data-ttab=op]').click()"); await pg.wait_for_timeout(600)
        v=await pg.evaluate("[...document.querySelectorAll('#sPreset option')].find(o=>o.value.startsWith('lib:')).value")
        await pg.select_option('#sPreset', v); await pg.wait_for_timeout(1200); print('selected lib:', await pg.evaluate("document.querySelector('#sPreset').selectedOptions[0].textContent"))
        # sessions
        await pg.fill('#tn_Vb','420'); await pg.press('#tn_Vb','Enter'); await pg.wait_for_timeout(800)
        await pg.fill('#sesName','My amp')
        async with pg.expect_download() as d: await pg.click('#sesSave')
        dl=await d.value; sp='/tmp/s1.txsession.json'; await dl.save_as(sp); so=json.load(open(sp)); print('session:', dl.suggested_filename, so['kind'], len(so['stores']), 'designs, images', len(so['images']))
        await pg.fill('#tn_Vb','300'); await pg.press('#tn_Vb','Enter'); await pg.wait_for_timeout(800)
        await pg.set_input_files('#sesImp', sp); await pg.wait_for_timeout(1500); print('after open session Vb =', await pg.input_value('#tn_Vb'), '|', await pg.locator('.fileMsg').first.inner_text())
        await pg.click('#setOpen'); await pg.click('[data-stab=files]'); await pg.wait_for_timeout(300)
        print('settings files:', (await pg.locator('#setBody').inner_text())[:160].replace('\n',' | '))
        await pg.screenshot(path='LIB_set.png'); await pg.keyboard.press('Escape')
        print('\n'.join(errs) or 'no errors (browser)'); await ctx.close()
        # ---------- installed app with full access (mocked)
        ctx=await b.new_context(viewport={'width':1440,'height':1000}); await ctx.add_init_script(MOCK); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console', lambda m: m.type=='error' and errs.append('CONSOLE '+m.text))
        await pg.goto('file:///home/claude/tx/index.html'); await pg.wait_for_timeout(2000)
        if not await pg.is_checked('#tOn'): await pg.click('#tOn'); await pg.wait_for_timeout(800)
        await lab(pg); await pg.click('#fRun'); await pg.wait_for_timeout(3000)
        await pg.fill('#fLibName','KT88 lab'); await pg.click('#fLib'); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('[data-ttab=lib]').click()"); await pg.wait_for_timeout(500)
        print('folder files:', await pg.evaluate("[...window.__files.keys()]"))
        print('lib note:', await pg.locator('#libBox p.note').first.inner_text())
        await pg.click('#sesSave'); await pg.wait_for_timeout(600)
        print('folder files:', await pg.evaluate("[...window.__files.keys()]"))
        print('session rows:', await pg.evaluate("[...document.querySelectorAll('[data-ses-open]')].length"))
        await pg.locator('[data-ses-open]').first.click(); await pg.wait_for_timeout(1200); print('msg:', await pg.locator('.fileMsg').first.inner_text())
        await pg.locator('[data-lib-del]').first.click(); await pg.wait_for_timeout(500); print('after trash:', await pg.evaluate("[...window.__files.keys()]"))
        await pg.screenshot(path='LIB_app.png', full_page=False)
        print('\n'.join(errs) or 'no errors (app)'); await b.close()
asyncio.run(main())
