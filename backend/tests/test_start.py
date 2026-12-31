"""Exercise the launcher against a disposable npm fixture, never the frontend checkout."""

import json
import os
import shlex
import shutil
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

import pytest

ROOT = Path(__file__).resolve().parents[2]


def unused_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_for(proc, port, path):
    for _ in range(150):
        assert proc.poll() is None
        try:
            with urlopen(f"http://127.0.0.1:{port}{path}", timeout=1) as response:
                return response.read()
        except OSError:
            time.sleep(0.1)
    pytest.fail("server not ready")


@pytest.mark.skipif(
    not shutil.which("npm") or sys.prefix == sys.base_prefix,
    reason="needs npm and a Python venv",
)
@pytest.mark.parametrize(
    ("flag", "stop"),
    [("--build", signal.SIGINT), ("--dev", signal.SIGTERM), ("--dev", signal.SIGINT)],
)
def test_launcher(tmp_path, flag, stop):
    root = tmp_path / "repo with spaces"
    for name in ("scripts/start.sh", "backend/requirements.txt", "backend/__init__.py"):
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / name, root / name)
    for folder in ("backend/app", "backend/migrations"):
        shutil.copytree(ROOT / folder, root / folder)
    venv = root / "backend/.venv"
    venv.mkdir()
    (venv / "bin").mkdir()
    interpreter = venv / "bin/python"
    interpreter.write_text(f'#!/bin/sh\nexec {shlex.quote(sys.executable)} "$@"\n')
    interpreter.chmod(0o755)
    shutil.copy(root / "backend/requirements.txt", venv / ".requirements")
    fixture = root / "frontend"
    fixture.mkdir()
    port = unused_port()
    ui = unused_port()
    (fixture / "package.json").write_text(
        json.dumps(
            {
                "scripts": {
                    "build": "mkdir -p dist && echo built > dist/index.html",
                    "dev": "node server.js",
                }
            }
        )
    )
    (fixture / "server.js").write_text(
        "require('http').createServer((req,res)=>res.end('dev')).listen("
        + str(ui)
        + ",'127.0.0.1')"
    )
    proc = subprocess.Popen(
        [root / "scripts/start.sh", flag],
        cwd=tmp_path,
        env=dict(
            os.environ,
            WINTER_HOST="127.0.0.1",
            WINTER_PORT=str(port),
            WINTER_DATA_DIR=str(tmp_path / "db"),
        ),
    )
    try:
        assert json.loads(wait_for(proc, port, "/api/v1/health"))["node_count"] == 32
        if flag == "--dev":
            assert wait_for(proc, ui, "/") == b"dev"
        else:
            assert wait_for(proc, port, "/route").strip() == b"built"
    finally:
        proc.send_signal(stop)
        proc.wait(timeout=10)
    for target in (port, ui):
        with socket.socket() as s:
            assert s.connect_ex(("127.0.0.1", target)) != 0
