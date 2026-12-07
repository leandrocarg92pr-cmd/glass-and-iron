"""Where each character of index.html comes from: build.py's splice replayed as a list of chunks.

Each chunk is (text, part, offset of the text in that part). Markers are split in build.py's order, so the parts
spliced inside ui.js (I18N, SCHEM, ..., ABUI) cut ui.js into several chunks and ui.js offsets stay file offsets.
locate() turns a V8 function range (UTF-16 offsets in one inline script) into a part, character offsets in the
part and 1-based line numbers."""
import bisect, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def _read(f):
    with open(os.path.join(ROOT, f), encoding='utf-8') as fh: return fh.read()   # text mode: LF, as build.py reads

def splice_order():
    return re.findall(r"\('(/\*[A-Z0-9]+\*/)',\s*'([\w.]+)'\)", _read('build.py'))

class Provenance:
    def __init__(self, html=None):
        chunks = [('shell.html', 0, _read('shell.html'))]
        self.text = {'shell.html': chunks[0][2]}
        for tag, f in splice_order():
            t = self.text[f] = _read(f)
            out = []
            for part, off, s in chunks:
                pieces = s.split(tag)
                if len(pieces) == 1: out.append((part, off, s)); continue
                o = off
                for i, pc in enumerate(pieces):
                    if pc: out.append((part, o, pc))
                    o += len(pc) + len(tag)
                    if i < len(pieces) - 1: out.append((f, 0, t))
            chunks = out
        self.chunks, self.starts, pos = chunks, [], 0
        for part, off, s in chunks: self.starts.append(pos); pos += len(s)
        self.html = ''.join(s for _, _, s in chunks)
        built = _read('index.html') if html is None else html
        if self.html != built: raise SystemExit('provenance: shell.html + parts do not rebuild index.html (run build.py)')
        self.lines = {p: [0] + [m.end() for m in re.finditer('\n', t)] for p, t in self.text.items()}
        self._src = {}

    def _script(self, src):
        k = hash(src)
        if k not in self._src:
            base = self.html.find(src)
            astral, u = [], 0                      # UTF-16 offsets of characters outside the BMP (two units each)
            for ch in src:
                if ord(ch) > 0xFFFF: astral.append(u); u += 2
                else: u += 1
            self._src[k] = (base, astral, u)
        return self._src[k]

    def line(self, part, i):
        return bisect.bisect_right(self.lines[part], i)

    def locate(self, src, so, eo):
        """(part, start, end, startLine, endLine) for the UTF-16 range [so, eo) of script src; None for the whole
        script or a script not in index.html. A range that runs past its chunk is clipped to the chunk."""
        base, astral, n16 = self._script(src)
        if base < 0 or (so == 0 and eo >= n16): return None
        idx = lambda o: o - bisect.bisect_left(astral, o)
        A, B = base + idx(so), base + idx(eo)
        k = bisect.bisect_right(self.starts, A) - 1
        part, off, s = self.chunks[k]
        a = off + A - self.starts[k]
        b = off + min(B, self.starts[k] + len(s)) - self.starts[k]
        return part, a, b, self.line(part, a), self.line(part, max(a, b - 1))
