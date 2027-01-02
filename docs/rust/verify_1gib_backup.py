"""RUST-004 1 GiB business verification (synthetic, isolated).

Seeds ~1020 MiB of synthetic PDF attachments (20 x 50 MiB +
1 x 20 MiB, per-paper cap 50 MiB, payload cap 1 GiB), then via
real HTTP: download backup (Rust archive), validate, restore,
re-download and verify attachment bytes. Prints JSON evidence.
Run: backend/.venv/bin/python docs/rust/verify_1gib_backup.py
"""

import hashlib
import io
import json
import os
import secrets
import sqlite3
import sys
import tempfile
import time
import zipfile
from pathlib import Path

sys.path.insert(0, ".")
os.environ["WINTER_RUST_ARCHIVE_BACKEND"] = "rust"


def main():
    from fastapi.testclient import TestClient

    from backend.app.main import app

    with tempfile.TemporaryDirectory(dir=os.environ.get("WINTER_BENCH_TMP")) as tmp:
        data = Path(tmp)
        os.environ["WINTER_DATA_DIR"] = str(data)
        sizes = [50 * 1024**2] * 20 + [20 * 1024**2]
        expected = {}
        with TestClient(app) as client:
            for i, size in enumerate(sizes):
                paper = client.post(
                    "/api/v1/papers", json={"title": f"synthetic-{i}"}
                ).json()
                pdf = b"%PDF-" + secrets.token_bytes(size - 5)
                resp = client.post(
                    "/api/v1/papers/" + paper["id"] + "/pdf",
                    files={"file": ("p.pdf", pdf)},
                )
                assert resp.is_success, resp.text[:200]
                expected[paper["id"]] = hashlib.sha256(pdf).hexdigest()
                del pdf
            start = time.perf_counter()
            archive = client.get("/api/v1/backup").content
            download_s = time.perf_counter() - start
            sha = hashlib.sha256(archive).hexdigest()
            with zipfile.ZipFile(io.BytesIO(archive)) as z:
                manifest = json.loads(z.read("manifest.json"))
                assert manifest["version"] == 1
                assert len(manifest["files"]) == len(sizes) + 1
            start = time.perf_counter()
            result = client.post(
                "/api/v1/backup/validate",
                files={"file": ("winter.zip", archive)},
            )
            assert result.status_code == 200, result.text[:200]
            assert result.json()["pdf_count"] == len(sizes)
            validate_s = time.perf_counter() - start
            start = time.perf_counter()
            result = client.post(
                "/api/v1/backup/restore",
                files={"file": ("winter.zip", archive)},
                data={"sha256": sha, "confirm": "RESTORE"},
            )
            assert result.status_code == 200, result.text[:200]
            restore_s = time.perf_counter() - start
            del archive
            again = client.get("/api/v1/backup").content
            with zipfile.ZipFile(io.BytesIO(again)) as z:
                pdf_hashes = {
                    hashlib.sha256(z.read(n)).hexdigest()
                    for n in z.namelist()
                    if n.startswith("pdf/")
                }
            assert pdf_hashes == set(expected.values())
            papers = client.get("/api/v1/papers").json()["items"]
            assert len(papers) == len(sizes)
        db = sqlite3.connect(data / "winter_os.db")
        count = db.execute("SELECT count(*) FROM papers").fetchone()[0]
        print(
            json.dumps(
                {
                    "payload_MiB": sum(sizes) // 1024**2,
                    "papers": count,
                    "archive_sha256": sha,
                    "download_s": round(download_s, 2),
                    "validate_s": round(validate_s, 2),
                    "restore_s": round(restore_s, 2),
                    "attachments_verified": len(pdf_hashes),
                }
            )
        )


if __name__ == "__main__":
    main()
