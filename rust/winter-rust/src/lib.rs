//! Winter OS Rust experiment extension.
//!
//! RUST-000: PyO3 bridge probe (`bridge_info`, checked `add`).
//! RUST-001: SHA-256 file hashing migrated from `backend/app/backup.py`
//! (`hashlib.file_digest(stream, "sha256")`), using the mature `sha2`
//! crate with streaming reads and GIL release for file hashing.

use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

use pyo3::exceptions::PyOverflowError;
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

#[pymodule]
fn winter_rust(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(bridge_info, m)?)?;
    m.add_function(wrap_pyfunction!(add, m)?)?;
    m.add_function(wrap_pyfunction!(sha256_file, m)?)?;
    m.add_class::<Sha256Hasher>()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{add_checked, sha256_path, sha256_reader};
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
}
