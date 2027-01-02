"""RUST-003: differential + business tests for learning aggregation."""

import random
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from backend.app.learning_aggregation import (
    aggregate_learning,
    aggregate_learning_python,
)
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
    # (start, days, minutes, done, active)
    (date(2027, 1, 1), 1, {}, {}, set()),
    (date(2026, 12, 20), 14, {}, {}, set()),
    (date(2026, 12, 20), 14, {"2027-01-02": 0}, {}, set()),  # zero duration
    (
        date(2026, 12, 30),
        5,
        {"2026-12-31": 30, "2027-01-01": 45, "2027-01-03": 10},
        {"2027-01-01": 2},
        {"2026-12-31", "2027-01-01", "2027-01-02"},
    ),  # cross month/year; end date inactive -> streak from yesterday
    (
        date(2024, 2, 27),
        4,
        {"2024-02-29": 60},
        {"2024-02-29": 1},
        {"2024-02-28", "2024-02-29", "2024-03-01"},
    ),  # leap day
    (date(2025, 2, 27), 3, {"2025-03-01": 15}, {}, {"2025-03-01"}),
    (date(1, 1, 1), 3, {"0001-01-01": 5}, {}, {"0001-01-01", "0001-01-02"}),
    (
        date(2027, 1, 1),
        7,
        {"2027-01-07": 90},
        {},
        {"2027-01-07", "2027-01-05"},  # gap -> streak 1
    ),
]


@pytest.mark.parametrize("start,days,minutes,done,active", CASES)
def test_differential_fixed_cases(start, days, minutes, done, active):
    assert aggregate_learning(start, days, minutes, done, active) == (
        aggregate_learning_python(start, days, minutes, done, active)
    )


def test_differential_random_fixed_seed():
    rng = random.Random(20270102)
    for _ in range(200):
        start = date(2020, 1, 1) + timedelta(days=rng.randrange(2500))
        days = rng.randint(1, 90)
        minutes, done, active = {}, {}, set()
        for offset in range(-30, days + 5):
            day = (start + timedelta(days=offset)).isoformat()
            if rng.random() < 0.5:
                minutes[day] = rng.choice([0, 15, 30, 60, 240])
                if minutes[day] > 0:
                    active.add(day)
            if rng.random() < 0.3:
                done[day] = rng.randint(0, 5)
        assert aggregate_learning(start, days, minutes, done, active) == (
            aggregate_learning_python(start, days, minutes, done, active)
        )


def test_large_synthetic_and_overflow():
    require_rust()
    start = date(2000, 1, 1)
    days = 36500
    minutes = {
        (start + timedelta(days=i)).isoformat(): 30 for i in range(0, days, 2)
    }
    active = set(minutes)
    assert aggregate_learning(start, days, minutes, {}, active) == (
        aggregate_learning_python(start, days, minutes, {}, active)
    )
    with pytest.raises(OverflowError):
        aggregate_learning(
            date(2027, 1, 1),
            2,
            {"2027-01-01": 2**63 - 1, "2027-01-02": 1},
            {},
            set(),
        )


def test_fallback_and_forced_conflict(monkeypatch):
    from backend.app import learning_aggregation as la
    from backend.app.rust_bridge import RustBridgeMissing, RustBridgeUnavailable

    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE", raising=False)
    monkeypatch.setenv("WINTER_RUST_LEARNING_BACKEND", "python")
    assert aggregate_learning(date(2027, 1, 1), 1, {}, {}, set())[1] == 0
    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    with pytest.raises(ValueError):
        aggregate_learning(date(2027, 1, 1), 1, {}, {}, set())
    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE")
    monkeypatch.delenv("WINTER_RUST_LEARNING_BACKEND")

    def missing():
        raise RustBridgeMissing("not installed")

    monkeypatch.setattr(la, "load_bridge", missing)
    assert aggregate_learning(date(2027, 1, 1), 1, {}, {}, set())[1] == 0

    def broken():
        raise RustBridgeUnavailable("load anomaly")

    monkeypatch.setattr(la, "load_bridge", broken)
    with pytest.raises(RustBridgeUnavailable):
        aggregate_learning(date(2027, 1, 1), 1, {}, {}, set())


