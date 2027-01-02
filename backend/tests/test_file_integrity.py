"""RUST-001 differential and business-path tests for file hashing.

Synthetic data only. Ordinary mode without the Rust extension keeps
the Python reference behaviour; forced mode
(WINTER_RUST_REQUIRE_BRIDGE=1) must not skip the Rust checks.
"""

import hashlib
import io
import os
import secrets

import pytest

from backend.app import file_integrity
from backend.tests.test_rust_bridge import EXTENSION_AVAILABLE, REQUIRE_BRIDGE


def require_rust():
    if not EXTENSION_AVAILABLE:
        if REQUIRE_BRIDGE:
            pytest.fail("forced acceptance but winter_rust extension missing")
        pytest.skip("winter_rust extension not built in this environment")
    import winter_rust

    return winter_rust


def reference(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


CASES = {
    "empty": b"",
    "text": "Winter OS 文件完整性校验\n".encode(),
    "binary": secrets.token_bytes(100_003),
    "large_streaming": secrets.token_bytes(5 * 1024**2 + 123),
}


@pytest.mark.parametrize("name", sorted(CASES))
def test_differential_rust_vs_python(tmp_path, name):
    winter_rust = require_rust()
    path = tmp_path / f"{name}.bin"
    path.write_bytes(CASES[name])
    expected = reference(CASES[name])
    assert winter_rust.sha256_file(str(path)) == expected
    assert file_integrity.sha256_file_python(path) == expected
    assert file_integrity.sha256_file(path) == expected


def test_unicode_path(tmp_path):
    winter_rust = require_rust()
    path = tmp_path / "论文 备份-✓.pdf"
    path.write_bytes(b"%PDF-unicode")
    assert winter_rust.sha256_file(str(path)) == reference(b"%PDF-unicode")
    assert file_integrity.sha256_file(path) == reference(b"%PDF-unicode")


def test_missing_file_exception_parity(tmp_path):
    winter_rust = require_rust()
    missing = tmp_path / "nope.bin"
    with pytest.raises(FileNotFoundError):
        winter_rust.sha256_file(str(missing))
    with pytest.raises(FileNotFoundError):
        file_integrity.sha256_file_python(missing)
    with pytest.raises(FileNotFoundError):
        file_integrity.sha256_file(missing)


def test_directory_exception_parity(tmp_path):
    winter_rust = require_rust()
    with pytest.raises(IsADirectoryError):
        winter_rust.sha256_file(str(tmp_path))
    with pytest.raises(IsADirectoryError):
        file_integrity.sha256_file_python(tmp_path)


@pytest.mark.skipif(
    hasattr(os, "geteuid") and os.geteuid() == 0,
    reason="root ignores file permission bits; result would be meaningless",
)
def test_unreadable_file_exception_parity(tmp_path):
    winter_rust = require_rust()
    path = tmp_path / "secret.bin"
    path.write_bytes(b"secret")
    path.chmod(0)
    try:
        with pytest.raises(PermissionError):
            winter_rust.sha256_file(str(path))
        with pytest.raises(PermissionError):
            file_integrity.sha256_file_python(path)
    finally:
        path.chmod(0o644)


def test_incremental_hasher_parity():
    winter_rust = require_rust()
    data = secrets.token_bytes(300_000)
    rust_hasher = winter_rust.Sha256Hasher()
    for offset in range(0, len(data), 65_537):
        rust_hasher.update(data[offset : offset + 65_537])
    assert rust_hasher.hexdigest() == reference(data)
    # hexdigest is repeatable and does not consume the hasher.
    assert rust_hasher.hexdigest() == reference(data)
    assert file_integrity.sha256_stream(io.BytesIO(data)) == reference(data)


def test_corrupted_file_detected(tmp_path):
    require_rust()
    path = tmp_path / "backup.bin"
    original = secrets.token_bytes(10_000)
    path.write_bytes(original)
    expected = file_integrity.sha256_file(path)
    corrupted = bytearray(original)
    corrupted[123] ^= 0xFF
    path.write_bytes(bytes(corrupted))
    assert file_integrity.sha256_file(path) != expected


def test_explicit_python_fallback(tmp_path, monkeypatch):
    path = tmp_path / "data.bin"
    path.write_bytes(b"fallback")
    # Explicit-fallback test distinguishes itself from forced Rust
    # acceptance by clearing the forced flag.
    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE", raising=False)
    monkeypatch.setenv("WINTER_RUST_HASH_BACKEND", "python")
    assert file_integrity.sha256_file(path) == reference(b"fallback")
    assert file_integrity.sha256_stream(io.BytesIO(b"fallback")) == reference(
        b"fallback"
    )


def test_explicit_rust_backend(tmp_path, monkeypatch):
    require_rust()
    path = tmp_path / "data.bin"
    path.write_bytes(b"rust-forced")
    monkeypatch.setenv("WINTER_RUST_HASH_BACKEND", "rust")
    assert file_integrity.sha256_file(path) == reference(b"rust-forced")


def test_invalid_backend_rejected(tmp_path, monkeypatch):
    monkeypatch.setenv("WINTER_RUST_HASH_BACKEND", "bogus")
    with pytest.raises(ValueError):
        file_integrity.sha256_file(tmp_path / "x.bin")


def test_business_path_calls_rust(tmp_path, monkeypatch):
    """backup.digest (manifest + verify) and upload hashing go via Rust."""
    winter_rust = require_rust()
    from backend.app import backup

    calls = {"file": 0, "hasher": 0, "archive": 0}
    real_file = winter_rust.sha256_file
    real_hasher = winter_rust.Sha256Hasher

    def counting_file(path):
        calls["file"] += 1
        return real_file(path)

    class CountingHasher:
        def __init__(self):
            calls["hasher"] += 1
            self._inner = real_hasher()

        def update(self, data):
            self._inner.update(data)

        def hexdigest(self):
            return self._inner.hexdigest()

    monkeypatch.setattr(winter_rust, "sha256_file", counting_file)
    monkeypatch.setattr(winter_rust, "Sha256Hasher", CountingHasher)
    real_archive = winter_rust.write_backup_archive
    monkeypatch.setattr(
        winter_rust,
        "write_backup_archive",
        lambda *a: calls.__setitem__("archive", calls["archive"] + 1)
        or real_archive(*a),
    )
    monkeypatch.delenv("WINTER_RUST_HASH_BACKEND", raising=False)

    path = tmp_path / "paper.pdf"
    path.write_bytes(b"%PDF-business")
    assert backup.digest(path) == reference(b"%PDF-business")
    assert calls["file"] == 1

    assert file_integrity.sha256_stream(io.BytesIO(b"upload")) == reference(
        b"upload"
    )
    assert calls["hasher"] == 1


def test_backup_roundtrip_uses_rust_digest(tmp_path, monkeypatch):
    """Full export -> validate path with the Rust digest in place."""
    require_rust()
    from fastapi.testclient import TestClient

    from backend.app.main import app

    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("WINTER_RUST_HASH_BACKEND", raising=False)
    with TestClient(app) as client:
        url = "/api/v1/backup"
        archive = client.get(url).content
        result = client.post(
            url + "/validate", files={"file": ("test.zip", archive)}
        )
        assert result.status_code == 200, result.text
        assert result.json()["sha256"] == reference(archive)
        # Tampered archive must fail integrity validation.
        tampered = bytearray(archive)
        tampered[len(tampered) // 2] ^= 0xFF
        bad = client.post(
            url + "/validate", files={"file": ("test.zip", bytes(tampered))}
        )
        assert bad.status_code == 422


def test_forced_mode_conflict_rejected(tmp_path, monkeypatch):
    path = tmp_path / "data.bin"
    path.write_bytes(b"conflict")
    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    monkeypatch.setenv("WINTER_RUST_HASH_BACKEND", "python")
    with pytest.raises(ValueError, match="conflicts"):
        file_integrity.sha256_file(path)


def test_forced_mode_business_uses_rust(tmp_path, monkeypatch):
    winter_rust = require_rust()
    from backend.app import backup

    calls = []
    real = winter_rust.sha256_file
    monkeypatch.setattr(
        winter_rust, "sha256_file", lambda p: calls.append(p) or real(p)
    )
    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    monkeypatch.delenv("WINTER_RUST_HASH_BACKEND", raising=False)
    path = tmp_path / "paper.pdf"
    path.write_bytes(b"%PDF-forced")
    assert backup.digest(path) == reference(b"%PDF-forced")
    assert len(calls) == 1


def test_forced_rust_missing_extension_fails_loudly(tmp_path, monkeypatch):
    from backend.app import file_integrity as fi
    from backend.app.rust_bridge import RustBridgeUnavailable

    def missing():
        raise RustBridgeUnavailable("missing")

    monkeypatch.setattr(fi, "load_bridge", missing)
    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    monkeypatch.delenv("WINTER_RUST_HASH_BACKEND", raising=False)
    path = tmp_path / "data.bin"
    path.write_bytes(b"data")
    with pytest.raises(RustBridgeUnavailable):
        fi.sha256_file(path)


def test_rust_runtime_error_not_silently_fallback(tmp_path, monkeypatch):
    winter_rust = require_rust()

    def boom(path):
        raise RuntimeError("rust defect")

    monkeypatch.setattr(winter_rust, "sha256_file", boom)
    monkeypatch.delenv("WINTER_RUST_HASH_BACKEND", raising=False)
    path = tmp_path / "data.bin"
    path.write_bytes(b"data")
    with pytest.raises(RuntimeError, match="rust defect"):
        file_integrity.sha256_file(path)


def test_exception_attributes_parity(tmp_path):
    winter_rust = require_rust()
    missing = tmp_path / "nope.bin"
    with pytest.raises(FileNotFoundError) as rust_exc:
        winter_rust.sha256_file(str(missing))
    with pytest.raises(FileNotFoundError) as py_exc:
        file_integrity.sha256_file_python(missing)
    assert rust_exc.value.errno == py_exc.value.errno == 2
    assert rust_exc.value.filename == py_exc.value.filename == str(missing)
    with pytest.raises(IsADirectoryError) as rust_dir:
        winter_rust.sha256_file(str(tmp_path))
    with pytest.raises(IsADirectoryError) as py_dir:
        file_integrity.sha256_file_python(tmp_path)
    assert rust_dir.value.errno == py_dir.value.errno
    assert rust_dir.value.filename == str(tmp_path)


@pytest.mark.parametrize("bad", [0, -1, -1024, 1.5, "1024", None, True])
def test_sha256_stream_chunk_size_validation(bad):
    with pytest.raises(ValueError, match="chunk_size"):
        file_integrity.sha256_stream(io.BytesIO(b"data"), chunk_size=bad)


def test_http_backup_with_pdf_calls_rust(tmp_path, monkeypatch):
    """Full HTTP export+validate with a real synthetic PDF, spying Rust."""
    winter_rust = require_rust()
    from fastapi.testclient import TestClient

    from backend.app.main import app

    calls = {"file": 0, "hasher": 0, "archive": 0}
    real_file = winter_rust.sha256_file
    real_hasher = winter_rust.Sha256Hasher
    monkeypatch.setattr(
        winter_rust,
        "sha256_file",
        lambda p: calls.__setitem__("file", calls["file"] + 1) or real_file(p),
    )

    class CountingHasher:
        def __init__(self):
            calls["hasher"] += 1
            self._inner = real_hasher()

        def update(self, data):
            self._inner.update(data)

        def hexdigest(self):
            return self._inner.hexdigest()

    monkeypatch.setattr(winter_rust, "Sha256Hasher", CountingHasher)
    real_archive = winter_rust.write_backup_archive
    monkeypatch.setattr(
        winter_rust,
        "write_backup_archive",
        lambda *a: calls.__setitem__("archive", calls["archive"] + 1)
        or real_archive(*a),
    )
    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("WINTER_RUST_HASH_BACKEND", raising=False)
    with TestClient(app) as client:
        paper = client.post("/api/v1/papers", json={"title": "RUST-001"}).json()
        pdf = b"%PDF-" + secrets.token_bytes(200_000)
        assert client.post(
            "/api/v1/papers/" + paper["id"] + "/pdf",
            files={"file": ("paper.pdf", pdf)},
        ).is_success
        archive = client.get("/api/v1/backup").content
        # RUST-004: manifest hashes computed inside the Rust
        # single-pass archive write.
        assert calls["archive"] >= 1
        before = dict(calls)
        result = client.post(
            "/api/v1/backup/validate",
            files={"file": ("test.zip", archive)},
        )
        assert result.status_code == 200, result.text
        assert result.json()["sha256"] == reference(archive)
        assert result.json()["pdf_count"] == 1
        # Upload-stream hash + extracted-file manifest checks via Rust.
        assert calls["hasher"] > before["hasher"]
        assert calls["file"] > before["file"]
        # Mismatched restore hash rejected by original business rule.
        bad = client.post(
            "/api/v1/backup/restore",
            files={"file": ("test.zip", archive)},
            data={"sha256": "0" * 64, "confirm": "RESTORE"},
        )
        assert bad.status_code == 422
