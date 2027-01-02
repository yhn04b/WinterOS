"""Rust experiment bridge (RUST-000).

Loads the optional ``winter_rust`` PyO3 extension built from
``rust/winter-rust``. The experiment build must fail loudly when the
extension is missing instead of silently falling back, so import errors
are re-raised as :class:`RustBridgeUnavailable` with build instructions.
V1 code paths do not import this module.
"""

BUILD_HINT = (
    "Rust 扩展 winter_rust 未构建或不可用。请先构建实验扩展："
    "backend/.venv/bin/pip install maturin && "
    "VIRTUAL_ENV=$PWD/backend/.venv backend/.venv/bin/maturin develop --locked "
    "--manifest-path rust/winter-rust/Cargo.toml"
)


class RustBridgeUnavailable(RuntimeError):
    """Raised when the winter_rust extension cannot be loaded."""


class RustBridgeMissing(RustBridgeUnavailable):
    """The extension is simply not installed (plain V1 environment).

    Only this case may fall back to the Python reference in auto
    mode; a present-but-broken extension (load anomaly) must
    surface instead of being silently masked.
    """


def load_bridge():
    """Import and return the winter_rust extension module.

    Raises RustBridgeUnavailable with build instructions when missing.
    """
    try:
        import winter_rust
    except ModuleNotFoundError as exc:
        if exc.name == "winter_rust":
            raise RustBridgeMissing(BUILD_HINT) from exc
        raise RustBridgeUnavailable(BUILD_HINT) from exc
    except ImportError as exc:
        raise RustBridgeUnavailable(BUILD_HINT) from exc
    return winter_rust


def bridge_status() -> dict:
    """Return bridge metadata, raising clearly when unavailable."""
    module = load_bridge()
    name, version = module.bridge_info()
    return {"module": name, "version": version, "add_check": module.add(2, 3)}
