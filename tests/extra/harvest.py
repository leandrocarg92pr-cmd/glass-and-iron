import os as _wo, sys as _ws; _ws.path.insert(0, _wo.path.dirname(_wo.path.dirname(_wo.path.abspath(__file__)))); from wait import quiet, until
import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio, json, sys
from playwright.async_api import async_playwright
COLLECT = r"""() => {
  const out = window.__miss || (window.__miss = {});
  const ES = window.__esVals || (window.__esVals = new Set(Object.values(__i18n.dict.es).map(v=>String(v).replace(/\s+/g,' ').trim())));
  const add = (k, kind) => { k = k.replace(/\s+/g,' ').trim(); if (!/[A-Za-z]{3,}/.test(k)) return; (window.__seen||(window.__seen={}))[i18nTmpl(k).key]=1; if (ES.has(k)) return; const t = i18nTmpl(k).key; if (i18nLookup(k) != null) return; out[t] = out[t] || {kind, n:0, ex:k}; out[t].n++; };
  const skip = el => { for (let p=el; p; p=p.parentNode) if (p.nodeType===1 && (['SCRIPT','STYLE','TEXTAREA','CODE','PRE','svg'].includes(p.nodeName) || (p.dataset && p.dataset.noi18n!=null))) return true; return false; };
  document.querySelectorAll('*').forEach(el => {
    if (skip(el)) return;
    ['placeholder','title','aria-label'].forEach(a => { const v = el.getAttribute(a); if (v) add(v,'attr'); });
    if (el.tagName === 'OPTION') { add(el.textContent,'opt'); return; }
    if ((__i18n.inlineOnly(el) || el.matches('span.xsw')) && !el.dataset.i18n_html) { if (!el.closest('[data-i18n_html]')) add(__i18n.keyHTML(el),'html'); }
  });
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; if (!n.nodeValue.trim() || skip(n.parentNode) || n.parentNode.closest('[data-i18n_html]')) continue;
    const pe = n.parentNode; if (pe.nodeName==='OPTION' || pe.nodeName==='SUB' || pe.nodeName==='SUP' || pe.closest('span.xsw')) continue; if (__i18n.inlineOnly(pe)) continue; add(n.nodeValue,'text'); }
  return Object.keys(out).length; }"""
