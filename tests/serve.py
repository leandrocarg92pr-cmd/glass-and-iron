"""Serve the repository on a free local port for checks that reload the page.
Headless Chromium sometimes loses localStorage across a reload of a file:// page."""
import functools, http.server, os, threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def app_url():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d/index.html' % srv.server_port
