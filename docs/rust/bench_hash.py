#!/usr/bin/env python3
"""RUST-001 reproducible SHA-256 benchmark: Python hashlib vs Rust.

Usage (from repo root, Rust release build required):
    VIRTUAL_ENV=$PWD/backend/.venv backend/.venv/bin/maturin develop \
        --locked --release --manifest-path rust/winter-rust/Cargo.toml
    backend/.venv/bin/python docs/rust/bench_hash.py [--sizes 1MiB,100MiB,1GiB]

Records per size/backend: median, min-max range, throughput, peak RSS
(measured in a fresh subprocess per backend), plus pure FFI overhead
(empty-file call) vs end-to-end time, and the incremental upload-stream
path comparison. Files are warmed once before timing, so 1 MiB/100 MiB
reflect page-cache conditions; 1 GiB may be disk-bound depending on
machine memory. Rust is not required to be faster than Python.
"""

import argparse
import hashlib
import io
import json
import os
import statistics
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))


def parse_size(text):
    units = {"KiB": 1024, "MiB": 1024**2, "GiB": 1024**3}
    for suffix, factor in units.items():
        if text.endswith(suffix):
            return int(text[: -len(suffix)]) * factor
    return int(text)


def make_file(path, size):
    chunk = os.urandom(1024**2)
    with open(path, "wb") as handle:
        remaining = size
        while remaining > 0:
            piece = chunk[: min(remaining, len(chunk))]
            handle.write(piece)
            remaining -= len(piece)


def time_calls(fn, rounds):
    times = []
    for _ in range(rounds):
        start = time.perf_counter()
        fn()
        times.append(time.perf_counter() - start)
    return times


def peak_rss_mib(backend, path):
    code = (
        "import resource,sys; sys.path.insert(0, %r);"
        "from backend.app.file_integrity import sha256_file_python;"
        "import winter_rust;"
        "fn = sha256_file_python if %r == 'python' else winter_rust.sha256_file;"
        "fn(%r);"
        "print(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024)"
    ) % (str(ROOT), backend, path)
    out = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, check=True
    )
    return round(float(out.stdout.strip()), 1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sizes", default="1MiB,100MiB,1GiB")
    args = parser.parse_args()
    import winter_rust

    from backend.app.file_integrity import sha256_file_python, sha256_stream

    report = {"cache": "warmed once before timing", "sizes": {}}
    with tempfile.TemporaryDirectory() as folder:
        for label in args.sizes.split(","):
            size = parse_size(label)
            path = os.path.join(folder, f"bench-{label}.bin")
            make_file(path, size)
            rounds = 15 if size <= 1024**2 else 7 if size <= 100 * 1024**2 else 5
            sha256_file_python(path)
            winter_rust.sha256_file(path)
            assert sha256_file_python(path) == winter_rust.sha256_file(path)
            entry = {}
            for backend, fn in (
                ("python", lambda: sha256_file_python(path)),
                ("rust", lambda: winter_rust.sha256_file(path)),
            ):
                times = time_calls(fn, rounds)
                median = statistics.median(times)
                entry[backend] = {
                    "median_s": round(median, 4),
                    "range_s": [round(min(times), 4), round(max(times), 4)],
                    "throughput_MiBps": round(size / 1048576 / median),
                    "peak_rss_MiB": peak_rss_mib(backend, path),
                    "rounds": rounds,
                }
            # Incremental upload-stream path on the same bytes (<=100 MiB
            # loaded once; larger sizes reuse the file via stream reads).
            if size <= 100 * 1024**2:
                data = Path(path).read_bytes()
                for backend, env in (("python", "python"), ("rust", "rust")):
                    os.environ["WINTER_RUST_HASH_BACKEND"] = env
                    times = time_calls(
                        lambda: sha256_stream(io.BytesIO(data)), rounds
                    )
                    entry[f"stream_{backend}"] = {
                        "median_s": round(statistics.median(times), 4),
                        "range_s": [round(min(times), 4), round(max(times), 4)],
                    }
                del os.environ["WINTER_RUST_HASH_BACKEND"]
                assert hashlib.sha256(data).hexdigest() == sha256_stream(
                    io.BytesIO(data)
                )
            report["sizes"][label] = entry
            print(label, json.dumps(entry))
        empty = os.path.join(folder, "empty.bin")
        Path(empty).touch()
        # Empty-file call = end-to-end (open/stat/read/hash/close),
        # NOT pure FFI overhead; keep the two concepts separate.
        for backend, fn in (
            ("python", lambda: sha256_file_python(empty)),
            ("rust", lambda: winter_rust.sha256_file(empty)),
        ):
            times = time_calls(fn, 200)
            report[f"empty_file_call_{backend}_median_us"] = round(
                statistics.median(times) * 1e6, 1
            )
        # Pure FFI overhead approximation: trivial Rust call, no I/O.
        times = time_calls(lambda: winter_rust.add(2, 3), 2000)
        report["pure_ffi_add_median_us"] = round(
            statistics.median(times) * 1e6, 2
        )
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
