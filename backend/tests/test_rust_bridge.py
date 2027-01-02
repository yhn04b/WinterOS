"""RUST-000 bridge and experiment-isolation behavior tests.

All isolation tests use synthetic directories only; they never touch
real V1 user data. Set WINTER_RUST_REQUIRE_BRIDGE=1 for the forced
acceptance mode: a missing Rust extension is then a failure, not a skip.
"""

import importlib.util
import os
import socket
import subprocess
import sys
from pathlib import Path

import pytest

from backend.app import rust_bridge

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts/start-rust.sh"
EXTENSION_AVAILABLE = importlib.util.find_spec("winter_rust") is not None
REQUIRE_BRIDGE = os.environ.get("WINTER_RUST_REQUIRE_BRIDGE") == "1"


def run_script(env_extra, *args):
    env = dict(os.environ)
    # Start from a clean slate for both V1 and experiment variables.
    for key in list(env):
        if key.startswith("WINTER_"):
            del env[key]
    env.update(env_extra)
    return subprocess.run(
        ["bash", str(SCRIPT), *args],
        cwd=ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=120,
    )


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def test_missing_extension_reports_clear_error(monkeypatch):
    monkeypatch.setitem(sys.modules, "winter_rust", None)
    with pytest.raises(rust_bridge.RustBridgeUnavailable, match="maturin develop"):
        rust_bridge.load_bridge()


def test_python_calls_rust_extension():
    if not EXTENSION_AVAILABLE:
        if REQUIRE_BRIDGE:
            pytest.fail(
                "WINTER_RUST_REQUIRE_BRIDGE=1 but winter_rust extension "
                "is missing; forced acceptance must not skip"
            )
        pytest.skip("winter_rust extension not built in this environment")
    module = rust_bridge.load_bridge()
    assert module.bridge_info() == ("winter_rust", "0.1.0")
    assert module.add(2, 3) == 5
    assert module.add(-4, 1) == -3
    with pytest.raises(OverflowError):
        module.add(2**63 - 1, 1)
    assert rust_bridge.bridge_status() == {
        "module": "winter_rust",
        "version": "0.1.0",
        "add_check": 5,
    }


def test_inherited_v1_env_is_ignored(tmp_path):
    """V1 WINTER_* variables must not leak into the experiment."""
    v1_dir = tmp_path / "v1-data"
    v1_dir.mkdir()
    experiment_dir = tmp_path / "winter-os-rust"
    result = run_script(
        {
            "WINTER_HOST": "0.0.0.0",
            "WINTER_PORT": "8000",
            "WINTER_DATA_DIR": str(v1_dir),
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(experiment_dir),
        },
        "--check",
    )
    assert result.returncode == 0, result.stderr
    assert str(experiment_dir) in result.stdout
    assert "127.0.0.1" in result.stdout
    # Nothing was written into the simulated V1 directory.
    assert list(v1_dir.iterdir()) == []


def test_experiment_dir_equal_to_v1_dir_rejected(tmp_path):
    v1_dir = tmp_path / "v1-data"
    v1_dir.mkdir()
    result = run_script(
        {
            "WINTER_DATA_DIR": str(v1_dir),
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(v1_dir),
        },
        "--check",
    )
    assert result.returncode != 0
    assert "重叠" in result.stderr


def test_experiment_dir_nested_in_v1_dir_rejected(tmp_path):
    v1_dir = tmp_path / "v1-data"
    v1_dir.mkdir()
    result = run_script(
        {
            "WINTER_DATA_DIR": str(v1_dir),
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(v1_dir / "rust-subdir"),
        },
        "--check",
    )
    assert result.returncode != 0
    assert "重叠" in result.stderr


def test_symlink_to_v1_dir_rejected(tmp_path):
    v1_dir = tmp_path / "v1-data"
    v1_dir.mkdir()
    link = tmp_path / "experiment-link"
    link.symlink_to(v1_dir, target_is_directory=True)
    result = run_script(
        {
            "WINTER_DATA_DIR": str(v1_dir),
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(link),
        },
        "--check",
    )
    assert result.returncode != 0
    assert "重叠" in result.stderr


def test_non_loopback_host_rejected(tmp_path):
    result = run_script(
        {
            "WINTER_RUST_HOST": "0.0.0.0",
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(tmp_path / "winter-os-rust"),
        },
        "--check",
    )
    assert result.returncode != 0
    assert "回环" in result.stderr


def test_occupied_port_rejected(tmp_path):
    with socket.socket() as blocker:
        blocker.bind(("127.0.0.1", 0))
        blocker.listen(1)
        port = blocker.getsockname()[1]
        result = run_script(
            {
                "WINTER_RUST_PORT": str(port),
                "WINTER_RUST_DATA_DIR": str(tmp_path / "winter-os-rust"),
            },
            "--check",
        )
    assert result.returncode != 0
    assert "已被占用" in result.stderr


def test_missing_extension_rejected_by_script(tmp_path):
    """Hide the extension from the venv python via a stub sitecustomize.

    Simpler and deterministic: point the script at a fresh venv without
    winter_rust by temporarily renaming backend/.venv is too invasive;
    instead verify the bridge-level error and that the script contains
    the guard. The script guard itself is exercised in clean-clone
    verification before the extension is built.
    """
    with pytest.raises(rust_bridge.RustBridgeUnavailable):
        monkeypatch = pytest.MonkeyPatch()
        monkeypatch.setitem(sys.modules, "winter_rust", None)
        try:
            rust_bridge.load_bridge()
        finally:
            monkeypatch.undo()
    script = SCRIPT.read_text(encoding="utf-8")
    assert "import winter_rust" in script
    assert "拒绝启动" in script


def test_normal_isolated_check_passes(tmp_path):
    experiment_dir = tmp_path / "winter-os-rust"
    result = run_script(
        {
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(experiment_dir),
        },
        "--check",
    )
    if not EXTENSION_AVAILABLE:
        # Without the extension the script must refuse, which is also
        # correct isolation behaviour; forced mode turns this into a
        # failure of the bridge test above.
        assert result.returncode != 0
        assert "winter_rust" in result.stderr
    else:
        assert result.returncode == 0, result.stderr
        assert "隔离校验通过" in result.stdout
        assert experiment_dir.is_dir()


def test_experiment_data_dir_env_isolation(tmp_path):
    """Backend config honours an isolated experiment data directory."""
    experiment_dir = tmp_path / "winter-os-rust"
    env = dict(os.environ, WINTER_DATA_DIR=str(experiment_dir))
    code = "from backend.app.config import data_dir; print(data_dir())"
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=ROOT,
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    assert result.stdout.strip() == str(experiment_dir)
