#!/usr/bin/env python3
"""Lightweight server for portfolio with file upload support."""
import http.server
import json
import os
import urllib.parse
import uuid
from pathlib import Path

PORT = 8888
BASE_DIR = Path(__file__).parent
UPLOAD_DIR = BASE_DIR / "assets"
UPLOAD_DIR.mkdir(exist_ok=True)


class PortfolioHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def do_POST(self):
        if self.path == "/upload":
            self._handle_upload()
        elif self.path == "/save-card":
            self._handle_save_card()
        else:
            self.send_error(404)

    def _handle_upload(self):
        content_type = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in content_type:
            self.send_error(400, "Expected multipart/form-data")
            return

        boundary = content_type.split("boundary=")[-1].encode()
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)

        # Parse multipart
        parts = body.split(b"--" + boundary)
        file_data = None
        filename = None

        for part in parts:
            if b"Content-Disposition" not in part:
                continue
            header_end = part.find(b"\r\n\r\n")
            if header_end == -1:
                continue
            header = part[:header_end].decode("utf-8", errors="replace")
            data = part[header_end + 4:]
            if data.endswith(b"\r\n"):
                data = data[:-2]

            if "filename=" in header:
                # Extract filename
                for seg in header.split(";"):
                    seg = seg.strip()
                    if seg.startswith("filename="):
                        filename = seg.split("=", 1)[1].strip('" ')
                        break
                file_data = data

        if not file_data or not filename:
            self.send_error(400, "No file found in upload")
            return

        # Generate safe filename with correct extension
        ext = Path(filename).suffix
        if not ext:
            # Guess from content type
            mime = self.headers.get("Content-Type", "")
            if "png" in mime: ext = ".png"
            elif "jpg" in mime or "jpeg" in mime: ext = ".jpg"
            elif "gif" in mime: ext = ".gif"
            elif "mp4" in mime or "quicktime" in mime or "video" in mime: ext = ".mp4"
            elif "webm" in mime: ext = ".webm"
            else: ext = ".bin"
        safe_name = f"upload_{uuid.uuid4().hex[:8]}{ext}"
        filepath = UPLOAD_DIR / safe_name

        with open(filepath, "wb") as f:
            f.write(file_data)

        # Return JSON with the URL
        response = json.dumps({"url": f"assets/{safe_name}", "name": safe_name})
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(response.encode())

        print(f"  ✅ Uploaded: {safe_name} ({len(file_data)} bytes)")

    def _handle_save_card(self):
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)
        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            self.send_error(400, "Invalid JSON")
            return

        cards_file = BASE_DIR / "cards_data.json"
        # Load existing or start fresh
        if cards_file.exists():
            with open(cards_file, "r") as f:
                cards = json.load(f)
        else:
            cards = {}

        # Save by card index
        idx = str(data.get("id", "0"))
        cards[idx] = data

        with open(cards_file, "w") as f:
            json.dump(cards, f, ensure_ascii=False, indent=2)

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(b'{"ok":true}')
        print(f"  💾 Card {idx} saved")

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def log_message(self, format, *args):
        print(f"  [{self.address_string()}] {format % args}")


if __name__ == "__main__":
    print(f"\n  🚀 Portfolio server running at: http://localhost:{PORT}")
    print(f"  📂 Serving from: {BASE_DIR}")
    print(f"  📤 Upload directory: {UPLOAD_DIR}")
    print(f"  Press Ctrl+C to stop\n")
    http.server.HTTPServer(("0.0.0.0", PORT), PortfolioHandler).serve_forever()
