"""RUST-004 backup archive tests. Differential tests require Rust."""

import hashlib
import io
import json
import os
import secrets
import zipfile

import pytest
from fastapi.testclient import TestClient

from backend.app.backup_archive import write_archive, write_archive_python
from backend.app.main import app


def require_rust():
    try:
        import winter_rust
    except ImportError:
        if os.environ.get("WINTER_RUST_REQUIRE_BRIDGE") == "1":
            raise
        pytest.skip("winter_rust extension not built")
    return winter_rust


def make_entries(tmp_path):
    (tmp_path / "sub").mkdir()
    files = {
        "winter_os.db": secrets.token_bytes(100_000),
        "pdf/中文 文件.pdf": b"%PDF-" + secrets.token_bytes(50_000),
        "pdf/empty.pdf": b"",
        "sub/nested.bin": b"\x00" * 10_000,
    }
    entries = []
    for name, data in files.items():
        source = tmp_path / ("src-" + name.replace("/", "_"))
        source.write_bytes(data)
        entries.append((name, source))
    return files, entries


def read_archive(path):
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None
        return {
            info.filename: (info.compress_type, archive.read(info.filename))
            for info in archive.infolist()
        }


def test_rust_python_archive_equivalence(tmp_path):
    require_rust()
    files, entries = make_entries(tmp_path)
    rust_path, python_path = tmp_path / "rust.zip", tmp_path / "python.zip"
    rust_hashes = write_archive(rust_path, entries)
    python_hashes = write_archive_python(python_path, entries)
    assert rust_hashes == python_hashes
    for name, data in files.items():
        assert rust_hashes[name] == hashlib.sha256(data).hexdigest()
    rust_members, python_members = read_archive(rust_path), read_archive(python_path)
    assert rust_members.keys() == python_members.keys()
    for name in files:
        # Stored members, identical content (metadata may differ).
        assert rust_members[name] == python_members[name] == (zipfile.ZIP_STORED, files[name])


def test_guards_and_failure_cleanup(tmp_path):
    require_rust()
    source = tmp_path / "a.bin"
    source.write_bytes(b"data")
    for bad in ("../evil", "/abs", "a//b", "a/./b", "", "a\\b"):
        target = tmp_path / "bad.zip"
        with pytest.raises(OSError):
            write_archive(target, [(bad, source)])
        assert not target.exists()
    with pytest.raises(OSError):  # duplicate member
        write_archive(tmp_path / "dup.zip", [("x", source), ("x", source)])
    assert not (tmp_path / "dup.zip").exists()
    with pytest.raises(OSError):  # missing source, partial removed
        write_archive(
            tmp_path / "m.zip", [("ok", source), ("gone", tmp_path / "nope")]
        )
    assert not (tmp_path / "m.zip").exists()
    assert source.read_bytes() == b"data"  # source untouched
    link = tmp_path / "link.bin"
    link.symlink_to(source)
    with pytest.raises(OSError):  # symlink source rejected
        write_archive(tmp_path / "s.zip", [("x", link)])
    assert not (tmp_path / "s.zip").exists()
    existing = tmp_path / "existing.zip"
    existing.write_bytes(b"keep")
    with pytest.raises(OSError):  # never clobber existing output
        write_archive(existing, [("x", source)])
    assert existing.read_bytes() == b"keep"


def test_backend_selection_and_fallback(tmp_path, monkeypatch):
    require_rust()
    source = tmp_path / "a.bin"
    source.write_bytes(b"data")
    monkeypatch.setenv("WINTER_RUST_ARCHIVE_BACKEND", "bogus")
    with pytest.raises(ValueError):
        write_archive(tmp_path / "x.zip", [("x", source)])
    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    monkeypatch.setenv("WINTER_RUST_ARCHIVE_BACKEND", "python")
    with pytest.raises(ValueError):
        write_archive(tmp_path / "x.zip", [("x", source)])
    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE")
    monkeypatch.setenv("WINTER_RUST_ARCHIVE_BACKEND", "python")
    hashes = write_archive(tmp_path / "p.zip", [("x", source)])
    assert hashes["x"] == hashlib.sha256(b"data").hexdigest()


def seed_client(tmp_path, monkeypatch):
    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    client = TestClient(app)
    client.__enter__()
    paper = client.post("/api/v1/papers", json={"title": "RUST-004"}).json()
    pdf = b"%PDF-" + secrets.token_bytes(80_000)
    assert client.post(
        "/api/v1/papers/" + paper["id"] + "/pdf",
        files={"file": ("paper.pdf", pdf)},
    ).is_success
    return client, pdf


def restore(client, archive):
    sha = hashlib.sha256(archive).hexdigest()
    result = client.post(
        "/api/v1/backup/restore",
        files={"file": ("winter.zip", archive)},
        data={"sha256": sha, "confirm": "RESTORE"},
    )
    assert result.status_code == 200, result.text
    return result.json()


@pytest.mark.parametrize("producer", ["rust", "python"])
def test_bidirectional_compat(tmp_path, monkeypatch, producer):
    """Archive from one backend restores under the other."""
    winter_rust = require_rust()
    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE", raising=False)
    monkeypatch.setenv("WINTER_RUST_ARCHIVE_BACKEND", producer)
    calls = []
    real = winter_rust.write_backup_archive
    monkeypatch.setattr(
        winter_rust,
        "write_backup_archive",
        lambda *a: calls.append(a) or real(*a),
    )
    client, pdf = seed_client(tmp_path, monkeypatch)
    try:
        archive = client.get("/api/v1/backup").content
        assert bool(calls) == (producer == "rust")
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            manifest = json.loads(z.read("manifest.json"))
            assert manifest["version"] == 1
            for name, digest in manifest["files"].items():
                assert hashlib.sha256(z.read(name)).hexdigest() == digest
        # Switch backend for restore side; restore path itself is
        # unchanged Python, but the retained pre-restore backup is
        # produced by the other backend.
        monkeypatch.setenv(
            "WINTER_RUST_ARCHIVE_BACKEND",
            "python" if producer == "rust" else "rust",
        )
        result = restore(client, archive)
        assert result["pdf_count"] == 1
        papers = client.get("/api/v1/papers").json()["items"]
        assert len(papers) == 1
        again = client.get("/api/v1/backup").content
        with zipfile.ZipFile(io.BytesIO(again)) as z:
            pdf_name = [n for n in z.namelist() if n.startswith("pdf/")][0]
            assert z.read(pdf_name) == pdf
        # Tampered archive rejected, data unchanged.
        tampered = bytearray(archive)
        tampered[len(tampered) // 2] ^= 0xFF
        sha = hashlib.sha256(bytes(tampered)).hexdigest()
        bad = client.post(
            "/api/v1/backup/restore",
            files={"file": ("winter.zip", bytes(tampered))},
            data={"sha256": sha, "confirm": "RESTORE"},
        )
        assert bad.status_code == 422
        assert len(client.get("/api/v1/papers").json()["items"]) == 1
    finally:
        client.__exit__(None, None, None)
