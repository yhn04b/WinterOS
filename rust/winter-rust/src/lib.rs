//! Winter OS Rust experiment extension.
//!
//! RUST-000: PyO3 bridge probe (`bridge_info`, checked `add`).
//! RUST-001: SHA-256 file hashing migrated from `backend/app/backup.py`
//! (`hashlib.file_digest(stream, "sha256")`), using the mature `sha2`
//! crate with streaming reads and GIL release for file hashing.

use std::collections::HashMap;
use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

use pyo3::exceptions::{PyOverflowError, PyValueError};
use pyo3::prelude::*;
use pyo3::types::PyBytes;
use sha2::{Digest, Sha256};

/// Streaming buffer: bounded memory regardless of file size.
const BUFFER_SIZE: usize = 128 * 1024;

/// Pure Rust implementation, unit-tested without Python.
pub fn add_checked(a: i64, b: i64) -> Option<i64> {
    a.checked_add(b)
}

/// Stream-hash any reader; memory use is bounded by `BUFFER_SIZE`.
pub fn sha256_reader<R: Read>(reader: &mut R) -> io::Result<String> {
    let mut hasher = Sha256::new();
    let mut buffer = vec![0u8; BUFFER_SIZE];
    loop {
        let read = match reader.read(&mut buffer) {
            Ok(read) => read,
            // Interrupted reads (EINTR) are transient; retry like
            // Python's io stack does instead of failing the hash.
            Err(err) if err.kind() == io::ErrorKind::Interrupted => continue,
            Err(err) => return Err(err),
        };
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(hex_lower(&hasher.finalize()))
}

/// Stream-hash a file by path. I/O errors keep their `io::Error` kind
/// and errno so Python sees the same `OSError` subclasses as `open()`
/// (FileNotFoundError, IsADirectoryError, PermissionError, ...).
pub fn sha256_path(path: &Path) -> io::Result<String> {
    let mut file = File::open(path)?;
    // Match Python open("rb") on a directory: IsADirectoryError.
    // File::open succeeds on directories on Unix; reading then fails
    // with EISDIR, which also maps correctly, but check explicitly so
    // the error is raised before any hashing work.
    if file.metadata()?.is_dir() {
        return Err(is_directory_error());
    }
    sha256_reader(&mut file)
}

#[cfg(unix)]
fn is_directory_error() -> io::Error {
    io::Error::from_raw_os_error(libc::EISDIR)
}

#[cfg(not(unix))]
fn is_directory_error() -> io::Error {
    io::Error::from(io::ErrorKind::IsADirectory)
}

fn hex_lower(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        out.push(HEX[(byte >> 4) as usize] as char);
        out.push(HEX[(byte & 0x0f) as usize] as char);
    }
    out
}

/// Returns bridge metadata so Python can verify the extension is loaded.
#[pyfunction]
fn bridge_info() -> (String, String) {
    (
        "winter_rust".to_string(),
        env!("CARGO_PKG_VERSION").to_string(),
    )
}

/// Checked integer addition; raises OverflowError instead of wrapping.
#[pyfunction]
fn add(a: i64, b: i64) -> PyResult<i64> {
    add_checked(a, b).ok_or_else(|| PyOverflowError::new_err("integer overflow in winter_rust.add"))
}

/// SHA-256 hex digest of a file, streamed with the GIL released so
/// long reads/hashing do not block other Python threads.
#[pyfunction]
fn sha256_file(py: Python<'_>, path: std::path::PathBuf) -> PyResult<String> {
    let filename = path.to_string_lossy().into_owned();
    py.allow_threads(|| sha256_path(&path)).map_err(|err| {
        // Preserve errno and filename so Python raises the same
        // OSError subclass with the same attributes as open()
        // (FileNotFoundError, IsADirectoryError, PermissionError).
        match err.raw_os_error() {
            Some(errno) => pyo3::exceptions::PyOSError::new_err((errno, err.to_string(), filename)),
            None => PyErr::from(err),
        }
    })
}

/// Incremental SHA-256 hasher mirroring `hashlib.sha256()` usage:
/// `update(bytes)` any number of times, then `hexdigest()`.
#[pyclass]
struct Sha256Hasher {
    inner: Sha256,
}

#[pymethods]
impl Sha256Hasher {
    #[new]
    fn new() -> Self {
        Self {
            inner: Sha256::new(),
        }
    }

