#!/usr/bin/env python3
"""Per-type tube ratings: TDSL readings (tdsl.psv) plus datasheet values (below).
Writes data/ratings.csv (every library type, blanks included) and the TYPES block inside tube.js.
To add values you filled in yourself: put them in data/filled.csv (same columns as ratings.csv) and rerun."""
import csv, json, os, re, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data')
F = ['Vh', 'Ih', 'Va', 'Vap', 'Vg2', 'Ik', 'Ikp', 'Pa', 'Pg2', 'Vhk']
types, src, notes = {}, {}, {}

def put(key, source, note='', **v):
    t = types.setdefault(key, {})
    new = {k: x for k, x in v.items() if x is not None and k not in t}
    t.update(new)
    if new:
        s = src.setdefault(key, [])
        if source not in s: s.append(source)
    if note and new: notes.setdefault(key, []).append(note)

num = lambda s: float(s) if re.fullmatch(r'\d+(\.\d+)?', s.strip()) else None
# ---- TDSL Personal Edition 1.1 (later keys win nothing: first value stays) ----
SPLIT = {'6AN8': ('6AN8P', '6AN8T'), '6U8A': ('6U8P', '6U8T'), '6BM8': ('6BM8P', '6BM8T'), '6BL8': ('6BL8P', '6BL8T'), '6GW8': ('6GW8P', '6GW8T'), 'ECL85': ('ECL85P', 'ECL85T')}
RENAME = {'6KV6A': '6KV6', '6146': '6146B', '801A': '801', '3A167M': '3A167M', '6SC7': '6SC7'}
for line in open(os.path.join(D, 'tdsl.psv'), encoding='utf-8'):
    if line.startswith('#') or not line.strip(): continue
    p = [x.strip() for x in line.rstrip('\n').split('|')] + [''] * 10
    key = RENAME.get(p[0], p[0])
    v = dict(Vh=num(p[1]), Ih=num(p[2]), Va=num(p[3]), Vg2=num(p[4]), Vhk=num(p[5]), Pa=num(p[6]), Pg2=num(p[7]), Ik=num(p[8]))
    if key == '6BX7' or key == '6BL7': v['Pa'] = 10.0
    if key == '829B': v.update(Pa=20.0, Pg2=3.5)
    if key == '6LF6': v.pop('Ik'); v['Ikp'] = 1400.0
    if key == '46': v.pop('Pa', None)
    note = {'829B': 'per section: half of the 40 W / 7 W two-section total', '6CB5': 'TDSL anode voltage unclear (880 Vs), left blank', '6LF6': 'TDSL 1400 mA read as a pulse (peak) figure'}.get(key, '')
    if key in SPLIT:
        P, T = SPLIT[key]; heat = dict(Vh=v['Vh'], Ih=v['Ih'])
        if key == '6AN8': put(P, 'TDSL', **heat, Va=330, Vg2=330, Pa=2.3, Pg2=0.55); put(T, 'TDSL', **heat, Va=330, Pa=2.8)
        elif key == '6U8A': put(P, 'TDSL', **heat, Va=330, Vg2=330, Pa=3.0, Pg2=0.55, Ik=20, Vhk=90); put(T, 'TDSL', **heat, Va=330, Pa=2.5, Ik=20, Vhk=90)
        else: put(P, 'TDSL', **heat); put(T, 'TDSL', **heat)
        continue
    if key == '6EM7':
        heat = dict(Vh=6.3, Ih=0.925)
        put('6EM71', 'TDSL', **heat, Va=330, Pa=1.5, Ik=22); put('6EM72', 'TDSL', **heat, Va=330, Vap=1500, Pa=10, Ik=50); continue
    if key in ('6DE7', '6EW7'):
        continue
    put(key, 'TDSL', note, **v)
put('6SJ7T', 'TDSL', Vh=6.3, Ih=0.3, Va=250, Pa=2.5)
# first TDSL pass (types that already had a built-in power rating)
for k, v in {'EL34': (800, 500, 25, 8, 150), '6L6GC': (500, 500, 30, 5, None), '6V6': (350, 315, 14, 2.2, None), 'KT88': (800, 600, 42, 8, 230), '6550A': (None, None, 35, 6, None),
             'KT66': (500, 400, 25, 3.5, None), '7027A': (600, 500, 35, 5, None), '7581': (500, 450, 30, 5, None), '5881': (360, 270, 23, 3, None), '6L6': (360, 270, 19, 2.5, None),
             'EL84': (300, 300, 12, 2, 65), '6K6': (315, 285, 8.5, 2.8, None), 'EL36': (250, 250, 12, 5, 200), '6146B': (750, 250, 25, 3, None), '807': (600, 300, 25, 3.5, None),
             '300B': (450, None, 40, None, None), '6B4G': (325, None, 15, None, None), '211': (1250, None, 100, None, 175), '845': (1250, None, 100, None, 120), '6AS7G': (250, None, 13, None, None),
             '6SL7': (300, None, 1, None, None), '5687': (300, None, 4.2, None, None), '6CG7': (330, None, 4, None, None), '6DJ8': (130, None, 1.8, None, None),
             '12AX7': (300, None, 1, None, 8), '12AT7': (300, None, 2.5, None, 15), '12AU7': (300, None, 2.75, None, 20)}.items():
    put(k, 'TDSL', **dict(zip(('Va', 'Vg2', 'Pa', 'Pg2', 'Ik'), v)))
