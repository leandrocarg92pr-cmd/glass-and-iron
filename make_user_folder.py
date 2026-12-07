#!/usr/bin/env python3
"""Rebuild user-folder/ (what a user of the app needs) from the current build.
Run after build.py; ship.sh does it. Hand-written texts come from userdocs/."""
import asyncio, json, os, pathlib, re, shutil, unicodedata
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'user-folder')
LIB = os.path.join(ROOT, 'out', 'spice-tube-library.json')
CSS = ('body{font:16px/1.55 system-ui,sans-serif;max-width:860px;margin:32px auto;padding:0 18px;color:#16171a;background:#fff}'
       'table{border-collapse:collapse;width:100%;margin:12px 0;font-size:14px}th,td{border:1px solid #ccc;padding:5px 8px;text-align:left;vertical-align:top}'
       'h1,h3{line-height:1.25}.scroll{overflow-x:auto}a[href^="#s-"]{display:block}')
ASCII = {'–': '-', '—': '-', '−': '-', 'µ': 'u', 'μ': 'u', '×': 'x', '·': '.', '’': "'", '‘': "'", '“': "'", '”': "'", 'Ω': 'ohm', '°': 'deg'}

def safe_name(s):
    s = ''.join(ASCII.get(c, c) for c in s)
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))
    s = re.sub(r'[^\x20-\x7e]', '_', s)
    return re.sub(r'\s+', ' ', re.sub(r'[\\/:*?"<>|]+', '-', s)).strip()[:80]

def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f: f.write(text)

# copy the rendered manual, turning the app's contents links into plain anchors
GRAB = """() => { const m = document.querySelector('#manualBox').cloneNode(true);
  m.querySelectorAll('[data-sec]').forEach(n => n.id = 's-' + n.dataset.sec);
  m.querySelectorAll('[data-go]').forEach(a => a.setAttribute('href', '#s-' + a.dataset.go));
  return m.innerHTML; }"""

async def manuals(out):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, name, title in (('en', 'User manual.html', 'Glass & Iron: user manual'),
                                  ('es', 'Manual de usuario.html', 'Hierro y cristal: manual de usuario')):
            pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("localStorage.setItem('txdesign-ui',JSON.stringify({set:{lang:'%s'}}))" % lang)
            await pg.goto(pathlib.Path(ROOT, 'index.html').as_uri()); await pg.wait_for_timeout(1500)
            await pg.click('#manOpen'); await pg.wait_for_timeout(800)
            body = await pg.evaluate(GRAB)
            assert not errs and len(body) > 10000, (lang, errs, len(body))
            write(os.path.join(out, name), '<!doctype html><html lang="%s"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                  '<title>%s</title><style>%s</style><body><h1>%s</h1>\n%s\n</body></html>\n' % (lang, title.replace('&', '&amp;'), CSS, title.replace('&', '&amp;'), body))
            await pg.close()
        await b.close()

def main():
    # build beside the real folder and swap it in only when everything, the browser-made manuals included, succeeded:
    # a failed run (for instance Chromium not found) must leave the committed user-folder/ untouched
    new = OUT + '.new'
    shutil.rmtree(new, ignore_errors=True); os.makedirs(new)
    try:
        build(new)
    except BaseException:
        shutil.rmtree(new, ignore_errors=True); raise
    shutil.rmtree(OUT, ignore_errors=True); os.rename(new, OUT)

def build(OUT):
    shutil.copyfile(os.path.join(ROOT, 'index.html'), os.path.join(OUT, 'Glass and Iron.html'))
    for n in os.listdir(os.path.join(ROOT, 'userdocs')):
        shutil.copyfile(os.path.join(ROOT, 'userdocs', n), os.path.join(OUT, n))
    lib = json.load(open(LIB, encoding='utf-8'))
    tubes = os.path.join(OUT, 'Tube library')
    write(os.path.join(tubes, 'tube-library.json'), json.dumps(lib, ensure_ascii=False))
    seen = set()
    for t in lib['tubes']:
        n = safe_name(t['name']); assert n.lower() not in seen, n; seen.add(n.lower())
        write(os.path.join(tubes, 'single files', n + '.tube.json'), json.dumps(t, ensure_ascii=False, indent=1))
    asyncio.run(manuals(OUT))
    ph = sum('placeholder' in (t.get('notes') or '') for t in lib['tubes'])
    print('user-folder: %d tubes (%d with placeholder ratings)' % (len(lib['tubes']), ph))

if __name__ == '__main__':
    main()