    fn update(&mut self, data: &Bound<'_, PyBytes>) {
        self.inner.update(data.as_bytes());
    }

    fn hexdigest(&self) -> String {
        hex_lower(&self.inner.clone().finalize())
    }
}

/// Iterative DFS cycle detection over prerequisite edges.
///
/// Input: (node_id, [prerequisite_ids]) pairs. Returns the cycle as
/// [start, ..., start] following "is prerequisite of" direction
/// (matching graphlib's CycleError path convention), or None.
/// Duplicate edges are harmless; unknown prerequisites and duplicate
/// node ids are errors. O(V + E), no recursion.
#[doc(hidden)]
pub fn find_cycle_core(deps: &[(String, Vec<String>)]) -> Result<Option<Vec<String>>, String> {
    let mut index: HashMap<&str, usize> = HashMap::with_capacity(deps.len());
    for (i, (id, _)) in deps.iter().enumerate() {
        if index.insert(id.as_str(), i).is_some() {
            return Err(format!("duplicate node id: {id}"));
        }
    }
    // Resolve prerequisite ids to indices once.
    let mut adjacency: Vec<Vec<usize>> = Vec::with_capacity(deps.len());
    for (_, prereqs) in deps {
        let mut row = Vec::with_capacity(prereqs.len());
        for prereq in prereqs {
            match index.get(prereq.as_str()) {
                Some(&j) => row.push(j),
                None => return Err(format!("unknown prerequisite node: {prereq}")),
            }
        }
        adjacency.push(row);
    }
    #[derive(Clone, Copy, PartialEq)]
    enum Color {
        White,
        Gray,
        Black,
    }
    let mut color = vec![Color::White; deps.len()];
    // Explicit stack of (node, next prerequisite position); `path`
    // mirrors the gray nodes in DFS order for cycle reconstruction.
    let mut path: Vec<usize> = Vec::new();
    let mut position: HashMap<usize, usize> = HashMap::new();
    for start in 0..deps.len() {
        if color[start] != Color::White {
            continue;
        }
        let mut stack: Vec<(usize, usize)> = vec![(start, 0)];
        color[start] = Color::Gray;
        position.insert(start, path.len());
        path.push(start);
        while let Some(&(node, next)) = stack.last() {
            if next < adjacency[node].len() {
                stack.last_mut().expect("stack non-empty").1 += 1;
                let prereq = adjacency[node][next];
                match color[prereq] {
                    Color::White => {
                        color[prereq] = Color::Gray;
                        position.insert(prereq, path.len());
                        path.push(prereq);
                        stack.push((prereq, 0));
                    }
                    Color::Gray => {
                        // Cycle in prerequisite direction is
                        // path[pos..] + [prereq]; reverse the segment
                        // to match graphlib's reported direction.
                        let pos = position[&prereq];
                        let mut cycle: Vec<String> = Vec::with_capacity(path.len() - pos + 1);
                        cycle.push(deps[prereq].0.clone());
                        for &n in path[pos + 1..].iter().rev() {
                            cycle.push(deps[n].0.clone());
                        }
                        cycle.push(deps[prereq].0.clone());
                        return Ok(Some(cycle));
                    }
                    Color::Black => {}
                }
            } else {
                color[node] = Color::Black;
                position.remove(&node);
                path.pop();
                stack.pop();
            }
        }
    }
    Ok(None)
}

#[pyfunction]
fn find_cycle(py: Python<'_>, deps: Vec<(String, Vec<String>)>) -> PyResult<Option<Vec<String>>> {
    // Conversion from Python objects is done; release the GIL for
    // the pure computation (only pays off on large graphs, harmless
    // on small ones).
    py.allow_threads(|| find_cycle_core(&deps))
        .map_err(PyValueError::new_err)
}

type LearningAggregate = (Vec<(String, i64, i64)>, i64, i64, i64);

