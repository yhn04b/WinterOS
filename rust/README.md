# Winter OS Rust 实验工程

Python + Rust 混合架构实验（RUST-000 起），独立于 V1 正式开发流程，
仅存在于 `experiment/rust` 及其任务分支，不得合并至稳定版。

## 结构

- `winter-rust/`：PyO3 扩展 crate，Python 模块名 `winter_rust`。
  - `bridge_info()`：返回 `(模块名, 版本)`，用于验证扩展已加载。
  - `add(a, b)`：带溢出检查的整数加法（最小桥接验证函数）。

## 构建（干净环境）

前置：Rust 工具链（rustup，含 rustfmt/clippy）、Python 3.9+、Maturin >=1.7。
注意：`maturin develop` 必须通过 `VIRTUAL_ENV` 指向目标虚拟环境，
否则会装入系统 Python 或直接报错。构建使用 `--locked` 锁定 Cargo.lock。

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt maturin
VIRTUAL_ENV=$PWD/backend/.venv backend/.venv/bin/maturin develop --locked --manifest-path rust/winter-rust/Cargo.toml
backend/.venv/bin/python -c "import winter_rust; print(winter_rust.bridge_info(), winter_rust.add(2, 3))"
```

## 检查

```bash
cargo fmt --check --manifest-path rust/winter-rust/Cargo.toml
cargo clippy --manifest-path rust/winter-rust/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path rust/winter-rust/Cargo.toml
```

实验版启动见 `scripts/start-rust.sh`（端口 8766、仅 127.0.0.1、
数据目录 `~/.local/share/winter-os-rust/`，与 V1 完全隔离）。
