"""ngspice with a result cache, for the checks that compare the engines with ngspice.

    from tests.ngcache import ng
    out = ng(netlist_file)                    # stdout of `ngspice -b netlist_file`
    ng(netlist_file, log=log_file)            # `ngspice -b netlist_file -o log_file`

ngspice is deterministic for a given netlist, so a run is looked up by the netlist text (with the temp and repository
folders masked, so every copy of the repository shares the cache), the files it includes, and the ngspice executable
(path, size, time). A change of the app's netlist or of ngspice therefore runs ngspice again. The files the netlist
writes (wrdata, write) and the -o log are stored and restored too. Only runs that exit 0 and write all their files
are stored.

Cache folder: $GI_NGCACHE, else %LOCALAPPDATA%/gi-ngspice-cache (Windows) or ~/.cache/gi-ngspice.
GI_NGCACHE=0 (release.py --no-cache) always runs ngspice."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile

_here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(_here))
from txpaths import ROOT, TMP, NGSPICE

FORMAT = '1'

def folder():
    d = os.environ.get('GI_NGCACHE')
    if d == '0': return None
    if d: return d
    if os.name == 'nt' and os.environ.get('LOCALAPPDATA'): return os.path.join(os.environ['LOCALAPPDATA'], 'gi-ngspice-cache')
    return os.path.join(os.path.expanduser('~'), '.cache', 'gi-ngspice')

def _mask(s):
    for path, tag in ((TMP.as_posix(), '<TMP>'), (ROOT.as_posix(), '<ROOT>')):
        s = s.replace(path, tag).replace(path.replace('/', os.sep), tag)
    return s

def _key(netlist, text, with_log):
    exe = shutil.which(NGSPICE) or NGSPICE
    st = os.stat(exe)
    h = hashlib.sha256()
    for x in (FORMAT, exe, str(st.st_size), str(int(st.st_mtime)), str(with_log), _mask(text)):
        h.update(x.encode('utf-8', 'replace')); h.update(b'\0')
    for inc in re.findall(r'^\s*\.(?:include|inc|lib)\s+"?([^"\n]+?)"?\s*$', text, re.M | re.I):
        p = inc if os.path.isabs(inc) else os.path.join(os.path.dirname(netlist), inc)
        if os.path.isfile(p):
            with open(p, 'rb') as f: h.update(f.read())
    return h.hexdigest()

def _read(p):
    with open(p, 'rb') as f: return f.read().decode('latin-1')     # latin-1 keeps every byte

def _write(p, s):
    with open(p, 'wb') as f: f.write(s.encode('latin-1'))

def ng(netlist, timeout=300, log=None):
    netlist = os.path.abspath(netlist)
    here = os.path.dirname(netlist)      # ngspice runs here: wrdata takes a bare file name, as it cannot take a path with spaces
    with open(netlist, encoding='utf-8', errors='replace') as f: text = f.read()
    cmd = [NGSPICE, '-b', netlist] + (['-o', log] if log else [])
    outs = re.findall(r'^\s*(?:wrdata|write)\s+"?([^\s"]+)', text, re.M | re.I)
    outs = [os.path.join(here, p) for p in outs]          # an absolute p stays as it is
    d = folder()
    if d:
        try: entry = os.path.join(d, _key(netlist, text, bool(log)) + '.json')
        except OSError: d = None                                    # ngspice not found: let the run report it
    if d and os.path.isfile(entry):
        try:
            with open(entry, encoding='utf-8') as f: c = json.load(f)
            if len(c['files']) == len(outs):
                for p, s in zip(outs, c['files']): _write(p, s)
                if log: _write(log, c['log'])
                return c['stdout']
        except (OSError, ValueError, KeyError): pass                # damaged entry: run again
    for p in outs + ([log] if log else []):
        if os.path.exists(p): os.remove(p)                          # never read or store a stale result
    r = subprocess.run(cmd, cwd=here, capture_output=True, text=True, timeout=timeout)
    if d and r.returncode == 0 and all(os.path.isfile(p) for p in outs + ([log] if log else [])):
        try:
            os.makedirs(d, exist_ok=True)
            with tempfile.NamedTemporaryFile('w', encoding='utf-8', dir=d, delete=False, suffix='.tmp') as f:
                json.dump({'stdout': r.stdout, 'log': _read(log) if log else '', 'files': [_read(p) for p in outs]}, f)
            os.replace(f.name, entry)
        except OSError: pass
    return r.stdout
