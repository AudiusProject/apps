import http.server, os, pathlib, sys
root = pathlib.Path(sys.argv[1]); root.mkdir(parents=True, exist_ok=True)
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        key = os.path.basename(self.path)
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        tmp = root / f'{key}.tmp'; tmp.write_bytes(body); os.replace(tmp, root / f'{key}.state')
        cmd = root / f'{key}.cmd'; out = b''
        if cmd.exists():
            out = cmd.read_bytes(); cmd.unlink()
        self.send_response(200); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out)
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', 8099), H).serve_forever()
