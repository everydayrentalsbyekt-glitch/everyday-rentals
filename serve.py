"""Local test server for Everyday Rentals by EKT (no caching, so changes show on refresh).
Run:  python3 serve.py   then open http://localhost:3013"""
import http.server, socketserver

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

socketserver.ThreadingTCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(('', 3013), NoCache) as s:
    print('Everyday Rentals by EKT running at http://localhost:3013')
    s.serve_forever()
