//! Independent Rust-core benchmark for find_cycle_core (RUST-002).
//! Not a business API. Run:
//!   cargo run --locked --release --example bench_dag \
//!     --manifest-path rust/winter-rust/Cargo.toml
//! Graphs mirror docs/rust/bench_dag.py shapes (chain / sparse /
//! branching / cyclic / insert) with a simple LCG instead of
//! Python's RNG, so inputs are same-shaped, not byte-identical.

use std::time::Instant;
use winter_rust::find_cycle_core;

fn graph(kind: &str, n: usize) -> Vec<(String, Vec<String>)> {
    let mut state = 0x2027_0102u64 ^ (n as u64);
    let mut rand = move |bound: usize| {
        state = state
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        ((state >> 33) as usize) % bound
    };
    let mut deps: Vec<(String, Vec<String>)> =
        (0..n).map(|i| (format!("n{i}"), Vec::new())).collect();
    match kind {
        "chain" | "cyclic" => {
            for (i, node) in deps.iter_mut().enumerate().skip(1) {
                node.1.push(format!("n{}", i - 1));
            }
            if kind == "cyclic" && n > 0 {
                deps[0].1.push(format!("n{}", n - 1));
            }
        }
        _ => {
            let degree = if kind == "branching" { 5 } else { 2 };
            for (i, node) in deps.iter_mut().enumerate().skip(1) {
                for _ in 0..degree.min(i) {
                    node.1.push(format!("n{}", rand(i)));
                }
            }
            if kind == "insert" && n > 0 {
                deps[0].1.push(format!("n{}", n - 1));
            }
        }
    }
    deps
}

fn main() {
    for n in [100usize, 1000, 10000, 100000] {
        let rounds = if n <= 1000 {
            15
        } else if n == 10000 {
            7
        } else {
            5
        };
        for kind in ["chain", "sparse", "branching", "cyclic", "insert"] {
            let deps = graph(kind, n);
            let mut times: Vec<f64> = (0..rounds)
                .map(|_| {
                    let start = Instant::now();
                    let _ = find_cycle_core(&deps).expect("valid graph");
                    start.elapsed().as_secs_f64() * 1e3
                })
                .collect();
            times.sort_by(|a, b| a.partial_cmp(b).unwrap());
            println!(
                "{{\"nodes\":{n},\"kind\":\"{kind}\",\"rust_core_median_ms\":{:.3},\"range_ms\":[{:.3},{:.3}],\"rounds\":{rounds}}}",
                times[rounds / 2],
                times[0],
                times[rounds - 1]
            );
        }
    }
}
