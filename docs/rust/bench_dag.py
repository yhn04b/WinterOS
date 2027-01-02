"""RUST-002 reproducible DAG cycle-detection benchmark.

Usage (from repo root, extension built release):
    backend/.venv/bin/python docs/rust/bench_dag.py

Synthetic graphs with fixed seeds at 100/1000/10000/100000 nodes:
chain, sparse random DAG (~2 edges/node), branching DAG
(~5 edges/node), cyclic graph (chain closed into one big cycle),
and insert-edge check (sparse DAG + one proposed back edge --
distinct from cyclic: the cycle is created by the inserted edge
in an otherwise sparse DAG). Three Rust calibers, each measured
directly (never by adding medians):
- rust_e2e: Python argument preparation (list(deps.items())),
  PyO3 extraction, Rust compute, return conversion.
- rust_prebuilt: call with pre-built arguments (extraction +
  compute + return only).
- rust_core: independent Rust example benchmark
  (rust/winter-rust/examples/bench_dag.rs), same-shaped graphs.
Also reports Python (graphlib) and peak RSS in fresh subprocesses
for the largest size. Rust release build; same inputs both sides
for the Python-side calibers.
"""

import json
import random
import statistics
import subprocess
import sys
import time

sys.path.insert(0, ".")
from backend.app.graph_algorithms import find_cycle_python  # noqa: E402

import winter_rust  # noqa: E402


def make_graph(kind, n, seed=20270102):
    rng = random.Random(seed + n)
    deps = {f"n{i}": [] for i in range(n)}
    if kind in ("chain", "cyclic"):
        for i in range(1, n):
            deps[f"n{i}"] = [f"n{i-1}"]
        if kind == "cyclic" and n:
            deps["n0"] = [f"n{n-1}"]  # one big cycle through all nodes
    elif kind in ("sparse", "branching", "insert"):
        degree = 2 if kind in ("sparse", "insert") else 5
        for i in range(1, n):
            deps[f"n{i}"] = [
                f"n{rng.randrange(i)}" for _ in range(min(degree, i))
            ]
        if kind == "insert" and n:
            deps["n0"] = [f"n{n-1}"]  # proposed edge creating the cycle
    return deps


def time_calls(fn, rounds):
    times = []
    for _ in range(rounds):
        start = time.perf_counter()
        fn()
        times.append(time.perf_counter() - start)
    return times


def summarize(times):
    return {
        "median_ms": round(statistics.median(times) * 1e3, 3),
        "range_ms": [round(min(times) * 1e3, 3), round(max(times) * 1e3, 3)],
        "rounds": len(times),
    }


def peak_rss_mib(backend, n):
    code = (
        "import resource,sys; sys.path.insert(0,'.');"
        "from docs.rust.bench_dag import make_graph;"
        f"deps=make_graph('sparse',{n});"
        + (
            "from backend.app.graph_algorithms import find_cycle_python as f;"
            "f(deps);"
            if backend == "python"
            else "import winter_rust; winter_rust.find_cycle(list(deps.items()));"
        )
        + "print(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)"
    )
    out = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, check=True
    )
    return round(float(out.stdout.strip()), 1)


def main():
    report = {}
    for n in (100, 1000, 10000, 100000):
        rounds = 15 if n <= 1000 else (7 if n == 10000 else 5)
        report[str(n)] = {}
        for kind in ("chain", "sparse", "branching", "cyclic", "insert"):
            deps = make_graph(kind, n)
            args = list(deps.items())
            entry = {
                "edges": sum(len(v) for v in deps.values()),
                "python": summarize(time_calls(lambda: find_cycle_python(deps), rounds)),
                # True end-to-end: argument preparation inside timing.
                "rust_e2e": summarize(
                    time_calls(
                        lambda: winter_rust.find_cycle(list(deps.items())), rounds
                    )
                ),
                "rust_prebuilt": summarize(
                    time_calls(lambda: winter_rust.find_cycle(args), rounds)
                ),
                "conversion_args_ms": summarize(
                    time_calls(lambda: list(deps.items()), rounds)
                )["median_ms"],
            }
            report[str(n)][kind] = entry
            print(n, kind, json.dumps(entry))
    report["peak_rss_MiB_100k_sparse"] = {
        "python": peak_rss_mib("python", 100000),
        "rust": peak_rss_mib("rust", 100000),
    }
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
