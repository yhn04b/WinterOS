# Rust 实验交接记录

## RUST-000 · 2027-01-02 · Muse 实验会话

- 基线：`experiment/rust` @ `6e70a7c3e990e1e560f51bf89bd26c51dde286fd`
- 任务分支：`muse/RUST-000-bootstrap`，PR 目标 `experiment/rust`
- 内容：PyO3+Maturin 最小桥接（`winter_rust.bridge_info/add`）、
  `backend/app/rust_bridge.py` 明确报错加载、桥接与隔离测试、
  `scripts/start-rust.sh` 隔离启动（127.0.0.1:8766、
  `~/.local/share/winter-os-rust/`）、`docs/rust/` 看板/架构/迁移分析。
- 未改动：`frontend/**`、`scripts/start.sh`、数据库迁移、API 契约、
  V1 正式任务看板；未启动 RUST-001~005。
- 状态：待全新独立 Muse 只读会话复审及用户合并授权。
  实际测试命令与结果见 PR 描述。

## RUST-000 第一轮审查返修 · 2027-01-02

- P1-01：实验专属环境变量、强制回环监听、数据目录真实路径与
  符号链接/重叠校验，无法确认隔离时拒绝启动。
- P1-02：构建命令补 `VIRTUAL_ENV` 与 `--locked`；脚本在
  `frontend/dist` 缺失时自动构建；干净克隆全流程实测（见 PR）。
- P2-01：隔离行为测试覆盖继承 V1 变量、目录相同/嵌套、符号链接、
  端口占用、扩展缺失、正常隔离启动。
- P2-02：`WINTER_RUST_REQUIRE_BRIDGE=1` 强制验收模式。
- P2-03：版本记录、PyO3 兼容性、Cargo.lock 锁定构建与最低工具链。
- 状态：待全新独立只读会话复审，未合并，未启动 RUST-001。

## RUST-000 第二轮复审返修 · 2027-01-02

- P1 数据隔离边界：专属实验根 + 标记文件边界，自定义非空无标记
  目录拒绝；根内符号链接（含 SQLite/PDF/备份）指向根外拒绝；
  重叠检查保留为额外保护。
- P2 测试可靠性：临时 HOME、真实执行扩展缺失启动失败、
  普通/强制模式行为一致、`--check` 只读。
- P2 启动健壮性：端口范围校验、健康检查通过才报告成功、
  绑定失败明确报错。
- 状态：待独立只读复审，未合并，未启动 RUST-001。

## RUST-000 第三轮复审收尾 · 2027-01-02

- P1：消除默认目录豁免，默认/自定义同一身份检查；标记须为
  内容正确的普通文件；数据根自身符号链接拒绝；检查异常拒绝。
- P2：普通模式无扩展/有扩展与强制模式三种实际执行验证。
- P2：端口前导零按十进制、启动失败非零退出、健康检查后复核进程存活。
- 状态：待独立只读复审及用户合并授权，未合并，未启动 RUST-001。

## RUST-000 第四轮审查 PASS · 合入收尾 2027-01-02

静态审查 PASS，阻断问题全部关闭。经候选合并验证与全新独立
只读会话最终复审后，RUST-000 合入 `experiment/rust`；
`main`、`integration` 与 V1 运行环境未修改。

### 非阻断遗留风险

- `scripts/start-rust.sh` 可执行位经连接器推送丢失（内容一致），
  本机需 `chmod +x` 或用 `bash scripts/start-rust.sh` 运行。
- 用户 Ubuntu 本机 Rust 工具链构建尚未实测；当前证据来自
  云端克隆（Python 3.12.3、rustc/cargo 1.101.0、Maturin 1.17.3）。
- 手动删除或改动实验标记 `.winter-rust-experiment` 会使实验
  目录被拒绝启动（安全侧失败，需手动恢复标记内容）。
- `extension-module` 特性下 `cargo test` 链接仅在 Linux 验证。
- 桥接函数 `add`/`bridge_info` 仅为验证用途，RUST-001 起的
  实际迁移须以基准数据决定去留，不得默认扩大 Rust 范围。

### 后续

- 停止于 RUST-000，等待 RUST-001 正式派单，不自行启动迁移。

## RUST-001 · 2027-01-02

- `backup.digest()` 与上传流 SHA-256 默认经 Rust（sha2 crate，
  流式 + GIL 释放），Python 实现保留为差分基准与显式回退
  （`WINTER_RUST_HASH_BACKEND`）。
- 差分/业务路径测试见 `backend/tests/test_file_integrity.py`；
  性能基准与迁移价值评价见 `docs/rust/RUST-001.md`
  （与 hashlib C 实现基本持平，无显著性能优势）。
- 状态：待独立只读复审及用户合并授权，未合并，未启动 RUST-002。
- 第一轮审查 Conditional PASS 返修完成（强制验收防冲突、异常属性一致、流式边界、HTTP 业务链监测、可复现基准脚本），待独立只读复审。
- 第二轮审查 PASS 收尾：完整基准输出保存于 docs/rust/bench-rust001-output.txt，独立复审通过后合入 experiment/rust；停止等待 RUST-002 派单。
- RUST-002 已交付待审：环路检测迁移 Rust 并接入 tree.validate，Python graphlib 保留差分/回退，基准见 docs/rust/RUST-002.md；未合并，等待独立只读复审。
- RUST-002 第一轮审查返修：基准三口径实测、回退机制区分缺失/加载异常、创建与导入路径测试补充；等待复审。
- RUST-002 第二轮审查 PASS，独立复审通过后合入 experiment/rust；停止等待 RUST-003 派单。
- RUST-003 已交付待审：SQL 聚合保留，仅迁移日序列/总量/streak 纯计算，基准见 docs/rust/RUST-003.md；未合并，等待独立只读复审。
- RUST-003 第一轮审查返修：桥接口径基准、对等内存、日期边界、非空 HTTP 集成；等待第二轮复审。
- RUST-003 第二轮审查 PASS，独立复审通过后合入 experiment/rust；更严格增量内存测量纳入 RUST-005；停止等待 RUST-004 派单。
- RUST-004 已完成：stored ZIP 单遍写入+SHA-256 迁移 Rust（zip crate），双向兼容与 1020MiB 业务验证通过，等待独立复审。
