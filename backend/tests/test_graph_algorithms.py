"""RUST-002: differential + business tests for DAG cycle detection."""

import random

import pytest

from fastapi.testclient import TestClient

from backend.app.graph_algorithms import find_cycle, find_cycle_python
from backend.app.main import app
from backend.tests.test_rust_bridge import EXTENSION_AVAILABLE, REQUIRE_BRIDGE


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("WINTER_DATA_DIR", str(tmp_path))
    with TestClient(app) as c:
        yield c


def require_rust():
    if not EXTENSION_AVAILABLE:
        if REQUIRE_BRIDGE:
            pytest.fail("forced acceptance but winter_rust extension missing")
        pytest.skip("winter_rust extension not built in this environment")

CASES = [
    {},
    {"a": []},
    {"a": [], "b": [], "c": []},
    {"a": ["b"], "b": ["c"], "c": []},
    {"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []},
    {"a": ["b"], "b": [], "x": ["y"], "y": []},
    {"a": ["a"]},
    {"a": ["b"], "b": ["a"]},
    {"a": ["b"], "b": ["c"], "c": ["a"], "d": []},
    {"a": ["b", "b"], "b": []},
    {"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": ["b"]},
]


def assert_valid_cycle(deps, cycle):
    assert cycle is not None and cycle[0] == cycle[-1] and len(cycle) >= 2
    # graphlib convention: each next node lists the previous as a
    # prerequisite ("is prerequisite of" direction).
    for prev, nxt in zip(cycle, cycle[1:]):
        assert prev in deps[nxt], (prev, nxt, cycle)


@pytest.mark.parametrize("deps", CASES)
def test_differential_fixed_cases(deps):
    expected = find_cycle_python(deps)
    actual = find_cycle(deps)
    assert (expected is None) == (actual is None)
    if actual is not None:
        assert_valid_cycle(deps, actual)
        assert_valid_cycle(deps, expected)


def test_differential_random_graphs_fixed_seed():
    rng = random.Random(20270102)
    for trial in range(300):
        n = rng.randint(0, 40)
        ids = [f"n{i}" for i in range(n)]
        deps = {i: [] for i in ids}
        for i in ids:
            for _ in range(rng.randint(0, 3)):
                if ids:
                    deps[i].append(rng.choice(ids))
        expected = find_cycle_python(deps)
        actual = find_cycle(deps)
        assert (expected is None) == (actual is None), (trial, deps)
        if actual is not None:
            assert_valid_cycle(deps, actual)


def test_deep_chain_and_large_random_dag():
    n = 20000
    deps = {f"n{i}": ([f"n{i-1}"] if i else []) for i in range(n)}
    assert find_cycle(deps) is None
    deps["n0"] = [f"n{n-1}"]
    cycle = find_cycle(deps)
    assert cycle[0] == cycle[-1] and len(cycle) == n + 1

    rng = random.Random(7)
    m = 5000
    dag = {}
    for i in range(m):
        dag[f"n{i}"] = [f"n{rng.randrange(i)}" for _ in range(rng.randint(0, 3))] if i else []
    assert find_cycle(dag) is None
    assert find_cycle_python(dag) is None
    dag["n0"] = [f"n{m-1}"]  # inserting this edge must form a cycle
    assert_valid_cycle(dag, find_cycle(dag))
    assert find_cycle_python(dag) is not None


def test_unknown_and_duplicate_rejected_by_rust(monkeypatch):
    require_rust()
    monkeypatch.setenv("WINTER_RUST_GRAPH_BACKEND", "rust")
    with pytest.raises(ValueError):
        find_cycle({"a": ["missing"]})


def test_explicit_python_fallback_and_forced_conflict(monkeypatch):
    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE", raising=False)
    monkeypatch.setenv("WINTER_RUST_GRAPH_BACKEND", "python")
    assert find_cycle({"a": ["a"]}) == ["a", "a"]
    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    with pytest.raises(ValueError):
        find_cycle({"a": []})
    monkeypatch.setenv("WINTER_RUST_GRAPH_BACKEND", "bogus")
    with pytest.raises(ValueError):
        find_cycle({"a": []})


def test_forced_mode_business_uses_rust(client, monkeypatch):
    require_rust()
    import winter_rust

    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    monkeypatch.delenv("WINTER_RUST_GRAPH_BACKEND", raising=False)
    calls = []
    original = winter_rust.find_cycle

    def spy(deps):
        calls.append(deps)
        return original(deps)

    monkeypatch.setattr(winter_rust, "find_cycle", spy)
    tree = client.get("/api/v1/tree").json()
    node = tree["nodes"][0]
    # Self-dependency must be rejected through the Rust path.
    resp = client.patch(
        f"/api/v1/nodes/{node['id']}", json={"prerequisite_ids": [node["id"]]}
    )
    assert resp.status_code == 422
    assert resp.json()["error"]["code"] == "CYCLE_DETECTED"
    cycle = resp.json()["error"]["details"]["cycle_path"]
    assert cycle[0] == cycle[-1] and node["id"] in cycle
    assert calls, "business path did not call Rust find_cycle"
    # A legal update also goes through Rust and succeeds.
    resp = client.patch(
        f"/api/v1/nodes/{node['id']}", json={"prerequisite_ids": []}
    )
    assert resp.status_code == 200
    assert len(calls) >= 2
