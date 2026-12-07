#!/usr/bin/env python3
"""Golden outputs for the print-only checks (task 012).

A check in SCOPE prints values and has no failure path of its own. Its stdout, normalised, is stored in
tests/golden/<script>.txt (extras: tests/golden/extra-<script>.txt); release.py fails the step when the output
differs: same lines, same text, numbers equal within a tolerance (tests/golden/tol.json per script, else
relative 1e-6 / absolute 1e-9).

Normalisation: CRLF to LF; every match of a pattern in tests/golden/IGNORE is removed (a line left empty is
dropped, so a pattern that matches the whole line drops it); trailing spaces stripped; blank lines dropped.
IGNORE: one regex per line, then ' # ' and the reason; '@name.py ' in front limits it to one script.

    python tests/golden.py --selftest
    python release.py --update-golden [names]     the only way a golden changes; read its diff before committing
"""
import difflib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(HERE, 'golden')
TOL = {'rel': 1e-6, 'abs': 1e-9}

# print-only, deterministic (task 012 inventory; tasks/012-result.md). Extras are named as in release.py (basename).
SCOPE = ['check.py', 'check2.py', 'check3.py', 'check4.py', 'check5.py', 'check6.py', 'check7.py', 'check8.py',
         'check9.py', 'check10.py', 'check11.py', 'check12.py', 'check13.py', 'check14.py', 'check15.py',
         'check16.py', 'check17.py', 'check18.py', 'check19.py', 'check20.py', 'check21.py', 'check22.py',
         'check23.py', 'check24.py', 'check25.py', 'check26.py', 'check27.py', 'check28.py', 'check29.py',
         'check30.py', 'check31.py', 'check32.py',
         'ro.py', 'boot.py', 'classic.py', 'fresh.py', 'libnames.py']
EXTRAS = {'ro.py', 'boot.py', 'classic.py', 'fresh.py', 'libnames.py', 'saved.py', 'notice.py'}

NUM = re.compile(r'(?:(?<![\w.])-)?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?')

def path(name):
    return os.path.join(DIR, ('extra-' if name in EXTRAS else '') + name.replace('.py', '') + '.txt')

def ignores(name=None, text=None):
    """[(regex, reason)] from tests/golden/IGNORE (or the given text) that apply to this script."""
    if text is None:
        f = os.path.join(DIR, 'IGNORE')
        text = open(f, encoding='utf-8').read() if os.path.exists(f) else ''
    out = []
    for line in text.splitlines():
        if not line.strip() or line.lstrip().startswith('#'): continue
        rx, _, reason = line.partition(' # ')
        rx = rx.rstrip()
        if rx.startswith('@'):
            only, _, rx = rx[1:].partition(' ')
            if name != only: continue
        out.append((re.compile(rx.strip()), reason.strip()))
    return out

def normalise(text, name=None, ign=None):
    ign = ignores(name) if ign is None else ign
    lines = []
    for l in text.replace('\r\n', '\n').replace('\r', '\n').split('\n'):
        l = l.rstrip()
        if not l: continue
        for rx, _ in ign: l = rx.sub('', l)
        l = l.rstrip()
        if l: lines.append(l)
    return '\n'.join(lines) + ('\n' if lines else '')

def split(line):
    """(shape, numbers): the text with each number replaced by '#', and the numbers."""
    nums = [m.group(0) for m in NUM.finditer(line)]
    return NUM.sub('#', line), nums

def tol_for(name):
    f = os.path.join(DIR, 'tol.json')
    t = dict(TOL)
    if name and os.path.exists(f): t.update(json.load(open(f, encoding='utf-8')).get(name, {}))
    return t

def close(a, b, tol):
    try: x, y = float(a), float(b)
    except ValueError: return a == b
    return abs(x - y) <= max(tol['abs'], tol['rel'] * max(abs(x), abs(y)))

def compare(golden, text, tol=TOL):
    """Differences between two normalised texts, as (line number in the new text, was, now); [] when equal."""
    g, t = golden.splitlines(), text.splitlines()
    gs, ts = [split(l) for l in g], [split(l) for l in t]
    sm = difflib.SequenceMatcher(None, [s for s, _ in gs], [s for s, _ in ts], autojunk=False)
    out = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == 'equal':
            for k in range(i2 - i1):
                a, b = gs[i1 + k][1], ts[j1 + k][1]
                if not all(close(x, y, tol) for x, y in zip(a, b)): out.append((j1 + k + 1, g[i1 + k], t[j1 + k]))
            continue
        for k in range(max(i2 - i1, j2 - j1)):
            was = g[i1 + k] if i1 + k < i2 else '(no line)'
            now = t[j1 + k] if j1 + k < j2 else '(no line)'
            out.append((min(j1 + k, len(t)) + 1, was, now))
    return out

