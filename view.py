#!/usr/bin/env python3
"""Show a graph file and pick up changes each time the page is reloaded.

  python3 view.py path/to/graph.json              http://localhost:7836, this computer only
  python3 view.py graph.json --host 0.0.0.0       your home network too. There is no login.

It only reads, and it serves nothing but the viewer and that one file.
"""
import argparse
from email.utils import formatdate
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).resolve().parent
PAGES = {"/": ("index.html", "text/html"), "/viewer.js": ("viewer.js", "text/javascript"), "/demo-graph.js": ("demo-graph.js", "text/javascript"),
         "/vendor/3d-force-graph.min.js": ("vendor/3d-force-graph.min.js", "text/javascript")}


class Handler(BaseHTTPRequestHandler):
    graph = None
    timeout = 20

    def log_message(self, *args):
        pass

    def do_GET(self):
        path, extra = urlsplit(self.path).path, {}
        try:
            if path == "/graph.json" and self.graph:
                body, kind = self.graph.read_bytes(), "application/json"
                extra = {"Last-Modified": formatdate(self.graph.stat().st_mtime, usegmt=True), "X-Graph-Name": quote(self.graph.name)}
            elif path in PAGES:
                body, kind = (ROOT / PAGES[path][0]).read_bytes(), PAGES[path][1] + "; charset=utf-8"
            else:
                return self.send_error(404)
        except OSError:
            return self.send_error(503)
        self.send_response(200)
        for k, v in {"Content-Type": kind, "Content-Length": len(body), "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", **extra}.items():
            self.send_header(k, str(v))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="3D Graph Viewer")
    ap.add_argument("graph", nargs="?", type=Path, help="a graph.json file. Leave it out for the demo")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=7836)
    a = ap.parse_args()
    if a.graph and not a.graph.is_file():
        ap.error(f"no such file: {a.graph}")
    Handler.graph = a.graph
    httpd = ThreadingHTTPServer((a.host, a.port), Handler)
    print(f"Open http://localhost:{a.port}  (Ctrl+C to stop)", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
