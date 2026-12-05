"""Paths shared by the build, the checks and release.py, so they run from any folder on Linux, macOS or Windows.

ROOT  the repository (this file's folder)
TMP   scratch folder: $TX_TMP if set, else the system temp folder (/tmp on Linux, %TEMP% on Windows)
APP   file:// URL of the built index.html
All helpers return forward-slash paths, which Python, Node, Playwright and ngspice accept on every OS."""
import os, pathlib, shutil, tempfile

ROOT = pathlib.Path(__file__).resolve().parent
TMP = pathlib.Path(os.environ.get('TX_TMP') or tempfile.gettempdir()).resolve()
FR = TMP / 'fr'                       # test output (screenshots, harvest results)
APP = (ROOT / 'index.html').as_uri()

def _out(p):
    p.parent.mkdir(parents=True, exist_ok=True)
    return p.as_posix()

def repo(rel):
    """A file in the repository."""
    return (ROOT / rel).as_posix()

def tmp(name):
    """A scratch file (was /tmp/<name>)."""
    return _out(TMP / name)

def fr(name):
    """A test output file (was /tmp/fr/<name>)."""
    return _out(FR / name)

def uri(path):
    """file:// URL of a local path."""
    return pathlib.Path(path).resolve().as_uri()

# ngspice: on Windows the console build is ngspice_con.exe (ngspice.exe opens a window). $NGSPICE overrides.
NGSPICE = os.environ.get('NGSPICE') or shutil.which('ngspice_con') or 'ngspice'
