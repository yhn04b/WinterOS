"""Knowledge-tree graph algorithms: Rust by default, Python reference.

The only pure graph computation in the business path is cycle
detection over prerequisite edges (services/tree.validate). Python
keeps the original graphlib implementation as the differential-test
reference and explicit fallback; the experiment uses Rust by default
and forced-acceptance mode must not silently fall back.
"""

import os
from graphlib import CycleError, TopologicalSorter

from .rust_bridge import RustBridgeMissing, load_bridge


def _backend() -> str:
    forced = os.environ.get("WINTER_RUST_REQUIRE_BRIDGE") == "1"
    backend = os.environ.get("WINTER_RUST_GRAPH_BACKEND", "auto")
    if backend not in ("auto", "rust", "python"):
        raise ValueError(f"invalid WINTER_RUST_GRAPH_BACKEND: {backend!r}")
    if forced:
        if backend == "python":
            raise ValueError(
                "WINTER_RUST_REQUIRE_BRIDGE=1 conflicts with "
                "WINTER_RUST_GRAPH_BACKEND=python"
            )
        return "rust"
    return backend


def find_cycle_python(deps):
    """Original implementation: graphlib TopologicalSorter.

    deps: mapping node_id -> [prerequisite_ids]. Returns the cycle
    path [start, ..., start] or None.
    """
    try:
        TopologicalSorter(deps).prepare()
    except CycleError as exc:
        return list(exc.args[1])
    return None


def find_cycle(deps):
    """Return a cycle path [start, ..., start], or None if acyclic.

    deps: mapping node_id -> [prerequisite_ids] (ids must exist as
    keys; callers validate references first, as before).
    """
    backend = _backend()
    if backend == "python":
        return find_cycle_python(deps)
    if backend == "auto":
        try:
            bridge = load_bridge()
        except RustBridgeMissing:
            # Extension simply not installed (plain V1 environment):
            # use the reference implementation, as in RUST-001.
            # Load anomalies and runtime failures propagate.
            return find_cycle_python(deps)
    else:  # rust: fail loudly if the extension is missing
        bridge = load_bridge()
    # Runtime Rust failures propagate; never silently fall back.
    return bridge.find_cycle(list(deps.items()))