/// Days-from-civil / civil-from-days (Howard Hinnant's algorithms),
/// mapping Python `date.toordinal()` (1 = 0001-01-01) to ISO dates
/// without a date crate. Ordinal 719163 = 1970-01-01.
fn ordinal_to_ymd(ordinal: i64) -> (i64, u32, u32) {
    // Shift to days since 1970-01-01, then civil-from-days.
    let z = ordinal - 719_163 + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64; // [0, 146096]
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

fn iso_date(ordinal: i64) -> String {
    let (y, m, d) = ordinal_to_ymd(ordinal);
    format!("{y:04}-{m:02}-{d:02}")
}

/// Pure learning-analytics aggregation (RUST-003): build the daily
/// series (zero-filled), totals, active days and current streak.
/// SQL aggregation stays in SQLite; this is only the Python-side
/// pure computation that followed it. Semantics mirror the
/// original Python exactly, including the streak rule (today not
/// yet active does not break the streak) and date.min boundary.
#[doc(hidden)]
pub fn aggregate_learning_core(
    start_ordinal: i64,
    days: i64,
    minutes_by_day: &[(String, i64)],
    done_by_day: &[(String, i64)],
    active_dates: &[String],
) -> Result<LearningAggregate, String> {
    // Python date range: date.min.toordinal()=1,
    // date.max.toordinal()=3652059. Validate before allocating.
    const MAX_ORDINAL: i64 = 3_652_059;
    if days < 1 {
        return Err("days must be >= 1".to_string());
    }
    if !(1..=MAX_ORDINAL).contains(&start_ordinal) {
        return Err("start_ordinal out of range".to_string());
    }
    let end_ordinal = start_ordinal
        .checked_add(days - 1)
        .filter(|end| *end <= MAX_ORDINAL)
        .ok_or("end date out of range")?;
    let minutes: HashMap<&str, i64> = minutes_by_day
        .iter()
        .map(|(k, v)| (k.as_str(), *v))
        .collect();
    let done: HashMap<&str, i64> = done_by_day.iter().map(|(k, v)| (k.as_str(), *v)).collect();
    let mut daily = Vec::with_capacity(days as usize);
    let mut total: i64 = 0;
    let mut active_days: i64 = 0;
    for offset in 0..days {
        let day = iso_date(start_ordinal + offset);
        let mins = minutes.get(day.as_str()).copied().unwrap_or(0);
        let tasks = done.get(day.as_str()).copied().unwrap_or(0);
        total = total.checked_add(mins).ok_or("total minutes overflow")?;
        if mins > 0 {
            active_days += 1;
        }
        daily.push((day, mins, tasks));
    }
    // Streak ending at end date (start + days - 1); if the end date
    // itself is not active, start counting from the day before.
    let active: std::collections::HashSet<&str> = active_dates.iter().map(|s| s.as_str()).collect();
    let mut cursor = end_ordinal;
    if !active.contains(iso_date(cursor).as_str()) && cursor > 1 {
        cursor -= 1;
    }
    let mut streak: i64 = 0;
    while active.contains(iso_date(cursor).as_str()) {
        streak += 1;
        if cursor == 1 {
            break;
        }
        cursor -= 1;
    }
    Ok((daily, total, active_days, streak))
}

#[pyfunction]
fn aggregate_learning(
    py: Python<'_>,
    start_ordinal: i64,
    days: i64,
    minutes_by_day: Vec<(String, i64)>,
    done_by_day: Vec<(String, i64)>,
    active_dates: Vec<String>,
) -> PyResult<LearningAggregate> {
    py.allow_threads(|| {
        aggregate_learning_core(
            start_ordinal,
            days,
            &minutes_by_day,
            &done_by_day,
            &active_dates,
        )
    })
    .map_err(|e| {
        if e.contains("overflow") {
            PyOverflowError::new_err(e)
        } else {
            PyValueError::new_err(e)
        }
    })
}

// ---- RUST-004: backup archive writing (ZIP stored, single pass) ----

fn validate_arcname(name: &str) -> Result<(), String> {
    if name.is_empty()
        || name.starts_with('/')
        || name.contains('\\')
        || name
            .split('/')
            .any(|part| part.is_empty() || part == "." || part == "..")
    {
        return Err(format!("invalid archive member name: {name}"));
    }
    Ok(())
}

/// Write `entries` (arcname, source path) as ZIP stored members,
/// streaming with a bounded buffer and computing SHA-256 in the
/// same pass. Returns (arcname, sha256 hex, size) per entry.
/// The output file must not exist; on any error the partial
/// output is removed so it cannot be mistaken for a backup.
#[doc(hidden)]
pub fn write_archive_core(
    output: &std::path::Path,
    entries: &[(String, std::path::PathBuf)],
) -> Result<Vec<(String, String, u64)>, std::io::Error> {
    use sha2::Digest;
    use std::io::{Read, Write};
    let mut seen = std::collections::HashSet::new();
    for (name, _) in entries {
        validate_arcname(name)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidInput, e))?;
        if !seen.insert(name.clone()) {
            return Err(std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                format!("duplicate archive member: {name}"),
            ));
        }
    }
    // create_new: never clobber an existing file, and only
    // remove the output on failure if we created it.
    let file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(output)?;
    let result = (|| {
        let mut writer = zip::ZipWriter::new(std::io::BufWriter::new(file));
        let options = zip::write::SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Stored)
            .large_file(true);
        let mut results = Vec::with_capacity(entries.len());
        let mut buffer = vec![0u8; 128 * 1024];
        for (name, source) in entries {
            let meta = std::fs::symlink_metadata(source)?;
            if meta.file_type().is_symlink() || !meta.is_file() {
                return Err(std::io::Error::new(
                    std::io::ErrorKind::InvalidInput,
                    format!("not a regular file: {}", source.display()),
                ));
            }
            let mut input = std::fs::File::open(source)?;
            writer
                .start_file(name.clone(), options)
                .map_err(std::io::Error::other)?;
            let mut hasher = sha2::Sha256::new();
            let mut size: u64 = 0;
            loop {
                let read = match input.read(&mut buffer) {
                    Ok(0) => break,
                    Ok(n) => n,
                    Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
                    Err(e) => return Err(e),
                };
                hasher.update(&buffer[..read]);
                writer.write_all(&buffer[..read])?;
                size += read as u64;
            }
            results.push((name.clone(), hex(&hasher.finalize()), size));
        }
        let mut inner = writer.finish().map_err(std::io::Error::other)?;
        inner.flush()?;
        Ok(results)
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(output);
    }
    result
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

