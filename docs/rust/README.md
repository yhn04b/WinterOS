# Winter OS Rust 实验

Python + Rust 渐进式改造实验，独立于 V1 正式开发流程。
仅存在于 `experiment/rust` 及其任务分支，禁止合并至稳定版
（`main` / `integration`）。

- 任务看板：[TASKS.md](TASKS.md)
- 架构说明：[ARCHITECTURE.md](ARCHITECTURE.md)
- 迁移路线分析：[MIGRATION.md](MIGRATION.md)
- 交接记录：[handoff.md](handoff.md)
- Rust 工程：`rust/winter-rust/`（PyO3 + Maturin）
- 实验启动：`./scripts/start-rust.sh`（127.0.0.1:8766，
  数据目录 `~/.local/share/winter-os-rust/`，与 V1 完全隔离）
