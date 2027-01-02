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

#[pymodule]
fn winter_rust(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(bridge_info, m)?)?;
    m.add_function(wrap_pyfunction!(add, m)?)?;
    m.add_function(wrap_pyfunction!(sha256_file, m)?)?;
    m.add_class::<Sha256Hasher>()?;
    m.add_function(wrap_pyfunction!(find_cycle, m)?)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{add_checked, find_cycle_core, sha256_path, sha256_reader};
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
}
