#!/usr/bin/env python3
"""Full run and test maps in the background, on a separate copy of the repository, so work goes on meanwhile.

    python bg.py [--jobs N] [--no-map]   copy the repository as it is now (uncommitted and new files too), then run
                                         `release.py full` and, if green, `tests/mkmap.py` there, detached
    python bg.py mkmap [--jobs N]        the maps alone (after a run whose only failures are known ones)
    python bg.py status                  running or finished, the result, the failures, the times
    python bg.py maps                    bring tests/map.json and tests/fmap.json of that run into this repository
    python bg.py stop                    end the run

The copy is a git worktree next to this folder (<name>-bg; $GI_BG_DIR overrides), reused between runs, with its own
temp folder inside <name>-bg-tmp, so nothing collides with checks run here. Closing the terminal does not stop it.
Edits made here after the start are not in the run."""
import datetime, json, os, pathlib, re, shutil, signal, subprocess, sys, tempfile, time

HERE = pathlib.Path(__file__).resolve().parent
COPY = pathlib.Path(os.environ.get('GI_BG_DIR') or HERE.parent / (HERE.name + '-bg')).resolve()
WORK = COPY.parent / (COPY.name + '-tmp')                      # state, logs and the run's TX_TMP
STATE, FULL_LOG, MAP_LOG = WORK / 'state.json', WORK / 'full.log', WORK / 'mkmap.log'
MAPS = ('tests/map.json', 'tests/fmap.json')
for _s in (sys.stdout, sys.stderr): _s.reconfigure(encoding='utf-8', errors='replace')

def git(*a, cwd=HERE, env=None, check=True):
    p = subprocess.run(['git', *a], cwd=str(cwd), capture_output=True, text=True, encoding='utf-8', errors='replace', env=env)
    if check and p.returncode: sys.exit('git %s: %s' % (' '.join(a), p.stderr.strip()))
    return p.stdout.strip()

def load():
    try: return json.loads(STATE.read_text(encoding='utf-8'))
    except (OSError, ValueError): return {}

def save(s):
    tmp = STATE.with_suffix('.new'); tmp.write_text(json.dumps(s, indent=1), encoding='utf-8'); os.replace(tmp, STATE)

def alive(pid):
    if not pid: return False
    if os.name == 'nt':                                        # os.kill would end the process on Windows
        out = subprocess.run(['tasklist', '/FI', 'PID eq %d' % pid, '/NH'], capture_output=True, text=True, errors='replace').stdout
        return re.search(r'^py\S*\s+%d\b' % pid, out, re.M | re.I) is not None   # python*.exe: a restart can give the number to another program
    try: os.kill(pid, 0)
    except OSError: return False
    try: return open('/proc/%d/stat' % pid).read().rsplit(')', 1)[1].split()[0] != 'Z'
    except OSError: return True

def running(s): return s.get('phase') in ('full', 'mkmap', 'starting') and alive(s.get('pid'))

def snapshot():
    """A commit of the working tree as it is, made through a throwaway index: branch, index and files stay as they are."""
    with tempfile.TemporaryDirectory() as d:
        env = dict(os.environ, GIT_INDEX_FILE=os.path.join(d, 'index'))
        git('read-tree', 'HEAD', env=env); git('add', '-A', env=env)
        tree = git('write-tree', env=env)
    if tree == git('rev-parse', 'HEAD^{tree}'): return git('rev-parse', 'HEAD'), False
    who = dict(os.environ, GIT_AUTHOR_NAME='bg', GIT_AUTHOR_EMAIL='bg@localhost', GIT_COMMITTER_NAME='bg', GIT_COMMITTER_EMAIL='bg@localhost')
    return git('commit-tree', tree, '-p', 'HEAD', '-m', 'bg.py snapshot', env=who), True

def common_dir(d):
    return (pathlib.Path(d) / git('rev-parse', '--git-common-dir', cwd=d, check=False)).resolve()

