"""3D ofis üçün kiçik lokal server (yalnız Python stdlib).

- /                 → web/ qovluğu (statik səhifə)
- /vendor/three/... → node_modules/three (Three.js)
- /api/roster       → konfiqdəki layihələrin .claude/agents/*.md + ~/.claude/agents/*.md
- /api/events?since=N → events.jsonl-in N baytından sonrakı yeni sətirlər

Yalnız 127.0.0.1-ə bağlanır — şəbəkədən görünmür.
"""
import json
import os
import re
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ROOT, "web")
THREE = os.path.join(ROOT, "node_modules", "three")
EVENTS_FILE = os.path.join(os.path.expanduser("~"), ".claude", "office", "events.jsonl")
INITIAL_TAIL_BYTES = 64 * 1024  # ilk açılışda son ~64 KB tarixçə

FRONTMATTER_RE = re.compile(r"^---\s*\n(.*?)\n---", re.S)


def load_config():
    with open(os.path.join(ROOT, "office.config.json"), encoding="utf-8") as fh:
        return json.load(fh)


def parse_agent(path, project):
    with open(path, encoding="utf-8", errors="ignore") as fh:
        m = FRONTMATTER_RE.match(fh.read())
    if not m:
        return None
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line and not line.startswith(" "):
            key, val = line.split(":", 1)
            meta[key.strip()] = val.strip().strip("\"'")
    name = meta.get("name") or os.path.splitext(os.path.basename(path))[0]
    desc = meta.get("description", "")
    # Kartda yalnız ilk iki cümlə — tam təsvir uzundur
    first = " ".join(re.split(r"(?<=[.!?])\s", desc)[:2])
    return {"name": name, "description": first[:260], "model": meta.get("model", ""), "project": project}


def roster():
    cfg = load_config()
    agents, seen = [], set()
    dirs = [(os.path.join(p, ".claude", "agents"), os.path.basename(p.rstrip("/\\"))) for p in cfg.get("projects", [])]
    dirs.append((os.path.join(os.path.expanduser("~"), ".claude", "agents"), "user"))
    for folder, project in dirs:
        if not os.path.isdir(folder):
            continue
        for fn in sorted(os.listdir(folder)):
            if fn.endswith(".md"):
                a = parse_agent(os.path.join(folder, fn), project)
                if a and a["name"] not in seen:
                    seen.add(a["name"])
                    agents.append(a)
    return {"agents": agents}


def events_since(since):
    if not os.path.exists(EVENTS_FILE):
        return {"offset": 0, "events": []}
    size = os.path.getsize(EVENTS_FILE)
    if since < 0 or since > size:  # ilk sorğu və ya fayl rotasiya olunub
        since = max(0, size - INITIAL_TAIL_BYTES) if since < 0 else 0
    with open(EVENTS_FILE, "rb") as fh:
        fh.seek(since)
        chunk = fh.read(size - since)
    lines = chunk.decode("utf-8", errors="ignore").splitlines()
    if since > 0 and chunk[:1] != b"{":
        lines = lines[1:]  # yarımçıq ilk sətri at
    events = []
    for line in lines:
        try:
            events.append(json.loads(line))
        except ValueError:
            pass
    return {"offset": size, "events": events}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB, **kwargs)

    def log_message(self, *args):
        pass  # konsolu sorğu loqları ilə doldurmayaq

    def send_json(self, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def translate_path(self, path):
        clean = urlparse(path).path
        if clean.startswith("/vendor/three/"):
            rel = os.path.normpath(clean[len("/vendor/three/"):]).lstrip("\\/")
            full = os.path.abspath(os.path.join(THREE, rel))
            # Yol keçidinə (../) qarşı: nəticə THREE qovluğundan kənara çıxmamalıdır
            return full if full.startswith(os.path.abspath(THREE) + os.sep) else os.path.join(WEB, "__404__")
        return super().translate_path(path)

    def do_GET(self):
        url = urlparse(self.path)
        try:
            if url.path == "/api/roster":
                return self.send_json(roster())
            if url.path == "/api/events":
                since = int(parse_qs(url.query).get("since", ["-1"])[0])
                return self.send_json(events_since(since))
        except Exception:
            self.send_error(500)
            return
        return super().do_GET()


SimpleHTTPRequestHandler.extensions_map.update({".js": "text/javascript", ".mjs": "text/javascript"})


def main():
    # Windows konsolu (cp1254) Azərbaycan hərflərini çap edə bilmir
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    port = int(load_config().get("port", 8765))
    url = f"http://127.0.0.1:{port}/"
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError:
        # Port artıq məşğuldur — çox güman ofis artıq açıqdır, sadəcə brauzeri aç
        print(f"Ofis artıq işləyir: {url}")
        webbrowser.open(url)
        return
    print(f"3D Ofis: {url}  (bağlamaq üçün bu pəncərəni bağla)")
    if "--no-browser" not in sys.argv:
        webbrowser.open(url)
    server.serve_forever()


if __name__ == "__main__":
    main()
