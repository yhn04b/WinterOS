# 主仓库派单

由主仓库协调会话（Gemini Neon 或 Claude Opus 5.5）在 main 维护。

## 记录模板

- 日期、任务 ID、状态、负责人
- 基线提交与接口版本
- 目标、依赖、双方改动范围、验收条件与交接对象
- 阻塞项、下一步及接收人

## 2026-12-31 · M1-BE / M1-FE · 已派发

- **日期 / 状态 / 派发方**：2026-12-31｜已派发｜主仓库协调会话（Gemini Neon）
- **基线提交与接口版本**：基线提交通过 `git log -1 --format=%H main -- docs/TASKS.md` 获取｜契约版本 `API v1.0`（见 `docs/API.md`）
- **关联文档**：`docs/PRD.md`、`docs/ARCHITECTURE.md`、`docs/API.md`、`docs/DECISIONS.md`（D-004 ~ D-006）、`docs/TASKS.md`
- **双方改动范围（零重叠）**：
  - `M1-BE`（Codex，`worktrees/backend` / `dev/backend`）：`backend/**`、`scripts/start.sh`、`docs/handoff/backend.md`
  - `M1-FE`（Antigravity 前端，`worktrees/frontend` / `dev/frontend`）：`frontend/**`、`docs/handoff/antigravity.md`
- **关键约束**：
  1. 8 个 BCI/EEG 知识领域与每节点 10 个核心教学字段、三级优先级、面向初学者编写。
  2. 完成任务与累计学习时长严禁自动修改节点 `mastery_status`；允许跨前置提前学习，仅温和提醒不锁定。
  3. M1 起使用编号 SQL 迁移脚本保障 M1→M2→M3 数据无损兼容；前端统一走相对路径 `/api/v1`。
  4. 交付时双方均需提交测试报告、已知问题、启动方式及人工验收清单至各自交接文档；严禁未授权推送远程仓库。
  5. 若后续 Codex 独立审查不可用，必须先暂停并向用户汇报，未经确认不得自动切换其他审查模型。
- **阻塞项**：无。
- **下一步及接收人**：
  - 请 Codex 在 `worktrees/backend` 快进同步 `main` 后执行 `M1-BE`，完成后交付至 `docs/handoff/backend.md`。
  - 请 Antigravity 前端会话在 `worktrees/frontend` 快进同步 `main` 后执行 `M1-FE`，完成后交付至 `docs/handoff/antigravity.md`。
  - 双方均交付后回到主仓库协调会话进行 `M1-INT` 集成与独立 Codex（`gpt-6.3-astra`）只读审查。

## 2026-12-31 · M1-INT · 待独立审查

- **日期 / 状态 / 负责方**：2026-12-31｜待审查｜主仓库协调会话
- **基线与接口版本**：基线 `279316e`｜契约版本 `API v1.0`
- **合并与验证记录**：
  - 已在 `worktrees/integration`（分支 `integration`）无冲突合入 `M1-BE`（交接 `c25eb81` / 实现 `6a751d6`）与 `M1-FE`（交接 `9c3b483` / 实现 `a614282`），集成代码合并提交 `8626128`。
  - `git diff --name-status 279316e..8626128` 确认零越界修改。
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 全部通过（5 个测试文件 / 12 项通过）。
  - 后端：`backend/.venv/bin/pytest -q backend/tests` 通过（23 passed, 1 warning）。
  - 单源 E2E：真实启动 `./scripts/start.sh`（临时目录、端口 `18091`），10 项核心链路验证全部通过，`SIGINT` 后退出码 `0` 且端口释放。
  - 详细报告已写入 `integration:docs/handoff/review.md`（提交 `1216ddd`）。
- **审查红线**：默认由全新 Codex（`gpt-6.3-astra`）只读会话审查 `git diff 279316e..8626128`；若 Codex 审查不可用，必须先暂停并向用户汇报，未经用户明确确认不得自动切换备选审查模型。
- **阻塞项**：无。
- **下一步及接收人**：由用户启动全新只读 Codex（`gpt-6.3-astra`）会话完成审查，将结论回传主仓库协调会话。
