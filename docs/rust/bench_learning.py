"""RUST-003 reproducible learning-aggregation benchmark.

Usage: backend/.venv/bin/python docs/rust/bench_learning.py

Window sizes 14 (real default) / 90 (API max) / 1000 / 10000 /
100000 days, every other day active with 30 minutes. Calibers:
python reference, rust_e2e (argument preparation inside timing),
rust_prebuilt, plus peak RSS subprocess at the largest size.
Rust core: cargo run --locked --release --example bench_learning.
SQL GROUP BY aggregation is unchanged and not part of this
pure-computation comparison.
"""

import json
import statistics
import subprocess
import sys
import time
from datetime import date, timedelta

sys.path.insert(0, ".")
from backend.app.learning_aggregation import aggregate_learning_python  # noqa: E402

import winter_rust  # noqa: E402


def make(days):
    start = date(2000, 1, 1)
    minutes = {
        (start + timedelta(days=i)).isoformat(): 30 for i in range(0, days, 2)
    }
    return start, minutes, set(minutes)


def time_calls(fn, rounds):
    times = []
    for _ in range(rounds):
        t = time.perf_counter()
        fn()
        times.append(time.perf_counter() - t)
    return {
        "median_ms": round(statistics.median(times) * 1e3, 3),
        "range_ms": [round(min(times) * 1e3, 3), round(max(times) * 1e3, 3)],
        "rounds": rounds,
    }


def main():
    for days in (14, 90, 100, 1000, 10000, 100000):
        rounds = 50 if days <= 90 else (15 if days <= 1000 else (7 if days == 10000 else 5))
        start, minutes, active = make(days)
        args = (
            start.toordinal(),
            days,
            list(minutes.items()),
            [],
            list(active),
        )
        entry = {
            "days": days,
            "python": time_calls(
                lambda: aggregate_learning_python(start, days, minutes, {}, active),
                rounds,
            ),
            "rust_e2e": time_calls(
                lambda: winter_rust.aggregate_learning(
                    start.toordinal(),
                    days,
                    [(k, int(v)) for k, v in minutes.items()],
                    [],
                    list(active),
                ),
                rounds,
            ),
            "rust_prebuilt": time_calls(
                lambda: winter_rust.aggregate_learning(*args), rounds
            ),
        }
        print(json.dumps(entry))
    code = (
        "import resource,sys; sys.path.insert(0,'.');"
        "from docs.rust.bench_learning import make;"
        "start,minutes,active=make(100000);"
        "import winter_rust;"
        "winter_rust.aggregate_learning(start.toordinal(),100000,"
        "list(minutes.items()),[],list(active));"
        "print(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)"
    )
    out = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, check=True
    )
    print(json.dumps({"peak_rss_MiB_rust_100k": round(float(out.stdout), 1)}))


if __name__ == "__main__":
    main()