def judge(name, bad):
    """A release.py judge: exit 0 and no failure pattern, then the golden comparison."""
    def j(rc, out, stdout=None):
        if rc != 0 or bad.search(out): return False, out
        f = path(name)
        if not os.path.exists(f):
            return False, 'no golden: run python release.py --update-golden %s' % name
        now = normalise(out if stdout is None else stdout, name)
        diffs = compare(open(f, encoding='utf-8').read(), now, tol_for(name))
        if not diffs: return True, out
        lines = ['golden %s line %d: was %s now %s' % (name, n, w[:150], s[:150]) for n, w, s in diffs[:5]]
        if len(diffs) > 5: lines.append('golden %s: %d lines differ in all' % (name, len(diffs)))
        return False, '\n'.join(lines)
    j.lines = 6
    return j

def update(name, stdout):
    """Write the golden for this output; returns a unified diff against the old one ('' when unchanged)."""
    f = path(name)
    old = open(f, encoding='utf-8').read() if os.path.exists(f) else ''
    new = normalise(stdout, name)
    os.makedirs(DIR, exist_ok=True)
    with open(f, 'w', encoding='utf-8', newline='\n') as h: h.write(new)
    rel = os.path.relpath(f, os.path.dirname(HERE)).replace(os.sep, '/')
    return ''.join(difflib.unified_diff(old.splitlines(True), new.splitlines(True), 'a/' + rel, 'b/' + rel))

def selftest():
    T = TOL
    base = 'Output power 54.1 W\nZaa 6600 ohm, -3.5e-5 V\n'
    ign = ignores(text='load \\d+\\.\\d+s # timing\n@check17.py ^only17.* # one script\n^\\s*time: .* # wall clock')
    cases = [
        ('equal', compare(base, base, T) == []),
        ('number inside tolerance', compare(base, base.replace('54.1', '54.10000001'), T) == []),
        ('number outside tolerance', [n for n, *_ in compare(base, base.replace('54.1', '54.2'), T)] == [1]),
        ('negative exponent', [n for n, *_ in compare(base, base.replace('-3.5e-5', '-3.6e-5'), T)] == [2]),
        ('sign change', len(compare(base, base.replace('-3.5e-5', '3.5e-5'), T)) == 1),
        ('absolute tolerance', compare('x 0\n', 'x 1e-12\n', T) == []),
        ('extra line', compare(base, base + 'new line\n', T) == [(3, '(no line)', 'new line')]),
        ('missing line', compare(base, 'Zaa 6600 ohm, -3.5e-5 V\n', T) == [(1, 'Output power 54.1 W', '(no line)')]),
        ('text change', [n for n, *_ in compare(base, base.replace('ohm', 'Ohm'), T)] == [2]),
        ('more numbers in a line', len(compare('a 1 b\n', 'a 1 b 2\n', T)) == 1),
        ('IGNORE removes a span', normalise('trade load 1.3s ok\n', ign=ign) == 'trade  ok\n'),
        ('IGNORE drops a whole line', normalise('a\n  time: 12:00\nb\n', ign=ign) == 'a\nb\n'),
        ('IGNORE per script', normalise('only17 x\n', 'check17.py', ignores('check17.py', '@check17.py ^only17.* # x')) == ''
                              and normalise('only17 x\n', 'check3.py', ignores('check3.py', '@check17.py ^only17.* # x')) == 'only17 x\n'),
        ('CRLF and trailing spaces', normalise('a  \r\nb\r\n\r\n', ign=[]) == 'a\nb\n'),
        ('blank lines dropped', normalise('\n\na\n\n\nb\n', ign=[]) == 'a\nb\n'),
        ('judge: no golden fails', not judge('no-such-check.py', re.compile('^FAIL', re.M))(0, 'x')[0]),
    ]
    for n, ok in cases: print('%-4s %s' % ('ok' if ok else 'FAIL', n))
    bad = [n for n, ok in cases if not ok]
    print('%d of %d passed' % (len(cases) - len(bad), len(cases)))
    return not bad

if __name__ == '__main__':
    if '--selftest' in sys.argv: sys.exit(0 if selftest() else 1)
    print(__doc__)