def package_manager():
    """pnpm as a command: installed, or through Node's corepack, or fetched by npx."""
    for name, rest in (('pnpm', []), ('corepack', ['pnpm']), ('npx', [])):
        exe = shutil.which(name)
        if not exe: continue
        if name == 'npx':
            try: major = re.search(r'"packageManager":\s*"pnpm@(\d+)', (COPY / 'frontend' / 'package.json').read_text(encoding='utf-8'))
            except OSError: major = None
            rest = ['--yes', 'pnpm@' + (major.group(1) if major else 'latest')]
        return [exe, *rest]

def prepare(commit):
    if COPY.exists() and any(COPY.iterdir()):
        if not (COPY / '.git').is_file() or common_dir(COPY) != common_dir(HERE):
            sys.exit('%s exists and is not a copy made by bg.py: move it, or set GI_BG_DIR' % COPY)
        git('checkout', '--quiet', '--force', '--detach', commit, cwd=COPY)
        git('clean', '-fdq', cwd=COPY)                          # ignored files (node_modules) stay
    else:
        git('worktree', 'prune')
        git('worktree', 'add', '--quiet', '--detach', str(COPY), commit)
    front, stamp = COPY / 'frontend', COPY / 'frontend' / 'node_modules' / '.bg-lock'
    lock = git('rev-parse', commit + ':frontend/pnpm-lock.yaml', check=False)
    if not stamp.is_file() or stamp.read_text() != lock:
        pnpm = package_manager()
        if not pnpm: return print('no pnpm, corepack or npx found: lint and the engine baseline will be skipped, so full cannot be green')
        print('installing the copy\'s frontend packages (first run, or the lock file changed)')
        env = dict(os.environ, COREPACK_ENABLE_DOWNLOAD_PROMPT='0', CI='true')
        if subprocess.run([*pnpm, 'install', '--frozen-lockfile'], cwd=str(front), env=env).returncode: sys.exit('pnpm install failed in %s' % front)
        stamp.write_text(lock)

def start(args):
    jobs = int(args[args.index('--jobs') + 1]) if '--jobs' in args else max(1, min(3, (os.cpu_count() or 2) - 1))
    WORK.mkdir(parents=True, exist_ok=True)
    s = load()
    if running(s): sys.exit('a run is going (started %s): python bg.py status, or python bg.py stop' % s['started'])
    commit, dirty = snapshot()
    prepare(commit)
    s = {'phase': 'starting', 'commit': commit, 'head': git('rev-parse', '--short', 'HEAD'), 'dirty': dirty, 'jobs': jobs,
         'full': 'mkmap' not in args, 'map': '--no-map' not in args, 'started': datetime.datetime.now().isoformat(' ', 'seconds')}
    save(s)
    for f in (FULL_LOG, MAP_LOG): f.write_text('', encoding='utf-8')
    kw = {'creationflags': 0x08000000 | 0x00000200} if os.name == 'nt' else {'start_new_session': True}   # no window, own group
    with open(WORK / 'runner.log', 'w') as log:
        subprocess.Popen([sys.executable, str(HERE / 'bg.py'), '--runner'], cwd=str(WORK), stdin=subprocess.DEVNULL,
                         stdout=log, stderr=log, **kw)
    what = 'mkmap' if not s['full'] else 'full run and mkmap' if s['map'] else 'full run'
    print('started: %s of %s%s, --jobs %d\ncopy: %s\nlook: python bg.py status' %
          (what, s['head'], ' + uncommitted changes' if dirty else '', jobs, COPY))

