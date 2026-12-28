import json
from http.server import BaseHTTPRequestHandler
from pathlib import Path

from triage import triage


class handler(BaseHTTPRequestHandler):
    def load_sample(self):
        sample = Path(__file__).resolve().parents[1] / "client-inbox.json"
        return json.loads(sample.read_text(encoding="utf-8-sig"))

    def send_json(self, data, status=200):
        payload = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        self.send_json(list(triage(self.load_sample())))

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 16_000:
                self.send_json({"error": "The example is too long or empty."}, 400)
                return
            example = json.loads(self.rfile.read(length))
            subject, body = example["subject"], example["body"]
            if not isinstance(subject, str) or not isinstance(body, str) or not body.strip():
                raise ValueError
            if len(subject) > 160 or len(body) > 2000:
                raise ValueError
        except (KeyError, TypeError, ValueError):
            self.send_json({"error": "Enter an example with a body of up to 2,000 characters."}, 400)
            return

        sample = self.load_sample()
        sample["inbox"] = [{"id": "example", "subject": subject, "body": body}]
        self.send_json(next(triage(sample)))
