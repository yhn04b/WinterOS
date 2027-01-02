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


@pytest.fixture(autouse=True)
def _temp_home(tmp_path, monkeypatch):
    """Never let script tests touch the real user HOME."""
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    monkeypatch.setenv("HOME", str(home))
SCRIPT = ROOT / "scripts/start-rust.sh"
EXTENSION_AVAILABLE = importlib.util.find_spec("winter_rust") is not None
REQUIRE_BRIDGE = os.environ.get("WINTER_RUST_REQUIRE_BRIDGE") == "1"


def run_script(env_extra, *args, home=None):
    env = dict(os.environ)
    if home is not None:
        env["HOME"] = str(home)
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
    if not EXTENSION_AVAILABLE:
        # Ordinary mode without the extension: script refuses clearly,
        # and still never touches the simulated V1 directory.
        assert result.returncode != 0
        assert "winter_rust" in result.stderr
    else:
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
    assert "符号链接" in result.stderr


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
    if EXTENSION_AVAILABLE:
        assert "已被占用" in result.stderr
    else:
        # Extension check precedes the port check; refusal is still clear.
        assert "winter_rust" in result.stderr


def test_missing_extension_rejected_by_script(tmp_path):
    """Actually run the script in a copied tree whose venv lacks winter_rust."""
    import shutil

    tree = tmp_path / "clone"
    (tree / "scripts").mkdir(parents=True)
    (tree / "backend" / ".venv" / "bin").mkdir(parents=True)
    shutil.copy(SCRIPT, tree / "scripts" / "start-rust.sh")
    # Venv python without the extension: use a clean interpreter symlink
    # and hide site-packages winter_rust via -I isolated mode wrapper.
    wrapper = tree / "backend" / ".venv" / "bin" / "python"
    wrapper.write_text(
        f"#!{sys.executable}\n"
        "import sys\n"
        "sys.path = [p for p in sys.path if 'site-packages' not in p]\n"
        "sys.modules['winter_rust'] = None\n"
        "if len(sys.argv) > 1 and sys.argv[1] == '-c':\n"
        "    exec(sys.argv[2])\n"
        "elif len(sys.argv) > 1 and sys.argv[1] == '-':\n"
        "    sys.argv = sys.argv[1:]\n"
        "    exec(sys.stdin.read())\n"
        "else:\n"
        "    raise SystemExit('unsupported shim invocation')\n"
    )
    wrapper.chmod(0o755)
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    env = dict(os.environ, HOME=str(home))
    for key in list(env):
        if key.startswith("WINTER_"):
            del env[key]
    env["WINTER_RUST_DATA_DIR"] = str(tmp_path / "winter-os-rust")
    env["WINTER_RUST_PORT"] = str(free_port())
    result = subprocess.run(
        ["bash", str(tree / "scripts" / "start-rust.sh"), "--check"],
        cwd=tree, env=env, capture_output=True, text=True, timeout=60,
    )
    assert result.returncode != 0
    assert "winter_rust 未构建" in result.stderr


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
        # --check is read-only: it must not create the data directory.
        assert not experiment_dir.exists()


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


def test_custom_v1_path_without_marker_rejected(tmp_path):
    """Simulated custom V1 path (has winter_os.db, no env hint) refused."""
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    custom_v1 = tmp_path / "somewhere" / "my-winter-data"
    custom_v1.mkdir(parents=True)
    (custom_v1 / "winter_os.db").write_bytes(b"synthetic")
    result = run_script(
        {
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(custom_v1),
        },
        "--check",
        home=home,
    )
    assert result.returncode != 0
    assert "拒绝启动" in result.stderr


def test_independent_clone_data_dir_rejected(tmp_path):
    """Another clone's data/ dir (non-empty, no marker) refused."""
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    clone_data = tmp_path / "other-clone" / "data"
    clone_data.mkdir(parents=True)
    (clone_data / "winter_os.db").write_bytes(b"synthetic")
    result = run_script(
        {
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(clone_data),
        },
        "--check",
        home=home,
    )
    assert result.returncode != 0


