"""Function-level selection for `python release.py changed` (task 011), from tests/fmap.json.

select() diffs a changed part against the blob the map was built from (so every hunk is in the map's line
numbers, commits since the map included) and maps each hunk to the functions it touches:
  - old-side lines of each -U0 hunk; a pure insertion after old line a touches a function only if
    start <= a and a + 1 <= end (the innermost such function);
  - a changed old line L touches every function that starts or ends on L, plus the innermost function that
    strictly contains L; with neither, the line is top-level;
  - top-level: the part-level rule for that part (every check whose map.json entry lists it, plus every check
    that loads the page (page_checks), harvest for a part with text, saved.py for SAVED_PARTS);
  - a start-up function (run by the bare start-up) selects the same checks (task 012: the ui level, and
    map.json for tube.js, missed check2 for edits in render and TUBE run); a function no check ran selects the
    smoke set and prints NOT COVERED; any other function selects the checks that ran it;
  - harvest: the hunk has a quote, backtick, TR( or I18N on a changed line (old or new side) and harvest ran
    the function (or the hunk is top-level), in a part with user-visible text;
  - checks that ran the part in Node ("_node") are selected part-level.
Returns None (part-level for the whole part, with the reason printed) when the map's blob is missing or more
than 40 % of the part's lines changed since the map."""
import bisect, os, re, subprocess, tempfile

QUOTE = re.compile(r"""['"`]|TR\(|I18N""")
HUNK = re.compile(r'^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@')

def git(*a, **k):
    return subprocess.run(['git', *a], capture_output=True, text=True, encoding='utf-8', errors='replace', **k)

def runs(ix):
    """fmap.json may store consecutive indices as [a, b] runs."""
    return [k for x in ix for k in (range(x[0], x[1] + 1) if isinstance(x, list) else [x])]

class Map:
    def __init__(self, fm):
        self.fm = fm
        self.ran = {}                                   # part -> {idx: [checks]}
        for n, e in fm['checks'].items():
            for p, ix in e.items():
                if p == '_node': continue
                for i in runs(ix): self.ran.setdefault(p, {}).setdefault(i, []).append(n)
        self.uni = {p: set(runs(ix)) for p, ix in fm['universal'].items()}

def hunks(part, blob):
    """[(old_start, old_count, old_lines, new_lines)] of the part against the blob, or None if the blob is gone."""
    r = git('cat-file', 'blob', blob)
    if r.returncode: return None, 0
    with tempfile.TemporaryDirectory() as d:
        old = os.path.join(d, 'old'); open(old, 'w', encoding='utf-8', newline='\n').write(r.stdout)
        new = os.path.join(d, 'new')
        with open(part, encoding='utf-8') as fh: open(new, 'w', encoding='utf-8', newline='\n').write(fh.read())
        out = git('diff', '--no-index', '-U0', '--no-color', old, new).stdout
    res, cur = [], None
    for l in out.splitlines():
        m = HUNK.match(l)
        if m:
            cur = [int(m.group(1)), 1 if m.group(2) is None else int(m.group(2)), [], []]; res.append(cur)
        elif cur is not None and l[:1] == '-' and not l.startswith('---'): cur[2].append(l[1:])
        elif cur is not None and l[:1] == '+' and not l.startswith('+++'): cur[3].append(l[1:])
    return res, r.stdout.count('\n') + 1

def touched(fns, starts, a, n):
    """Indices of the functions a hunk touches (old line a, n old lines; n == 0: insertion after line a)."""
    def innermost(pred):
        best = None
        for i in range(bisect.bisect_right(starts, max(a, 1) + max(n, 1))):
            s, e, _ = fns[i]
            if pred(s, e) and (best is None or e - s < fns[best][1] - fns[best][0]): best = i
        return best
    if n == 0:
        b = innermost(lambda s, e: s <= a and a + 1 <= e)
        return [] if b is None else [b]
    out = set()
    for L in range(a, a + n):
        out |= {i for i, (s, e, _) in enumerate(fns) if s == L or e == L}
        b = innermost(lambda s, e, L=L: s < L < e)
        if b is not None: out.add(b)
    return sorted(out)

def page_checks(fm):
    """The checks that load the page (all but the Node-only ones): each runs every part's top-level code and
    start-up functions, whatever map.json lists (it lists a part only when a check ran more than its start-up)."""
    return [n for n, e in fm['checks'].items() if set(e) != {'_node'}]

def select(part, M, mp, ui_level, smoke, textless, saved_parts, explain=print):
    """[(step name, reason)] for one changed part, or None to fall back to the part-level rule."""
    fm = M.fm
    blob = fm['parts'].get(part)
    fns = fm['functions'].get(part)
    if not blob or fns is None:
        explain('     %s: not in fmap.json, part-level' % part); return None
    hs, nold = hunks(part, blob)
    if hs is None:
        explain('     %s: blob %s of fmap.json not in this clone, part-level' % (part, blob[:10])); return None
    nch = sum(max(h[1], len(h[3])) for h in hs)
    explain('     %s: %d lines changed since the map (blob %s, %d hunks)' % (part, nch, blob[:10], len(hs)))
    if nch > 0.4 * nold:
        explain('     %s: more than 40 %% of its lines changed since the map, part-level (refresh: python tests/mkmap.py)' % part); return None
    starts = [f[0] for f in fns]
    part_rule = [n for n, e in mp.items() if part in e['parts'] and n != 'harvest.py']
    part_rule += [n for n in page_checks(fm) if n not in part_rule and n != 'harvest.py']
    text = part not in textless
    out = []
    def add(names, why):
        for n in names: out.append((n, why))
    node = [n for n, e in fm['checks'].items() if part in e.get('_node', [])]
    if node: add(node, part + ' (run in Node: part-level)')
    nomap = [n for n in mp if n not in fm['checks'] and part in mp[n]['parts'] and n != 'harvest.py']
    if nomap: add(nomap, part + ' (check not in fmap.json: part-level)')
    for a, n, old, new in hs:
        where = '%s:%d' % (part, a) + ('' if n <= 1 else '-%d' % (a + n - 1)) + (' (insert)' if n == 0 else '')
        quote = text and any(QUOTE.search(l) for l in old + new)
        ix = touched(fns, starts, a, n)
        if not ix:
            sel = part_rule + (['harvest'] if text else []) + (['saved.py'] if part in saved_parts else [])
            add(sel, where + ' top-level')
            explain('     %-28s top-level -> part-level: %d steps' % (where, len(sel))); continue
        for i in ix:
            s, e, name = fns[i]
            label = '%s %s:%d-%d' % (name or '(anonymous)', part, s, e)
            if i in M.uni.get(part, ()):
                # every check that loads the part runs it; since task 012 (golden outputs) any of them can read a
                # number it computes, so the ui level alone is unsound: select every check that runs the part
                sel = part_rule + (['harvest'] if quote else [])
                add(sel, 'start-up function ' + label)
                explain('     %-28s start-up function %s: every check of the part, %d steps%s' % (where, name or '(anonymous)', len(sel), ' + harvest' if quote else ''))
                continue
            ran = M.ran.get(part, {}).get(i, [])
            if not ran:
                add(smoke, 'NOT COVERED ' + label)
                explain('     %-28s NOT COVERED: %s:%s:%d-%d -> smoke set' % (where, part, name or '(anonymous)', s, e)); continue
            sel = [c for c in ran if c != 'harvest.py'] + (['harvest'] if quote and 'harvest.py' in ran else [])
            add(sel, label)
            explain('     %-28s %s -> %s' % (where, label, ', '.join(sel)))
    return out
