"""RUST-004 archive benchmark: Python reference vs Rust bridge.

Format is ZIP stored (no compression), so compressible vs random
data should not matter; both are measured at 100 MiB to prove it.
Python reference = zipfile write + digest re-read (original
two-pass). Rust = single-pass copy+CRC+SHA-256 via the business
bridge. Release build; page-cache warm after first round.
Run: backend/.venv/bin/python docs/rust/bench_archive.py
"""

import json
import os
import resource
import statistics
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, ".")
os.environ["WINTER_RUST_ARCHIVE_BACKEND"] = "rust"
from backend.app.backup_archive import write_archive, write_archive_python  # noqa: E402

MIB = 1024**2


def make_file(path, size, compressible):
    chunk = b"\x00" * MIB if compressible else os.urandom(MIB)
    with open(path, "wb") as f:
        remaining = size
        while remaining > 0:
            f.write(chunk[: min(MIB, remaining)])
            remaining -= MIB


def time_calls(fn, rounds):
    times, cpus = [], []
    for _ in range(rounds):
        start, cpu = time.perf_counter(), time.process_time()
        fn()
        times.append(time.perf_counter() - start)
        cpus.append(time.process_time() - cpu)
    return {
        "median_s": round(statistics.median(times), 4),
        "range_s": [round(min(times), 4), round(max(times), 4)],
        "cpu_median_s": round(statistics.median(cpus), 4),
        "rounds": rounds,
    }


def bench(label, entries, total_bytes, rounds, folder):
    results = {}
    for name, fn in (("python", write_archive_python), ("rust_bridge", write_archive)):
        counter = [0]

        def run(fn=fn, name=name):
            counter[0] += 1
            out = folder / f"{name}-{counter[0]}.zip"
            fn(out, entries)
            results[name + "_size"] = out.stat().st_size
            out.unlink()

        results[name] = time_calls(run, rounds)
        results[name]["MiB_per_s"] = round(
            total_bytes / MIB / results[name]["median_s"], 1
        )
    print(json.dumps({"case": label, "input_MiB": total_bytes // MIB, **results}))


def main():
    with tempfile.TemporaryDirectory(dir=os.environ.get("WINTER_BENCH_TMP")) as tmp:
        folder = Path(tmp)
        for size, rounds in ((MIB, 15), (100 * MIB, 7), (1024 * MIB, 3)):
            source = folder / "big.bin"
            make_file(source, size, compressible=False)
            bench(f"single-{size // MIB}MiB-random", [("winter_os.db", source)], size, rounds, folder)
            source.unlink()
        source = folder / "zeros.bin"
        make_file(source, 100 * MIB, compressible=True)
        bench("single-100MiB-zeros", [("winter_os.db", source)], 100 * MIB, 7, folder)
        source.unlink()
        entries = []
        for i in range(1000):
            small = folder / f"s{i}.bin"
            make_file(small, 10 * 1024, compressible=False)
            entries.append((f"pdf/{i}.pdf", small))
        bench("1000x10KiB", entries, 1000 * 10 * 1024, 7, folder)
    for backend in ("python", "rust_bridge"):
        code = (
            "import os,resource,sys,tempfile; sys.path.insert(0,'.');"
            "from pathlib import Path;"
            "from docs.rust.bench_archive import make_file;"
            + (
                "from backend.app.backup_archive import write_archive_python as f;"
                if backend == "python"
                else "from backend.app.backup_archive import write_archive as f;"
            )
            + "d=Path(tempfile.mkdtemp(dir=os.environ.get('WINTER_BENCH_TMP')));"
            "src=d/'big.bin'; make_file(src,100*1024**2,False);"
            "f(d/'out.zip',[('winter_os.db',src)]);"
            "print(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024)"
        )
        out = subprocess.run(
            [sys.executable, "-c", code], capture_output=True, text=True, check=True
        )
        print(json.dumps({f"peak_rss_MiB_{backend}_100MiB": round(float(out.stdout), 1)}))


if __name__ == "__main__":
    main()