# ---- datasheets ----
notes_extra = {'6V6': 'TDSL lists 40 mA cathode current: it is the triode-connected TV vertical deflection rating, not applied to audio'}
def ds(key, source, note='', **v): put(key, source, note, **v)
ds('300B', 'Western Electric 300B', 'manual-bias current limit; 70 mA with fixed bias', Ik=100)
types['6550A'].update(Va=660, Vg2=440, Ik=190, Pa=42); src['6550A'] = ['GE 6550A']
ds('2A3', 'RCA 2A3', Va=300, Pa=15)
ds('ECC99', 'JJ ECC99', Va=400, Ik=60, Pa=3.5, Vh=6.3, Ih=0.8)
ds('12AU7', 'GE 12AU7-A', 'peak plate voltage is the published pulse rating (deflection service)', Ikp=60, Vap=1200)
ds('12BH7', 'EI 12BH7 (frank.yueksel.org)', 'class A1 values; 450 V and 1500 V pulse in deflection service', Ik=20, Ikp=70, Vap=1500)
types['12BH7']['Va'] = 300; src['12BH7'].append('class A1 anode voltage')
ds('12B4A', 'GE 12B4A', Ikp=105)
for k in ('6BM8P', '6BM8T'): pass
ds('6BM8P', 'Svetlana 6BM8', 'Svetlana prints 600 V DC; the European 300 V is used here', Va=300, Vg2=300, Ik=50, Pa=7, Vap=2500, Vhk=100)
ds('6BM8T', 'Svetlana 6BM8', Va=300, Ik=15, Pa=1, Vhk=100)
ds('6SN7', 'JJ 6SN7 / GE 6SN7GTB', '450 V applies to GTA/GTB; early 6SN7GT 300 V', Va=450, Ik=20, Pa=5, Vh=6.3, Ih=0.6)
ds('6W6', 'RCA RC-29 chart', Va=330, Vg2=165, Pa=12, Pg2=1.35, Vh=6.3, Ih=1.2)
ds('6F6', 'tube chart (TubePad)', Va=375, Pa=11, Pg2=3.75, Vh=6.3, Ih=0.7)
ds('6C33CB', '6C33C-B datasheet', '250 V above 30 W anode dissipation (450 V at 30 W or less); currents for both halves', Va=250, Ik=600, Pa=60, Vh=6.3, Ih=6.6)
ds('6C19P', 'Russian 6S19P data', 'maximum anode current used as cathode current', Va=350, Pa=11, Ik=140, Vhk=250, Vh=6.3, Ih=1.0)
ds('KT90', 'Ei KT90', Va=750, Vg2=650, Ik=230, Pa=50, Pg2=8, Vh=6.3, Ih=1.6)
ds('KT77', 'JJ KT77 / Genalex', 'Genalex screen limit 650 V (JJ prints 800 V)', Va=800, Vg2=650, Ik=180, Pa=25, Pg2=6, Vh=6.3, Ih=1.4)
ds('PX25', 'r-type PX25', 'late version: 30 W; the app keeps 25 W', Va=500, Pa=25, Vh=4, Ih=2)
ds('PX4', 'r-type PX4', 'post-war version', Va=300, Pa=15, Vh=4, Ih=1)
ds('45', 'r-type type 45', Va=275, Vh=2.5, Ih=1.5)
ds('RE604', 'KyteLabs table', Va=250, Pa=10)
ds('6080', '6080 data (r-type)', Va=250, Pa=13, Ik=125, Vh=6.3, Ih=2.5)
ds('6AS7G', 'Svetlana 6AS7', Ik=125, Vh=6.3, Ih=2.5)
ds('6267', 'TAD EF86/6267', Va=300, Vg2=200, Pa=1, Pg2=0.2, Ik=6)
ds('7591', 'Philips 7591S', Ik=85)
ds('6CW5', 'KyteLabs 6CW5', Pa=12, Pg2=1.75)
ds('3C33', 'RCA 3C33', 'per section', Vap=2000, Ik=120, Ikp=500, Pa=15, Vh=12.6, Ih=1.125)
ds('801', 'RCA transmitting guide', Va=600, Pa=20, Vh=7.5)

