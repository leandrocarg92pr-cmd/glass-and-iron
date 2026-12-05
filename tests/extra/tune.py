import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
from txpaths import APP, repo, tmp, fr, uri, NGSPICE
import asyncio,json,sys,copy
from playwright.async_api import async_playwright
base=json.load(open(fr('pp.json')))
def deep(a,b):
    for k,v in b.items():
        if isinstance(v,dict) and isinstance(a.get(k),dict): deep(a[k],v)
        else: a[k]=v
async def main(patch):
    j=copy.deepcopy(base); deep(j['stores'][j['key']],patch)
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1450,'height':1000}); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)[:300]))
        await pg.goto(APP); await pg.wait_for_timeout(500)
        await pg.evaluate("s=>{localStorage.setItem('txdesign-v1',s)}",json.dumps(j))
        await pg.reload(); await pg.wait_for_timeout(2000)
        await pg.evaluate("document.querySelector('#diagGo')&&document.querySelector('#diagGo').click()"); await pg.wait_for_timeout(1500)
        print('RO:',await pg.evaluate("[...document.querySelectorAll('#readout .ro')].map(r=>r.querySelector('span').innerText+'='+r.querySelector('b').innerText).join(' | ')"))
        rows=await pg.evaluate("[...document.querySelectorAll('#diagBox tr[class^=dg-]')].map(r=>r.className.split(' ')[0].slice(3)+' | '+r.innerText.replace(/\\s+/g,' ').slice(0,170))")
        for r in rows:
            if len(sys.argv)>2 or not (r.startswith('blue') or r.startswith('green')): print(r)
        print('counts',{k:sum(1 for r in rows if r.startswith(k)) for k in ['blue','green','info','yellow','red','black','rainbow']})
        print('tube',await pg.evaluate("document.querySelector('#warns')?document.querySelector('#warns').innerText:''"))
        st=json.loads(await pg.evaluate("localStorage.getItem('txdesign-v1')")); S=st['stores'][st['key']]
        print('P',S['el']['P'],'Raa',S['el']['Raa'],'Np',S['el'].get('Np'),'J',S['el']['J'],'ei',S['ei'],'fLt',S['el'].get('fLt'),'Bac',S['el']['Bac'],'Idc',S['el']['Idc'])
        print('errs',errs)
asyncio.run(main(json.loads(sys.argv[1])))