#[pyfunction]
fn write_backup_archive(
    py: Python<'_>,
    output: std::path::PathBuf,
    entries: Vec<(String, std::path::PathBuf)>,
) -> PyResult<Vec<(String, String, u64)>> {
    py.allow_threads(|| write_archive_core(&output, &entries))
        .map_err(|e| match e.raw_os_error() {
            Some(errno) => pyo3::exceptions::PyOSError::new_err((errno, e.to_string())),
            None => pyo3::exceptions::PyOSError::new_err(e.to_string()),
        })
}

#[pymodule]
fn winter_rust(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(bridge_info, m)?)?;
    m.add_function(wrap_pyfunction!(add, m)?)?;
    m.add_function(wrap_pyfunction!(sha256_file, m)?)?;
    m.add_class::<Sha256Hasher>()?;
    m.add_function(wrap_pyfunction!(find_cycle, m)?)?;
    m.add_function(wrap_pyfunction!(aggregate_learning, m)?)?;
    m.add_function(wrap_pyfunction!(write_backup_archive, m)?)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{
        add_checked, aggregate_learning_core, find_cycle_core, iso_date, sha256_path, sha256_reader,
    };
    use std::io::Cursor;

    #[test]
    fn adds_positive_numbers() {
        assert_eq!(add_checked(2, 3), Some(5));
    }

    #[test]
    fn adds_negative_numbers() {
        assert_eq!(add_checked(-4, 1), Some(-3));
    }

    #[test]
    fn overflow_returns_none() {
        assert_eq!(add_checked(i64::MAX, 1), None);
        assert_eq!(add_checked(i64::MIN, -1), None);
    }

    #[test]
    fn sha256_empty() {
        let mut reader = Cursor::new(Vec::new());
        assert_eq!(
            sha256_reader(&mut reader).unwrap(),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
    }

    #[test]
    fn sha256_known_vectors() {
        let mut reader = Cursor::new(b"abc".to_vec());
        assert_eq!(
            sha256_reader(&mut reader).unwrap(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        // Larger than the streaming buffer, exercising chunked reads.
        let data = vec![0x5au8; 1024 * 1024 + 7];
        let mut reader = Cursor::new(data);
        assert_eq!(
            sha256_reader(&mut reader).unwrap(),
            "5add959c11c85f8873ee0e5f04eec5c99b1d60d78ac26bbee99fc66edc5bc7ea"
        );
    }

    #[test]
    fn sha256_missing_file_error_kind() {
        let err = sha256_path(std::path::Path::new("/nonexistent/winter-os/nope.bin")).unwrap_err();
        assert_eq!(err.kind(), std::io::ErrorKind::NotFound);
    }

    #[test]
    fn sha256_reader_retries_interrupted() {
        struct FlakyReader {
            data: std::io::Cursor<Vec<u8>>,
            interrupts_left: usize,
        }
        impl std::io::Read for FlakyReader {
            fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
                if self.interrupts_left > 0 {
                    self.interrupts_left -= 1;
                    return Err(std::io::Error::from(std::io::ErrorKind::Interrupted));
                }
                self.data.read(buf)
            }
        }
        let mut reader = FlakyReader {
            data: std::io::Cursor::new(b"abc".to_vec()),
            interrupts_left: 3,
        };
        assert_eq!(
            sha256_reader(&mut reader).unwrap(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn sha256_directory_rejected() {
        let err = sha256_path(&std::env::temp_dir()).unwrap_err();
        assert_eq!(err.kind(), std::io::ErrorKind::IsADirectory);
    }
    fn deps(pairs: &[(&str, &[&str])]) -> Vec<(String, Vec<String>)> {
        pairs
            .iter()
            .map(|(id, ps)| (id.to_string(), ps.iter().map(|p| p.to_string()).collect()))
            .collect()
    }

    #[test]
    fn cycle_empty_and_dag() {
        assert_eq!(find_cycle_core(&[]).unwrap(), None);
        assert_eq!(find_cycle_core(&deps(&[("a", &[])])).unwrap(), None);
        // Diamond + isolated + disconnected component.
        let g = deps(&[
            ("a", &["b", "c"]),
            ("b", &["d"]),
            ("c", &["d"]),
            ("d", &[]),
            ("x", &[]),
            ("y", &["x"]),
        ]);
        assert_eq!(find_cycle_core(&g).unwrap(), None);
    }

    #[test]
    fn cycle_self_two_and_multi() {
        assert_eq!(
            find_cycle_core(&deps(&[("a", &["a"])])).unwrap(),
            Some(vec!["a".into(), "a".into()])
        );
        assert_eq!(
            find_cycle_core(&deps(&[("a", &["b"]), ("b", &["a"])])).unwrap(),
            Some(vec!["a".into(), "b".into(), "a".into()])
        );
        // graphlib reports a -> c -> b -> a for this graph.
        let g = deps(&[("a", &["b"]), ("b", &["c"]), ("c", &["a"]), ("d", &[])]);
        assert_eq!(
            find_cycle_core(&g).unwrap(),
            Some(vec!["a".into(), "c".into(), "b".into(), "a".into()])
        );
    }

    #[test]
    fn cycle_duplicate_edges_and_unknown() {
        let g = deps(&[("a", &["b", "b"]), ("b", &[])]);
        assert_eq!(find_cycle_core(&g).unwrap(), None);
        assert!(find_cycle_core(&deps(&[("a", &["missing"])])).is_err());
        assert!(find_cycle_core(&deps(&[("a", &[]), ("a", &[])])).is_err());
    }

    #[test]
    fn cycle_deep_chain_no_recursion() {
        let n = 100_000usize;
        let mut g: Vec<(String, Vec<String>)> = (0..n)
            .map(|i| {
                (
                    format!("n{i}"),
                    if i == 0 {
                        vec![]
                    } else {
                        vec![format!("n{}", i - 1)]
                    },
                )
            })
            .collect();
        assert_eq!(find_cycle_core(&g).unwrap(), None);
        g[0].1.push(format!("n{}", n - 1));
        let cycle = find_cycle_core(&g).unwrap().expect("cycle");
        assert_eq!(cycle.len(), n + 1);
        assert_eq!(cycle.first(), cycle.last());
    }
    #[test]
    fn iso_date_known_values() {
        assert_eq!(iso_date(1), "0001-01-01");
        assert_eq!(iso_date(719_163), "1970-01-01");
        assert_eq!(iso_date(738_945), "2024-02-29"); // leap day
        assert_eq!(iso_date(738_946), "2024-03-01");
        assert_eq!(iso_date(730_120), "2000-01-01");
        assert_eq!(iso_date(739_311), "2025-03-01"); // 2025 not leap
    }

    #[test]
    fn aggregate_empty_and_streak_rules() {
        // 2027-01-02 ordinal = 739983; 14-day window, no data.
        let (daily, total, active, streak) =
            aggregate_learning_core(739_970, 14, &[], &[], &[]).unwrap();
        assert_eq!(daily.len(), 14);
        assert_eq!(daily[13].0, "2027-01-02");
        assert_eq!((total, active, streak), (0, 0, 0));
        // Active yesterday and day before, not today: streak = 2.
        let active_dates = vec!["2027-01-01".to_string(), "2026-12-31".to_string()];
        let (_, _, _, streak) =
            aggregate_learning_core(739_970, 14, &[], &[], &active_dates).unwrap();
        assert_eq!(streak, 2);
        // Gap breaks the streak.
        let active_dates = vec!["2027-01-02".to_string(), "2026-12-31".to_string()];
        let (_, _, _, streak) =
            aggregate_learning_core(739_970, 14, &[], &[], &active_dates).unwrap();
        assert_eq!(streak, 1);
    }

    #[test]
    fn aggregate_totals_zero_and_overflow() {
        let minutes = vec![
            ("2027-01-01".to_string(), 30),
            ("2027-01-02".to_string(), 0),
        ];
        let done = vec![("2027-01-01".to_string(), 2)];
        let (daily, total, active, _) =
            aggregate_learning_core(739_982, 2, &minutes, &done, &[]).unwrap();
        assert_eq!(daily[0], ("2027-01-01".into(), 30, 2));
        assert_eq!((total, active), (30, 1));
        let big = vec![
            ("2027-01-01".to_string(), i64::MAX),
            ("2027-01-02".to_string(), 1),
        ];
        assert!(aggregate_learning_core(739_982, 2, &big, &[], &[]).is_err());
        assert!(aggregate_learning_core(739_982, 0, &[], &[], &[]).is_err());
    }
    #[test]
    fn aggregate_date_bounds() {
        // date.max window of 1 day is valid.
        let (daily, _, _, _) = aggregate_learning_core(3_652_059, 1, &[], &[], &[]).unwrap();
        assert_eq!(daily[0].0, "9999-12-31");
        // End beyond date.max rejected before allocation.
        assert!(aggregate_learning_core(3_652_059, 2, &[], &[], &[]).is_err());
        assert!(aggregate_learning_core(3_652_058, i64::MAX, &[], &[], &[]).is_err());
        // Illegal ordinals / days.
        assert!(aggregate_learning_core(0, 1, &[], &[], &[]).is_err());
        assert!(aggregate_learning_core(-5, 1, &[], &[], &[]).is_err());
        assert!(aggregate_learning_core(3_652_060, 1, &[], &[], &[]).is_err());
        assert!(aggregate_learning_core(739_983, -1, &[], &[], &[]).is_err());
        // Large synthetic window within date range still allowed.
        assert!(aggregate_learning_core(730_120, 100_000, &[], &[], &[]).is_ok());
    }
    #[test]
    fn archive_write_and_guards() {
        let dir = std::env::temp_dir().join(format!("winter-rust-arc-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("sub")).unwrap();
        std::fs::write(dir.join("a.txt"), b"hello").unwrap();
        std::fs::write(dir.join("sub/empty"), b"").unwrap();
        let out = dir.join("out.zip");
        let entries = vec![
            ("winter_os.db".to_string(), dir.join("a.txt")),
            ("pdf/empty.pdf".to_string(), dir.join("sub/empty")),
        ];
        let results = super::write_archive_core(&out, &entries).unwrap();
        assert_eq!(results[0].2, 5);
        assert_eq!(
            results[0].1,
            "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
        );
        assert_eq!(results[1].2, 0);
        // Existing output refused, not clobbered.
        assert!(super::write_archive_core(&out, &entries).is_err());
        // Path traversal / duplicates rejected, no output left.
        for bad in ["../evil", "/abs", "a//b", "a/./b", ""] {
            let target = dir.join("bad.zip");
            assert!(
                super::write_archive_core(&target, &[(bad.to_string(), dir.join("a.txt"))])
                    .is_err()
            );
            assert!(!target.exists());
        }
        let dup = vec![
            ("x".to_string(), dir.join("a.txt")),
            ("x".to_string(), dir.join("a.txt")),
        ];
        assert!(super::write_archive_core(&dir.join("dup.zip"), &dup).is_err());
        assert!(!dir.join("dup.zip").exists());
        // Missing source: error and partial output removed.
        let missing = vec![("x".to_string(), dir.join("nope"))];
        assert!(super::write_archive_core(&dir.join("m.zip"), &missing).is_err());
        assert!(!dir.join("m.zip").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
