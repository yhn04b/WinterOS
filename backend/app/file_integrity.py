"""File SHA-256 hashing (RUST-001).

Default backend is the Rust extension (`winter_rust.sha256_file` /
`winter_rust.Sha256Hasher`) when it is built, which is always the case
in the Rust experiment environment. The original Python implementation
is retained verbatim as the differential-test reference and as an
explicit fallback:

- ``WINTER_RUST_HASH_BACKEND=python`` forces the Python implementation.
- ``WINTER_RUST_HASH_BACKEND=rust`` forces Rust and fails loudly when
  the extension is missing.
- Unset (auto): Rust when the extension is importable, otherwise the
  Python implementation (plain V1 environments without the experiment
  extension). A Rust call that fails at runtime is never silently
  retried through Python; errors propagate with the same ``OSError``
  semantics as ``open()``/``hashlib``.
"""

import hashlib
import os
from pathlib import Path

from .rust_bridge import RustBridgeUnavailable, load_bridge

ENV_VAR = "WINTER_RUST_HASH_BACKEND"


def _backend() -> str:
    value = os.environ.get(ENV_VAR, "auto").lower()
    if value not in ("auto", "rust", "python"):
        raise ValueError(f"{ENV_VAR} must be auto, rust or python, got {value!r}")
    if os.environ.get("WINTER_RUST_REQUIRE_BRIDGE") == "1":
        # Forced acceptance: business paths must actually run Rust.
        # A conflicting explicit Python selection is an error, never a
        # silent Python run; explicit-fallback tests must clear the
        # forced-acceptance flag to distinguish themselves.
        if value == "python":
            raise ValueError(
                "WINTER_RUST_REQUIRE_BRIDGE=1 conflicts with "
                f"{ENV_VAR}=python; forced acceptance must run Rust"
            )
        return "rust"
    return value


def sha256_file_python(path) -> str:
    """Original Python implementation, retained as reference/fallback."""
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def sha256_file(path) -> str:
    """SHA-256 hex digest of a file; Rust by default in the experiment."""
    backend = _backend()
    if backend == "python":
        return sha256_file_python(path)
    if backend == "rust":
        return load_bridge().sha256_file(str(path))
    try:
        module = load_bridge()
    except RustBridgeUnavailable:
        return sha256_file_python(path)
    return module.sha256_file(str(path))


class _PythonHasher:
    """hashlib-backed hasher with the same update/hexdigest surface."""

    def __init__(self):
        self._inner = hashlib.sha256()

    def update(self, data: bytes) -> None:
        self._inner.update(data)

    def hexdigest(self) -> str:
        return self._inner.hexdigest()


def new_hasher():
    """Incremental SHA-256 hasher (Rust by default in the experiment)."""
    backend = _backend()
    if backend == "python":
        return _PythonHasher()
    if backend == "rust":
        return load_bridge().Sha256Hasher()
    try:
        module = load_bridge()
    except RustBridgeUnavailable:
        return _PythonHasher()
    return module.Sha256Hasher()


def sha256_stream(stream, chunk_size: int = 1024**2) -> str:
    """SHA-256 hex digest of a binary stream, read in bounded chunks."""
    if isinstance(chunk_size, bool) or not isinstance(chunk_size, int) or chunk_size <= 0:
        raise ValueError(f"chunk_size must be a positive int, got {chunk_size!r}")
    hasher = new_hasher()
    while chunk := stream.read(chunk_size):
        hasher.update(chunk)
    return hasher.hexdigest()
