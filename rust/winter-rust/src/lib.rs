//! Winter OS Rust experiment extension (RUST-000).
//!
//! Minimal PyO3 bridge used to verify that Python can call Rust code.
//! Business logic migration starts in later tasks (RUST-001+); this crate
//! intentionally exposes only a health/info probe and a checked add.

use pyo3::exceptions::PyOverflowError;
use pyo3::prelude::*;

/// Pure Rust implementation, unit-tested without Python.
pub fn add_checked(a: i64, b: i64) -> Option<i64> {
    a.checked_add(b)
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

#[pymodule]
fn winter_rust(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(bridge_info, m)?)?;
    m.add_function(wrap_pyfunction!(add, m)?)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::add_checked;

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
}
