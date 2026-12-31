import json
import socket
import subprocess as sp
import tempfile
import urllib.request
from pathlib import Path

with socket.socket() as sock, tempfile.TemporaryDirectory() as d:
    sock.bind(("127.0.0.1", 0))
    sock.listen()
    url = "http://127.0.0.1:" + str(sock.getsockname()[1])
    proc = sp.Popen(
        [Path(__file__).with_name("isolated-test")], stdin=sock, stdout=sp.PIPE
    )
    try:
        assert proc.stdout.readline() == b"ready\n"
        assert json.load(urllib.request.urlopen(url + "/ping", timeout=4)) == {
            "ok": True
        }
        html = sp.check_output(
            [
                "google-chrome",
                "--headless",
                "--user-data-dir=" + d,
                "--disable-background-networking",
                "--no-first-run",
                "--virtual-time-budget=4000",
                "--dump-dom",
                url + "/check",
            ],
            timeout=22,
            stderr=sp.DEVNULL,
        )
        assert b"<title>PASS</title>" in html, html[:200]
        print("PASS HTTP /ping, Chrome click OK + simulated network failure ERROR")
    finally:
        proc.kill()
        proc.wait()
