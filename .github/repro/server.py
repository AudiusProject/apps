import http.server, os, pathlib, re, sys, time
root = pathlib.Path(sys.argv[1]); root.mkdir(parents=True, exist_ok=True)
last = {}
seen = {}
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        key = os.path.basename(self.path)
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        tmp = root / f'{key}.tmp'; tmp.write_bytes(body); os.replace(tmp, root / f'{key}.state')
        evs = [(int(m[1]), m[0]) for m in re.finditer(r'^(\d+):.*$', body.decode('utf-8', 'replace'), re.M)]
        if evs:
            if evs[-1][0] < seen.get(key, 0): seen[key] = 0
            with open(root / f'{key}.timeline', 'a') as f:
                for n, ev in evs:
                    if n > seen.get(key, 0): f.write(f"{time.strftime('%H:%M:%S')}   {ev[:110]}\n")
            seen[key] = evs[-1][0]
        line = re.sub(r'^.*? path=| lag=\d+', lambda m: ' path=' if 'path' in m[0] else '', body.decode('utf-8', 'replace').split('\n')[0])
        if last.get(key) != line:
            last[key] = line
            with open(root / f'{key}.timeline', 'a') as f: f.write(f"{time.strftime('%H:%M:%S')} {line}\n")
        cmd = root / f'{key}.cmd'; out = b''
        if cmd.exists():
            out = cmd.read_bytes(); cmd.unlink()
            with open(root / f'{key}.timeline', 'a') as f: f.write(f"{time.strftime('%H:%M:%S')} >> {out[:40].decode()}\n")
        self.send_response(200); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out)
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', 8099), H).serve_forever()
