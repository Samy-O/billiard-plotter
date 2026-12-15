"""Local development server: python3 -m http.server, plus a Cache-Control: no-cache header.

The plain server sends no caching instructions, so browsers may keep using an old copy of a CSS or JS file after it
changes. With no-cache the browser checks each file on every load; unchanged files cost only a short 304 reply.

usage: python3 scripts/serve.py [port]   (default 8000; serves the project folder on 127.0.0.1)
"""
import functools
import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    handler = functools.partial(NoCacheHandler, directory=root)
    print(f'Serving {root} at http://localhost:{port}/ (Ctrl+C to stop)')
    http.server.ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