ALIAS = {'12BH7A': '12BH7', '12AU7A': '12AU7', 'GL211': '211', 'WE300B': '300B', '6SL7GT': '6SL7', '6SN7GTB': '6SN7', '6V6GTA': '6V6', '6BQ5': 'EL84', 'ECC88': '6DJ8',
         '6C33C': '6C33CB', 'L6_AN': '6L6', '6550': '6550A', '6EJ7T': None}
ALIAS = {k: v for k, v in ALIAS.items() if v}

# ---- every base type in the library ----
lib = json.load(open(os.path.join(ROOT, 'out', 'spice-tube-library.json'), encoding='utf-8'))
clean = lambda n: re.sub(r'_AN$', '', re.sub(r'\s*\(.*\)$', '', n)).strip()
allnames = {clean(t['name']): t for t in lib['tubes']}
pent = {n for n, t in allnames.items() if t['base'] != 'tri'}
def basekey(n):
    if n.endswith('T') and n[:-1] in pent: n = n[:-1]
    return ALIAS.get(n, n)
rows = {}
for t in lib['tubes']:
    k = basekey(clean(t['name']))
    r = rows.setdefault(k, {'pent': False, 'names': []})
    r['pent'] |= t['base'] != 'tri'; r['names'].append(t['name'])
filled = os.path.join(D, 'filled.csv')
if os.path.exists(filled):
    for r in csv.DictReader(open(filled, encoding='utf-8-sig')):
        k = r['Type'].strip(); r = {h.split(' (')[0]: x for h, x in r.items() if h}   # headers may carry units: "Vh (V)"
        v = {f: num(r.get(f, '') or '') for f in F}   # blanks and n/a leave the table alone
        v = {a: b for a, b in v.items() if b is not None and types.get(k, {}).get(a) != b}
        if v: types.setdefault(k, {}).update(v); src.setdefault(k, []).append('filled by hand')
for k, n in notes_extra.items(): notes.setdefault(k, []).append(n)
types = {k: v for k, v in types.items() if v}
shown = {}
# values the app already had built in (regex table in tube.js) fill what the sources above did not
js = "const T=require('%s/tube.js');console.log(JSON.stringify(Object.fromEntries(%s.map(k=>[k,T.builtIn(k)]))))" % (ROOT, json.dumps(sorted(rows)))
for k, b in json.loads(subprocess.check_output(['node', '-e', js])).items():
    if b:
        new = {f: x for f, x in b.items() if x and f not in types.get(k, {})}
        if new: shown[k] = new; src.setdefault(k, []).append('app built-in table')
fmt = lambda x: ('%g' % x)
with open(os.path.join(D, 'ratings.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['Type', 'Kind'] + F + ['Source', 'Note', 'Library entries'])
    for k in sorted(rows, key=lambda s: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', s)]):
        v = {**types.get(k, {}), **shown.get(k, {})}
        w.writerow([k, 'pentode/tetrode' if rows[k]['pent'] else 'triode'] + [fmt(v[x]) if x in v else '' for x in F] + [' + '.join(src.get(k, [])), '; '.join(notes.get(k, [])), '; '.join(rows[k]['names'])])
body = ',\n'.join('  %s: {%s}' % (json.dumps(k), ', '.join('%s: %s' % (x, fmt(types[k][x])) for x in F if x in types[k])) for k in sorted(types))
p = os.path.join(ROOT, 'tube.js'); s = open(p, encoding='utf-8').read()
block = '// >>> TYPES (generated by data/make_ratings.py: do not edit by hand)\nconst TYPES = {\n' + body + '\n};\nconst ALIAS = ' + json.dumps(ALIAS) + ';\n// <<< TYPES\n'
if '// >>> TYPES' in s: s = re.sub(r'// >>> TYPES.*?// <<< TYPES\n', lambda m: block, s, flags=re.S)
else: s = s.replace('// plate/screen ratings and heaters for common tubes', block + '// plate/screen ratings and heaters for common tubes')
open(p, 'w', encoding='utf-8').write(s)
tot = len(rows); have = lambda f: sum(f in types.get(k, {}) or f in shown.get(k, {}) for k in rows)
print(tot, 'types;', ' '.join('%s %d' % (f, have(f)) for f in F))
print('no data at all:', len([k for k in rows if k not in types and k not in shown]), [k for k in rows if k not in types and k not in shown])
print('keys not in library:', [k for k in types if k not in rows])
