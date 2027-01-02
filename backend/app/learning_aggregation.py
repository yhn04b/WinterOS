"""Learning-analytics pure aggregation: Rust by default, Python reference.

SQLite keeps doing the GROUP BY aggregation (minutes/tasks per day,
domain totals, paper counts). The only Python-side pure computation
after those queries is building the zero-filled daily series, its
totals/active-day count, and the current streak -- that part is
migrated to Rust (RUST-003). The original Python logic is retained
verbatim as the differential reference and explicit fallback.
"""

import os
from datetime import date as calendar_date, timedelta

from .rust_bridge import RustBridgeMissing, load_bridge


def _backend() -> str:
    forced = os.environ.get("WINTER_RUST_REQUIRE_BRIDGE") == "1"
    backend = os.environ.get("WINTER_RUST_LEARNING_BACKEND", "auto")
    if backend not in ("auto", "rust", "python"):
        raise ValueError(f"invalid WINTER_RUST_LEARNING_BACKEND: {backend!r}")
    if forced:
        if backend == "python":
            raise ValueError(
                "WINTER_RUST_REQUIRE_BRIDGE=1 conflicts with "
                "WINTER_RUST_LEARNING_BACKEND=python"
            )
        return "rust"
    return backend


def aggregate_learning_python(start_dt, days, minutes_by_day, done_by_day, active_dates):
    """Original implementation, unchanged semantics.

    Returns (daily_minutes, total_minutes, active_days, streak) where
    daily_minutes is a list of {date, minutes, tasks_completed}.
    """
    daily_minutes = []
    for offset in range(days):
        day_str = (start_dt + timedelta(days=offset)).isoformat()
        daily_minutes.append(
            {
                "date": day_str,
                "minutes": int(minutes_by_day.get(day_str, 0)),
                "tasks_completed": int(done_by_day.get(day_str, 0)),
            }
        )
    total = sum(d["minutes"] for d in daily_minutes)
    active_days = sum(1 for d in daily_minutes if d["minutes"] > 0)
    end_dt = start_dt + timedelta(days=days - 1)
    cursor = end_dt
    if end_dt.isoformat() not in active_dates and cursor > calendar_date.min:
        cursor -= timedelta(days=1)
    streak = 0
    while cursor.isoformat() in active_dates:
        streak += 1
        if cursor == calendar_date.min:
            break
        cursor -= timedelta(days=1)
    return daily_minutes, total, active_days, streak


def aggregate_learning(start_dt, days, minutes_by_day, done_by_day, active_dates):
    backend = _backend()
    if backend == "python":
        return aggregate_learning_python(
            start_dt, days, minutes_by_day, done_by_day, active_dates
        )
    if backend == "auto":
        try:
            bridge = load_bridge()
        except RustBridgeMissing:
            return aggregate_learning_python(
                start_dt, days, minutes_by_day, done_by_day, active_dates
            )
    else:
        bridge = load_bridge()
    # Runtime Rust failures propagate; never silently fall back.
    daily, total, active_days, streak = bridge.aggregate_learning(
        start_dt.toordinal(),
        days,
        [(k, int(v)) for k, v in minutes_by_day.items()],
        [(k, int(v)) for k, v in done_by_day.items()],
        list(active_dates),
    )
    return (
        [
            {"date": d, "minutes": m, "tasks_completed": t}
            for d, m, t in daily
        ],
        total,
        active_days,
        streak,
    )
