"""RUST-003 reproducible learning-aggregation benchmark.

Usage: backend/.venv/bin/python docs/rust/bench_learning.py

Window sizes 14 (real default) / 90 (API max) / 1000 / 10000 /
100000 days, every other day active with 30 minutes. Calibers:
- python: reference implementation (dict output).
- rust_e2e: full business bridge aggregate_learning with Rust
  backend explicitly selected -- parameter preparation, PyO3
  extraction, Rust compute, return conversion AND Python dict
  construction, all inside timing.
- rust_prebuilt: direct winter_rust call, pre-built arguments
  (no parameter preparation, no dict construction).
- rust_core: independent Rust example (compute only).
Peak RSS measured in fresh subprocesses for python reference vs
full Rust bridge at 90 and 100000 days, same input/output shape;
the Rust subprocess includes extension loading fixed cost.
Rust core: cargo run --locked --release --example bench_learning.
SQL GROUP BY aggregation is unchanged and not part of this
pure-computation comparison.
"""

import json
import os
import statistics
import subprocess
import sys
import time
from datetime import date, timedelta

sys.path.insert(0, ".")
from backend.app.learning_aggregation import (  # noqa: E402
    aggregate_learning,
    aggregate_learning_python,
)

os.environ["WINTER_RUST_LEARNING_BACKEND"] = "rust"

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
                lambda: aggregate_learning(start, days, minutes, {}, active),
                rounds,
            ),
            "rust_prebuilt": time_calls(
                lambda: winter_rust.aggregate_learning(*args), rounds
            ),
        }
        print(json.dumps(entry))
    for days in (90, 100000):
        for backend in ("python", "rust_bridge"):
            code = (
                "import os,resource,sys; sys.path.insert(0,'.');"
                "from docs.rust.bench_learning import make;"
                f"start,minutes,active=make({days});"
                + (
                    "from backend.app.learning_aggregation import "
                    "aggregate_learning_python as f;"
                    if backend == "python"
                    else "os.environ['WINTER_RUST_LEARNING_BACKEND']='rust';"
                    "from backend.app.learning_aggregation import "
                    "aggregate_learning as f;"
                )
                + f"f(start,{days},minutes,{{}},active);"
                "print(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)"
            )
            out = subprocess.run(
                [sys.executable, "-c", code],
                capture_output=True,
                text=True,
                check=True,
            )
            print(
                json.dumps(
                    {
                        f"peak_rss_MiB_{backend}_{days}d": round(
                            float(out.stdout), 1
                        )
                    }
                )
            )


if __name__ == "__main__":
    main()
