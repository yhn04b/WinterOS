"""RUST-000 bridge and experiment-isolation tests (synthetic data only)."""

import importlib.util
import os
import subprocess
import sys
from pathlib import Path

import pytest

from backend.app import rust_bridge

ROOT = Path(__file__).resolve().parents[2]
EXTENSION_AVAILABLE = importlib.util.find_spec("winter_rust") is not None


def test_missing_extension_reports_clear_error(monkeypatch):
    monkeypatch.setitem(sys.modules, "winter_rust", None)
    with pytest.raises(rust_bridge.RustBridgeUnavailable, match="maturin develop"):
        rust_bridge.load_bridge()


@pytest.mark.skipif(
    not EXTENSION_AVAILABLE,
    reason="winter_rust extension not built in this environment",
)
def test_python_calls_rust_extension():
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


def test_experiment_start_script_is_isolated():
    script = (ROOT / "scripts/start-rust.sh").read_text(encoding="utf-8")
    assert "8766" in script
    assert "127.0.0.1" in script
    assert "winter-os-rust" in script
    # Must not reuse the V1 data directory or V1 start script defaults.
    assert 'WINTER_DATA_DIR:-$PWD/data' not in script


def test_experiment_data_dir_env_isolation(tmp_path):
    """Backend config honours an isolated experiment data directory."""
    experiment_dir = tmp_path / "winter-os-rust"
    env = dict(os.environ, WINTER_DATA_DIR=str(experiment_dir))
    code = (
        "from backend.app.config import data_dir; "
        "print(data_dir())"
    )
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=ROOT,
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    assert result.stdout.strip() == str(experiment_dir)