def test_internal_symlink_to_external_data_rejected(tmp_path):
    """Marker present but uploads/pdfs symlink escapes the root."""
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    external = tmp_path / "real-v1-pdfs"
    external.mkdir()
    experiment_dir = tmp_path / "winter-os-rust"
    (experiment_dir / "uploads").mkdir(parents=True)
    (experiment_dir / ".winter-rust-experiment").write_text("winter-os rust experiment data root\n")
    (experiment_dir / "uploads" / "pdfs").symlink_to(
        external, target_is_directory=True
    )
    result = run_script(
        {
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(experiment_dir),
        },
        "--check",
        home=home,
    )
    assert result.returncode != 0
    assert "符号链接" in result.stderr


def test_internal_db_symlink_rejected(tmp_path):
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    external_db = tmp_path / "real-winter_os.db"
    external_db.write_bytes(b"synthetic")
    experiment_dir = tmp_path / "winter-os-rust"
    experiment_dir.mkdir()
    (experiment_dir / ".winter-rust-experiment").write_text("winter-os rust experiment data root\n")
    (experiment_dir / "winter_os.db").symlink_to(external_db)
    result = run_script(
        {
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(experiment_dir),
        },
        "--check",
        home=home,
    )
    assert result.returncode != 0
    assert "符号链接" in result.stderr


def test_check_mode_is_read_only(tmp_path):
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    experiment_dir = tmp_path / "winter-os-rust"
    result = run_script(
        {
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(experiment_dir),
        },
        "--check",
        home=home,
    )
    if EXTENSION_AVAILABLE:
        assert result.returncode == 0, result.stderr
    assert not experiment_dir.exists()
    assert list(home.iterdir()) == []


@pytest.mark.parametrize("bad_port", ["0", "65536", "-1", "abc", "87.66"])
def test_invalid_port_rejected(tmp_path, bad_port):
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    result = run_script(
        {
            "WINTER_RUST_PORT": bad_port,
            "WINTER_RUST_DATA_DIR": str(tmp_path / "winter-os-rust"),
        },
        "--check",
        home=home,
    )
    assert result.returncode != 0
    assert "1-65535" in result.stderr


def test_default_dir_nonempty_without_marker_rejected(tmp_path):
    """Default path gets no exemption from the identity check."""
    home = tmp_path / "home"
    default_dir = home / ".local" / "share" / "winter-os-rust"
    default_dir.mkdir(parents=True)
    (default_dir / "winter_os.db").write_bytes(b"synthetic")
    result = run_script(
        {"WINTER_RUST_PORT": str(free_port())}, "--check", home=home
    )
    assert result.returncode != 0
    assert "无有效实验标记" in result.stderr


def test_default_dir_symlink_rejected(tmp_path):
    home = tmp_path / "home"
    share = home / ".local" / "share"
    share.mkdir(parents=True)
    real = tmp_path / "elsewhere"
    real.mkdir()
    (share / "winter-os-rust").symlink_to(real, target_is_directory=True)
    result = run_script(
        {"WINTER_RUST_PORT": str(free_port())}, "--check", home=home
    )
    assert result.returncode != 0
    assert "符号链接" in result.stderr


@pytest.mark.parametrize("marker_kind", ["wrong_content", "directory", "symlink"])
def test_invalid_marker_rejected(tmp_path, marker_kind):
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    experiment_dir = tmp_path / "winter-os-rust"
    experiment_dir.mkdir()
    marker = experiment_dir / ".winter-rust-experiment"
    if marker_kind == "wrong_content":
        marker.write_text("not the experiment marker\n")
    elif marker_kind == "directory":
        marker.mkdir()
    else:
        target = tmp_path / "marker-target"
        target.write_text("winter-os rust experiment data root\n")
        marker.symlink_to(target)
    result = run_script(
        {
            "WINTER_RUST_PORT": str(free_port()),
            "WINTER_RUST_DATA_DIR": str(experiment_dir),
        },
        "--check",
        home=home,
    )
    assert result.returncode != 0


def test_leading_zero_port_accepted_as_decimal(tmp_path):
    home = tmp_path / "home"
    home.mkdir(exist_ok=True)
    port = free_port()
    result = run_script(
        {
            "WINTER_RUST_PORT": f"0{port}",
            "WINTER_RUST_DATA_DIR": str(tmp_path / "winter-os-rust"),
        },
        "--check",
        home=home,
    )
    if EXTENSION_AVAILABLE:
        assert result.returncode == 0, result.stderr
        assert f"127.0.0.1:{port}" in result.stdout
    else:
        assert result.returncode != 0
        assert "winter_rust" in result.stderr
