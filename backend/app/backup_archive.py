"""Backup archive writing entry point (RUST-004).

The backup format is a ZIP with stored (uncompressed) members:
``winter_os.db``, ``pdf/<key>`` attachments, then ``manifest.json``
(version 1, per-file SHA-256). Python keeps orchestration: SQLite
snapshot, validation, manifest construction and restore. Only the
archive member writing (streaming copy + CRC + SHA-256 in a single
pass) is migrated to Rust; the Python reference below preserves the
original two-pass behaviour (zipfile write, then digest re-read).
"""

import os
import zipfile
from pathlib import Path

from . import file_integrity
from .rust_bridge import RustBridgeMissing, load_bridge


def _backend() -> str:
    forced = os.environ.get("WINTER_RUST_REQUIRE_BRIDGE") == "1"
    backend = os.environ.get("WINTER_RUST_ARCHIVE_BACKEND", "auto")
    if backend not in ("auto", "rust", "python"):
        raise ValueError(f"invalid WINTER_RUST_ARCHIVE_BACKEND: {backend!r}")
    if forced:
        if backend == "python":
            raise ValueError(
                "WINTER_RUST_REQUIRE_BRIDGE=1 conflicts with "
                "WINTER_RUST_ARCHIVE_BACKEND=python"
            )
        return "rust"
    return backend


def write_archive_python(path, entries):
    """Original implementation: zipfile stored write, then digest."""
    hashes = {}
    with zipfile.ZipFile(path, "w") as archive:
        for name, source in entries:
            archive.write(source, name)
    for name, source in entries:
        hashes[name] = file_integrity.sha256_file_python(source)
    return hashes


def write_archive(path, entries):
    """Write stored members to ``path``; return {arcname: sha256}.

    ``entries`` is a list of (arcname, source path). The manifest
    member is appended by the caller. On Rust failure the partial
    output is removed by the Rust side and the error propagates;
    there is no automatic Python retry after partial writes.
    """
    backend = _backend()
    if backend == "python":
        return write_archive_python(path, entries)
    try:
        bridge = load_bridge()
    except RustBridgeMissing:
        if backend == "auto":
            return write_archive_python(path, entries)
        raise
    results = bridge.write_backup_archive(
        str(Path(path)), [(name, str(Path(source))) for name, source in entries]
    )
    return {name: digest for name, digest, _size in results}