def test_forced_mode_http_business_uses_rust(client, monkeypatch):
    require_rust()
    import winter_rust

    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    monkeypatch.delenv("WINTER_RUST_LEARNING_BACKEND", raising=False)
    calls = []
    original = winter_rust.aggregate_learning

    def spy(*args):
        calls.append(args)
        return original(*args)

    monkeypatch.setattr(winter_rust, "aggregate_learning", spy)
    resp = client.get(
        "/api/v1/analytics/learning",
        params={"days": 14, "end_date": "2027-01-02"},
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["days"] == 14 and len(body["daily_minutes"]) == 14
    assert body["end_date"] == "2027-01-02"
    assert calls, "business path did not call Rust aggregate_learning"


def test_date_bounds_and_exception_semantics():
    require_rust()
    import winter_rust

    # date.max single day works in both.
    args = (date.max, 1, {}, {}, set())
    assert aggregate_learning(*args) == aggregate_learning_python(*args)
    # Window ending beyond date.max: Rust ValueError; Python
    # reference raises OverflowError from timedelta arithmetic.
    # Documented unavoidable difference (business path validates
    # days<=90 and end_date via API schema, so unreachable there).
    with pytest.raises(ValueError):
        winter_rust.aggregate_learning(date.max.toordinal(), 2, [], [], [])
    with pytest.raises(OverflowError):
        aggregate_learning_python(date.max, 2, {}, {}, set())
    for bad in [(0, 1), (-5, 1), (date.max.toordinal() + 1, 1), (739983, 0), (739983, -3)]:
        with pytest.raises(ValueError):
            winter_rust.aggregate_learning(bad[0], bad[1], [], [], [])


def test_auto_runtime_exception_propagates(monkeypatch):
    require_rust()
    import winter_rust

    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE", raising=False)
    monkeypatch.delenv("WINTER_RUST_LEARNING_BACKEND", raising=False)

    def boom(*args):
        raise RuntimeError("rust runtime boom")

    monkeypatch.setattr(winter_rust, "aggregate_learning", boom)
    with pytest.raises(RuntimeError, match="rust runtime boom"):
        aggregate_learning(date(2027, 1, 1), 1, {}, {}, set())


def test_http_nonempty_records_python_rust_parity(client, monkeypatch):
    require_rust()
    import winter_rust

    # Seed: logs on 2026-12-30/31 + 2027-01-02 (gap on 01-01),
    # plus active days before the window so streak crosses the
    # window start; done tasks on 01-02.
    for day, minutes in [
        ("2026-12-28", 20),
        ("2026-12-29", 20),
        ("2026-12-30", 30),
        ("2026-12-31", 45),
        ("2027-01-02", 60),
    ]:
        resp = client.post(
            "/api/v1/study-logs",
            json={"study_date": day, "duration_minutes": minutes},
        )
        assert resp.status_code == 201, resp.text
    for title in ("t1", "t2"):
        resp = client.post(
            "/api/v1/tasks",
            json={"title": title, "task_date": "2027-01-02", "status": "done"},
        )
        assert resp.status_code == 201, resp.text

    params = {"days": 4, "end_date": "2027-01-02"}  # window 12-30..01-02
    # Explicit Python reference phase must not conflict with a
    # forced-acceptance environment running the whole suite.
    monkeypatch.delenv("WINTER_RUST_REQUIRE_BRIDGE", raising=False)
    monkeypatch.setenv("WINTER_RUST_LEARNING_BACKEND", "python")
    python_body = client.get("/api/v1/analytics/learning", params=params).json()

    monkeypatch.setenv("WINTER_RUST_REQUIRE_BRIDGE", "1")
    monkeypatch.delenv("WINTER_RUST_LEARNING_BACKEND", raising=False)
    calls = []
    original = winter_rust.aggregate_learning

    def spy(*args):
        calls.append(args)
        return original(*args)

    monkeypatch.setattr(winter_rust, "aggregate_learning", spy)
    rust_body = client.get("/api/v1/analytics/learning", params=params).json()
    assert calls, "business path did not call Rust"
    assert rust_body == python_body
    daily = {d["date"]: d for d in rust_body["daily_minutes"]}
    assert daily["2026-12-30"]["minutes"] == 30
    assert daily["2026-12-31"]["minutes"] == 45
    assert daily["2027-01-01"] == {
        "date": "2027-01-01",
        "minutes": 0,
        "tasks_completed": 0,
    }  # zero-filled
    assert daily["2027-01-02"]["minutes"] == 60
    assert daily["2027-01-02"]["tasks_completed"] == 2
    assert rust_body["total_minutes_in_range"] == 135
    assert rust_body["active_days_in_range"] == 3
    # 01-02 active, 01-01 gap -> streak 1 (window-crossing case
    # below uses a window ending 12-31).
    assert rust_body["current_streak_days"] == 1
    body = client.get(
        "/api/v1/analytics/learning",
        params={"days": 2, "end_date": "2026-12-31"},
    ).json()
    # Streak 12-28..12-31 = 4, crossing the 12-30 window start.
    assert body["current_streak_days"] == 4