def runner():
    s = load(); s['pid'] = os.getpid(); s['phase'] = 'full' if s['full'] else 'mkmap'; save(s)
    env = dict(os.environ, TX_TMP=str(WORK / 'tmp'), PYTHONUTF8='1', PYTHONIOENCODING='utf-8')
    (WORK / 'tmp').mkdir(exist_ok=True)
    def run(cmd, log):
        t = time.time()
        with open(log, 'w', encoding='utf-8') as f:
            rc = subprocess.run([sys.executable, '-u', *cmd], cwd=str(COPY), env=env, stdout=f, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL).returncode
        return rc, round(time.time() - t)
    if s['full']: s['full_rc'], s['full_s'] = run(['release.py', 'full', '--jobs', str(s['jobs'])], FULL_LOG)
    if s['map'] and s.get('full_rc', 0) == 0:
        s['phase'] = 'mkmap'; save(s)
        s['map_rc'], s['map_s'] = run(['tests/mkmap.py', '--jobs', str(s['jobs'])], MAP_LOG)
    s['phase'] = 'done'; s['finished'] = datetime.datetime.now().isoformat(' ', 'seconds'); save(s)

def tail(p, n):
    try: return p.read_text(encoding='utf-8', errors='replace').rstrip().splitlines()[-n:]
    except OSError: return []

def status():
    s = load()
    if not s: return print('no run yet: python bg.py')
    print('%s%s, started %s, --jobs %d' % (s['head'], ' + uncommitted changes' if s['dirty'] else '', s['started'], s['jobs']))
    if s['phase'] != 'done' and not alive(s.get('pid')):
        if s['phase'] == 'starting' and not tail(WORK / 'runner.log', 1): return print('starting')
        print('STOPPED during %s without a result' % s['phase']); print('\n'.join(tail(WORK / 'runner.log', 5)))
    elif s['phase'] != 'done':
        done = [l for l in tail(FULL_LOG if s['phase'] == 'full' else MAP_LOG, 200) if l.strip()]
        n = sum(1 for l in done if re.match(r'(ok|FAIL|SKIP) ', l)) if s['phase'] == 'full' else len(done)
        print('RUNNING %s: %d %s so far' % (s['phase'], n, 'steps' if s['phase'] == 'full' else 'scripts'))
    if 'full_rc' in s:
        lines = tail(FULL_LOG, 80)
        verdict = lines[-1] if lines else 'no output'
        print('full: %s (%d s)' % (verdict, s['full_s']))
        for l in lines:
            if l.startswith(('failed:', 'slowest:')) or re.match(r'\d+ passed', l): print('  ' + l)
    if 'map_rc' in s:
        print('mkmap: %s (%d s)' % ('written, bring it here with: python bg.py maps' if s['map_rc'] == 0 else 'FAILED', s['map_s']))
        if s['map_rc']: print('\n'.join(tail(MAP_LOG, 5)))
    elif s['phase'] == 'done' and s['map']: print('mkmap: not run, because the full run was not green (if the failures are known ones: python bg.py mkmap)')
    print('logs: %s' % WORK)

def maps():
    s = load()
    if s.get('map_rc') != 0 or s.get('phase') != 'done': sys.exit('no finished map to bring: python bg.py status')
    for f in MAPS: shutil.copyfile(COPY / f, HERE / f)
    print('copied %s (made from %s%s); commit them' % (', '.join(MAPS), s['head'], ' + uncommitted changes' if s['dirty'] else ''))

def stop():
    s = load()
    if not running(s): return print('nothing is running')
    if os.name == 'nt': subprocess.run(['taskkill', '/T', '/F', '/PID', str(s['pid'])], capture_output=True)
    else: os.killpg(s['pid'], signal.SIGKILL)
    s['phase'] = 'stopped'; save(s); print('stopped')

if __name__ == '__main__':
    a = sys.argv[1:]
    cmd = a[0] if a and not a[0].startswith('-') else None
    if '--runner' in a: runner()
    elif '-h' in a or '--help' in a: print(__doc__)
    elif cmd in ('status', 'maps', 'stop'): {'status': status, 'maps': maps, 'stop': stop}[cmd]()
    elif cmd in (None, 'full', 'mkmap'): start(a)
    else: sys.exit('unknown command %r (mkmap, status, maps, stop)' % cmd)
