"""Run after cargo build from the repository root."""
import datetime
import sys
import base64
import json
import os
import secrets
import socket
import sqlite3
import subprocess
import tempfile
import time
import urllib.request as web
from contextlib import closing, contextmanager
from http.cookiejar import CookieJar
from pathlib import Path

from backup import snapshot
sys.path.insert(0,str(Path(__file__).resolve().parents[1] / "deploy"))
from daily_backup import rotate

token = secrets.token_hex(32)
key = base64.b64encode(os.urandom(32)).decode()
credentials = dict(username=secrets.token_hex(10), password=secrets.token_hex(20))


@contextmanager
def server(db):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}"
    env = dict(os.environ, PORT=str(port), DATABASE_URL=f"sqlite://{db.name}?mode=rwc",
               BAO_ADMIN_PHONE="", BAO_ADMIN_TOKEN=token, BAO_SETTINGS_KEY=key, BAO_SECURE_COOKIE="false",
               BAO_ORIGINS=url)
    child = subprocess.Popen([str(Path("target/debug/bao-api" + (".exe" if os.name == "nt" else "")).resolve())],
                             cwd=db.parent, env=env, stdout=subprocess.DEVNULL)
    client = web.build_opener(web.ProxyHandler({}), web.HTTPCookieProcessor(CookieJar()))

    def api(path, body=None, method=None):
        data = json.dumps(body).encode() if body is not None else None
        headers = {"Content-Type": "application/json", "X-BAO": "1", "X-BAO-Admin": token}
        req = web.Request(url + "/api/v1/" + path, data, headers, method=method)
        with client.open(req, timeout=10) as res:
            return json.loads(res.read() or "null")

    try:
        for _ in range(100):
            try:
                client.open(url + "/health", timeout=1).close()
                break
            except OSError:
                time.sleep(.1)
        if child.poll() is not None:
            raise RuntimeError("Test API failed to start")
        yield api
    finally:
        child.terminate()
        child.wait(timeout=10)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        live, copy, restored = [Path(tmp) / (n + ".sqlite") for n in ("live", "copy", "restored")]
        with server(live) as api:
            api("auth/register", credentials)
            api("me/settings", {"memory": True}, "PATCH")
            api("records", {"kind": "memory", "content": "violet"})
            chat = api("conversations", {"title": "history"})
            api("conversations", {"title":"temporary", "temporary":True})
            api("admin/google", {"login": "restore-test", "secret": secrets.token_hex(32)})
            for i in range(9):
                rotate(live, Path(tmp)/"daily", datetime.date(2026,1,i+1))
            assert len(list((Path(tmp)/"daily").glob("*.sqlite"))) == 7
            snapshot(Path(tmp)/"daily"/"bao-2026-01-09.sqlite", copy)
            try:
                snapshot(copy, live)
            except FileExistsError:
                pass
            else:
                raise RuntimeError("Overwrite protection failed")
        snapshot(copy, restored)
        with closing(sqlite3.connect(restored)) as db:
            assert db.execute("SELECT COUNT(*) FROM temporary_chats").fetchone()[0] == 0
            assert db.execute("SELECT COUNT(*) FROM conversations").fetchone()[0] == 1
        with server(restored) as api:
            api("auth/login", credentials)
            assert api("records")[0]["content"] == "violet"
            assert len(api("conversations")) == 1
            assert api("conversations")[0]["id"] == chat["id"]
            config = api("admin/status")["google"]
            assert config["login"] == "restore-test" and config["hasSecret"]
        print("Restore drill passed")