HOOK = r"""() => { window.__miss = window.__miss || {};
  const P = CanvasRenderingContext2D.prototype, f = P.fillText;
  P.fillText = function(t,...a){ try { if (typeof t==='string' && /[A-Za-z]{3,}/.test(t)) (window.__seen||(window.__seen={}))[i18nTmpl(t).key]=1; if (typeof t==='string' && /[A-Za-z]{3,}/.test(t) && TR(t)===t) { const k=i18nTmpl(t).key; window.__miss[k]=window.__miss[k]||{kind:'canvas',n:0,ex:t}; window.__miss[k].n++; } } catch(e){} return f.call(this,t,...a); };
}"""
# --part se | pp | rest walks one third of the app only (release.py runs the three side by side); without it, all three
# in one page. Output: fr/h/miss[_part].json (untranslated strings) and seen[_part].json (every string looked at).
PART = sys.argv[sys.argv.index('--part') + 1] if '--part' in sys.argv else None
TAG = '_' + PART if PART else ''
async def main():
    async with async_playwright() as p:
        # Windows: Edge. Playwright's headless Chromium shell crashes there ~7 s after choosing the cath/ltp driver in Spanish.
        b=await p.chromium.launch(**({'channel': 'msedge'} if _os.name == 'nt' else {})); ctx=await b.new_context(viewport={'width':1500,'height':1200}, accept_downloads=True); pg=await ctx.new_page()
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        await pg.goto(APP); await quiet(pg)
        await pg.evaluate("(()=>{const k='txdesign-ui';const u=JSON.parse(localStorage.getItem(k)||'{}');u.set=Object.assign(u.set||{},{lang:'es',cards:'open'});localStorage.setItem(k,JSON.stringify(u));})()")
        await pg.reload(); await quiet(pg); await pg.evaluate(HOOK)
        async def snap(tag):
            await pg.wait_for_timeout(700); n = await pg.evaluate(COLLECT); print(tag, n, flush=True)   # a search may still be running: the page is not quiet
        async def tog(v): await pg.locator(f'header [data-v="{v}"]').first.click(); await quiet(pg)
        async def safe(coro):
            try: await coro
            except Exception as e: print('  skip:', str(e)[:80])
        for topo in [t for t in ['SE','PP'] if PART in (None, t.lower())]:
            await tog(topo)
            for core in ['EI','TOR']:
                await tog(core); await snap(f'{topo} {core}')
                for v in ['0','1']: await safe(tog(v))
                for g in ['manual','none','auto']: await safe(tog(g))
                await snap(f'{topo} {core} dc/gap')
            await tog('EI')
            for md in ['pent','ul','wind','tri']:
                await safe(pg.evaluate("document.querySelector('[data-ttab=conn]').click()")); await safe(pg.select_option('#sG2', md)); await snap(f'{topo} feed {md}')
            await safe(pg.fill('#sn_c','10')); await safe(pg.press('#sn_c','Enter')); await snap(f'{topo} cathode')
            await safe(pg.click('[data-lin=lin]')); await snap(f'{topo} linear'); await safe(pg.click('[data-lin=lin]'))
            for fam in ['ayumi','cl','own']: await safe(pg.click(f'[data-fam={fam}]')); await quiet(pg)
            await snap(f'{topo} families')
            await safe(pg.evaluate("document.querySelector('[data-ttab=conn]').click()"))
            for bm in ['cath','zener']:
                await safe(pg.select_option('#sBias', bm)); await snap(f'{topo} bias {bm}')
                if topo=='PP': await safe(pg.click('[data-ksh=each]')); await snap(f'{topo} bias {bm} each'); await safe(pg.click('[data-ksh=shared]'))
                for rv in ['st','all','tx']: await safe(pg.click(f'button[data-rview={rv}]')); await snap(f'{topo} resp {rv}')
                await safe(pg.evaluate(f"document.querySelector('[data-ttab=ana]').click()")); await snap(f'{topo} ana {bm}')
                await safe(pg.evaluate(f"document.querySelector('[data-ttab=op]').click()")); await snap(f'{topo} op {bm}')
                await safe(pg.evaluate("document.querySelector('[data-ttab=conn]').click()"))
            # preamp: its tab off and on, both preset tubes; it stays on for the driver, gain and diagnostics views
            await safe(pg.evaluate("document.querySelector('[data-ttab=pre]').click()")); await snap(f'{topo} pre')
            await safe(pg.evaluate("(()=>{const c=document.querySelector('#pOn'); if(c&&!c.checked)c.click()})()")); await snap(f'{topo} pre on')
            await safe(pg.select_option('#pTube','12AT7')); await snap(f'{topo} pre 12AT7')
            await safe(pg.evaluate("document.querySelector('[data-ttab=drv]').click()")); await snap(f'{topo} drv')
            for tp in (['ltp','cath'] if topo=='PP' else ['cc']):
                await safe(pg.select_option('#dTopo', tp)); await snap(f'{topo} drv {tp}')
                await safe(pg.evaluate("document.querySelector('[data-ttab=gain]').click()")); await snap(f'{topo} gain {tp}')
                await safe(pg.evaluate("document.querySelector('[data-ttab=drv]').click()"))
            if topo=='PP':   # the differential input is offered by the long-tailed pair with the preamp off
                preamp = "(()=>{const c=document.querySelector('#pOn'); if(c)c.click()})()"
                await safe(pg.evaluate("document.querySelector('[data-ttab=pre]').click()")); await safe(pg.evaluate(preamp))
                await safe(pg.evaluate("document.querySelector('[data-ttab=drv]').click()")); await safe(pg.select_option('#dTopo','ltp'))
                await safe(pg.click('[data-din=diff]')); await snap('PP drv diff'); await safe(pg.click('[data-din=se]'))
                await safe(pg.evaluate("document.querySelector('[data-ttab=pre]').click()")); await safe(pg.evaluate(preamp))
                await safe(pg.evaluate("document.querySelector('[data-ttab=drv]').click()")); await safe(pg.select_option('#dTopo','cath'))
            await safe(pg.evaluate("document.querySelector('[data-ttab=conn]').click()"))
            if topo=='PP':
                for sh in ['each','shared']: await safe(pg.click(f'[data-ksh={sh}]')); await snap(f'PP share {sh}')
            for tab in ['fit','lib','ana','conn','op']: await safe(pg.evaluate(f"document.querySelector('[data-ttab={tab}]').click()")); await snap(f'{topo} tab {tab}')
            # task 006: the cathode-driven topology (triode output), its Load line card, the voltage driver and gain in that mode
            if topo=='SE':
                await safe(pg.evaluate("document.querySelector('[data-ttab=conn]').click()")); await safe(pg.select_option('#sPreset', '300B'))
                await safe(pg.click('[data-stopo=CD]')); await quiet(pg); await snap('SE cd conn')
                for tab in ['op','drv','gain','ana']: await safe(pg.evaluate(f"document.querySelector('[data-ttab={tab}]').click()")); await quiet(pg); await snap(f'SE cd {tab}')
                await safe(pg.evaluate("document.querySelector('[data-ttab=conn]').click()")); await safe(pg.click('[data-kbm=zr]')); await safe(pg.click('[data-dks=\"1\"]')); await quiet(pg); await snap('SE cd zener adds')
                await safe(pg.evaluate("document.querySelector('[data-ttab=op]').click()")); await snap('SE cd op adds')
                await safe(pg.evaluate("document.querySelector('[data-ttab=conn]').click()")); await safe(pg.click('[data-dks=\"-1\"]')); await safe(pg.click('[data-stopo=SE]')); await quiet(pg)
            # diagnostics popups
            rows = await pg.evaluate("document.querySelectorAll('[data-di]').length")
            for i in range(rows):
                await safe(pg.evaluate(f"(()=>{{const r=document.querySelectorAll('[data-di]')[{i}]; r.dispatchEvent(new MouseEvent('mouseover',{{bubbles:true}})); r.dispatchEvent(new FocusEvent('focusin',{{bubbles:true}}));}})()"))
                await pg.wait_for_timeout(60); await pg.evaluate(COLLECT)
            await snap(f'{topo} diag popups ({rows})')
        if PART in (None, 'rest'):
          if PART: await tog('PP')   # the design the full walk is on at this point
          # SPICE compare with logs
          await safe(pg.evaluate("document.querySelector('#spiceBox details.box') && (document.querySelector('#spiceBox details.box').open=true)"))
          await safe(pg.set_input_files('#spLog', [repo('tests/fixtures/ppul_ac.log'),repo('tests/fixtures/ppul_tran.log')])); await snap('spice')
          # every core material's description
          for m in await pg.evaluate("[...document.querySelectorAll('#matSel option')].map(o=>o.value)"):
              await safe(pg.evaluate("m => { const s = document.querySelector('#matSel'); s.value = m; s.dispatchEvent(new Event('input', {bubbles:true})); s.dispatchEvent(new Event('change', {bubbles:true})); }", m)); await quiet(pg); await pg.evaluate(COLLECT)
          await snap('materials')
          # core comparison
          await safe(pg.click('#tradeRun')); await quiet(pg); await snap('trade')
          # combined search: a normal run, one nothing can meet (closest designs and their misses), a response goal
          optw = "!document.querySelector('#oRun').disabled && document.querySelector('#optBox .osum')"
          async def orun(tag):
              await safe(pg.click('#oRun')); await safe(pg.wait_for_function(optw, timeout=120000)); await snap(tag)
          await orun('opt'); await safe(pg.click('[data-ouse="0"]')); await snap('opt use')
          await safe(pg.fill('input[data-ov="eff"]','99.5')); await snap('opt stale'); await orun('opt none')
          await safe(pg.fill('input[data-ov="eff"]','90')); await safe(pg.click('#oUndo'))
          # power transformer
          await tog('PT'); await snap('PT EI'); await orun('opt PT'); await tog('TOR'); await snap('PT TOR'); await tog('EI'); await tog('OPT')
          # settings tabs
          await pg.click('#setOpen')
          for st in ['display','sliders','plots','files']: await safe(pg.click(f'[data-stab={st}]')); await snap(f'set {st}')
          await pg.click('#setClose')
        miss = await pg.evaluate("window.__miss")
        json.dump(miss, open(fr(f'h/miss{TAG}.json'),'w',encoding='utf-8'), ensure_ascii=False, indent=0)
        json.dump(sorted(await pg.evaluate("Object.keys(window.__seen||{})")), open(fr(f'h/seen{TAG}.json'),'w',encoding='utf-8'), ensure_ascii=False, indent=0)
        print('TOTAL', len(miss), '| errors:', errs[:3] or 'none'); await b.close()
asyncio.run(main())
