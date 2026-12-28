import json
from http.server import BaseHTTPRequestHandler
from pathlib import Path

from triage import triage


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        sample = Path(__file__).resolve().parents[1] / "client-inbox.json"
        inbox = json.loads(sample.read_text(encoding="utf-8-sig"))
        payload = json.dumps(list(triage(inbox))).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(payload)
