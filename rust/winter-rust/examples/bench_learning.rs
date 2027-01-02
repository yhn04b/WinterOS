//! Independent Rust-core benchmark for aggregate_learning_core
//! (RUST-003). Not a business API. Same-shaped synthetic inputs as
//! docs/rust/bench_learning.py (every other day active, 30 min).

use std::time::Instant;
use winter_rust::aggregate_learning_core;

fn main() {
    for days in [100i64, 1000, 10000, 100000] {
        let rounds = if days <= 1000 {
            15
        } else if days == 10000 {
            7
        } else {
            5
        };
        let start = 730_120i64; // 2000-01-01
                                // Build ISO strings via the core itself on an empty window
                                // is overkill; approximate dates as ordinal labels is wrong,
                                // so generate with a tiny civil conversion copy.
        let iso = |ordinal: i64| {
            let z = ordinal - 719_163 + 719_468;
            let era = z / 146_097;
            let doe = (z - era * 146_097) as u64;
            let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
            let y = yoe as i64 + era * 400;
            let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
            let mp = (5 * doy + 2) / 153;
            let d = doy - (153 * mp + 2) / 5 + 1;
            let m = if mp < 10 { mp + 3 } else { mp - 9 };
            format!("{:04}-{:02}-{:02}", if m <= 2 { y + 1 } else { y }, m, d)
        };
        let minutes: Vec<(String, i64)> =
            (0..days).step_by(2).map(|i| (iso(start + i), 30)).collect();
        let active: Vec<String> = minutes.iter().map(|(d, _)| d.clone()).collect();
        let mut times: Vec<f64> = (0..rounds)
            .map(|_| {
                let t = Instant::now();
                let _ =
                    aggregate_learning_core(start, days, &minutes, &[], &active).expect("valid");
                t.elapsed().as_secs_f64() * 1e3
            })
            .collect();
        times.sort_by(|a, b| a.partial_cmp(b).unwrap());
        println!(
            "{{\"days\":{days},\"rust_core_median_ms\":{:.3},\"range_ms\":[{:.3},{:.3}],\"rounds\":{rounds}}}",
            times[rounds / 2],
            times[0],
            times[rounds - 1]
        );
    }
}
