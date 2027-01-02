# Rust 实验架构说明（RUST-000）

## 形态

Python + Rust 混合架构：保留 React + TypeScript 前端、FastAPI HTTP
服务、SQLite 及现有 Schema、API 契约与业务语义。Rust 以 PyO3 扩展
（Maturin 构建）嵌入 Python 进程，不引入独立 Rust HTTP 服务。

```
frontend/ (React+TS, 不变)
    │ HTTP /api/v1（契约不变）
backend/app/main.py (FastAPI, 不变)
    ├── 现有 Python services（不变）
    └── backend/app/rust_bridge.py（新增，实验桥接）
            │ PyO3
        winter_rust (rust/winter-rust, 新增)
```

## 桥接约定

- `backend/app/rust_bridge.py` 是唯一加载入口；V1 代码路径不导入它。
- 扩展缺失时抛 `RustBridgeUnavailable` 并给出构建命令，
  禁止静默降级或掩盖构建失败。
- RUST-000 仅暴露 `bridge_info()` 与带溢出检查的 `add(a, b)`
  作为最小验证函数，不迁移任何业务逻辑。

## 运行隔离

| 项 | V1 稳定版 | Rust 实验版 |
|---|---|---|
| 分支 | `main` | `experiment/rust` |
| 启动脚本 | `scripts/start.sh` | `scripts/start-rust.sh` |
| 环境变量 | `WINTER_HOST/PORT/DATA_DIR` | `WINTER_RUST_HOST/PORT/DATA_DIR`（不继承 V1 变量） |
| 监听 | 127.0.0.1:8000 | 强制 127.0.0.1:8766（非回环拒绝启动） |
| 数据目录 | `data/` 或部署配置 | `~/.local/share/winter-os-rust/` |

实验版 SQLite、PDF、备份与临时文件均在实验数据目录内；
测试仅用合成数据与夹具；不得读取、复制、覆盖或删除 V1 真实用户数据；
端口被占用时实验脚本明确报错退出，不影响 V1 服务。
安全边界不依赖目录名称猜测：默认使用专属实验数据根目录；
自定义路径仅当目录不存在、为空、或带实验标记
`.winter-rust-experiment` 时才允许，已存在且非空但无标记
（可能的独立克隆/worktree/自定义 V1 数据）一律拒绝。
启动前解析真实路径并检查根内全部符号链接（含 SQLite、
`uploads/pdfs`、`pdf`、备份文件），指向根外即拒绝；
与 V1 候选目录的重叠检查保留为额外保护。
`frontend/dist` 缺失时脚本自动构建前端（不修改前端源码）。
`scripts/start-rust.sh --check` 只读校验：不安装依赖、不创建目录/标记、不启动。端口须为 1-65535 整数；服务健康检查通过后才报告启动成功，绑定失败明确报错。

## 构建

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt maturin
VIRTUAL_ENV=$PWD/backend/.venv backend/.venv/bin/maturin develop --locked --manifest-path rust/winter-rust/Cargo.toml
./scripts/start-rust.sh
```

## 构建可复现性与强制验收

实测环境（2027-01-02 云端克隆）：Python 3.12.3、rustc 1.101.0、
cargo 1.101.0、Maturin 1.17.3、PyO3 0.23.5（Cargo.lock 锁定）。

- PyO3 0.23 + `abi3-py39`：支持 Python 3.9+ 的稳定 ABI，
  单个 wheel 覆盖 3.9 及以上版本；本机 Python 3.12.3 实测通过。
- 最低工具链：Python >=3.9、Maturin >=1.7（pyproject 约束 <2.0）、
  Rust 需支持 edition 2021 与 PyO3 0.23（建议 rustup stable 最新版，
  含 rustfmt/clippy 组件）。
- 锁定构建：`maturin develop --locked` 与
  `cargo test/clippy --locked` 均以提交的 Cargo.lock 为准。
- `extension-module` 特性下 `cargo test` 实测可正常链接运行
  （纯 Rust 逻辑单测 3 项通过）；PyO3 符号在测试二进制中
  以未解析弱引用形式处理，Linux 下验证通过，其他平台待本机验证。
- 强制验收模式：`WINTER_RUST_REQUIRE_BRIDGE=1` 运行后端测试时，
  Rust 扩展缺失或桥接测试被跳过视为失败；
  普通 Python 环境不设该变量时允许合理跳过。

```bash
WINTER_RUST_REQUIRE_BRIDGE=1 backend/.venv/bin/python -m pytest backend/tests -q
```
