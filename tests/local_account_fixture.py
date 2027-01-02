"""Serve the explicit unconfigured local-only build for legacy vault regression tests.
The configured production sign-in is tested separately by firebase-account-ui.py."""
from http.server import SimpleHTTPRequestHandler
from urllib.parse import urlsplit

class LocalAccountFixtureHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path == '/auth-config.js':
            data = b'window.CoreSignInConfig={};window.CoreFirebaseConfig={};'
            self.send_response(200)
            self.send_header('Content-Type','application/javascript')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()
