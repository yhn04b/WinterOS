# 任务看板

**当前阶段：V1 / M1 已完成集成与端到端冒烟，待独立 Codex（`gpt-6.3-astra`）只读审查。**

由主仓库协调会话（Gemini Neon 或 Claude Opus 5.5）在 `main` 维护。每个里程碑完成后须经独立 Codex（`gpt-6.3-astra`）只读审查、修复并经用户人工体验和验收后，再进入下一里程碑。

| ID | 事项 | 状态 | 责任方 | 契约 / 验收依据 |
|---|---|---|---|---|
| OPS-001 | 建立双客户端交接规范及工作区 | 已完成 | Codex | 四个分支与工作区可读，交接文档齐全 |
| OPS-002 | 调整协作分工：Claude 统筹，Codex 后端及默认审查，Antigravity 前端 | 已完成 | Claude | AGENTS.md、README、交接流程与 D-002 一致 |
| OPS-003 | 明确各角色模型分工：Neon/Opus 5.5 统筹，Codex 后端，agy 前端，默认 Codex gpt-6.3-astra / 备选 agy Opus 5.5 审查 | 已完成 | 协调会话 | AGENTS.md、README、交接流程与 D-003 一致 |
| M1-BE | M1 后端、SQLite 迁移、BCI 初始知识树种子、一键启动脚本与测试 | 待审查 | Codex（`dev/backend`） | API v1.0，交接 `c25eb81`（实现 `6a751d6`），已合入 `8626128` |
| M1-FE | M1 前端、知识树 DAG/列表视图、每日任务、学习记录、导入导出与测试 | 待审查 | Antigravity 前端（`dev/frontend`） | API v1.0，交接 `9c3b483`（实现 `a614282`），已合入 `8626128` |
| M1-INT | M1 集成、独立 Codex（`gpt-6.3-astra`）只读审查与人工验收 | 待审查 | 协调会话 + 独立 Codex 审查 | 集成代码 `8626128` / 交接 `1216ddd`，已通过自动化与单源 E2E 冒烟，待独立审查 |

---

## M1 派单详情

> 基线提交查询命令：`git log -1 --format=%H main -- docs/TASKS.md`
> 共享契约：[API.md](API.md)（v1.0）｜ 架构规范：[ARCHITECTURE.md](ARCHITECTURE.md) ｜ 产品需求：[PRD.md](PRD.md)

### `M1-BE` · 后端与一键启动（Codex · `worktrees/backend` · 分支 `dev/backend`）

- **目标**：实现 Winter OS M1 全部后端能力、SQLite 版本化迁移、面向初学者的 8 领域 BCI/EEG 初始知识树模板、一键启动脚本与完整自动化测试。
- **前置任务**：无（需先 `git merge --ff-only <派发提交>` 同步基线）。
- **允许改动路径**：`backend/**`、`scripts/start.sh`、`docs/handoff/backend.md`
- **禁止改动路径**：`frontend/**`、`docs/`（除 `docs/handoff/backend.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **契约版本**：API v1.0（共 18 个端点，字段、枚举与错误格式严格对齐 [API.md](API.md)）
- **BCI/EEG 初始知识树质量要求（`backend/app/data/bci_seed_tree.json`）**：
  - 覆盖全部 8 个固定领域 ID：`python_sci`、`math_foundations`、`dsp`、`eeg_bci`、`ml_dl`、`pytorch`、`transformer_pretrain`、`labram_repro`。
  - 建议总节点数约 **28–36 个**（每个领域 3–5 个），**面向真实初学者**，避免百科词条/术语堆砌。
  - 每个节点必须完整填写全部 10 个核心教学字段；`plain_intro` 需通俗易懂、`bci_connection` 需具体到 EEG/BCI/LaBraM 场景、`mastery_criteria` 至少 2 条可自测标准、`recommended_resources` 至少 1 条真实有效常见资源、`practice_tasks` 至少 1 个小而可做的练习。
  - 合理标出 `core`（寒假主线，建议占 50–60%）、`recommended`、`advanced` 三级优先级，以及无环的跨领域前置依赖边（DAG）。
- **验收条件**：
  1. 首次空库自动执行 `0001_init.sql` 并写入 `schema_migrations`；重复启动幂等且不丢失已有修改；`PRAGMA foreign_keys = ON` 与 `WAL` 生效。
  2. 全部 18 个 `/api/v1/*` 端点严格满足 [API.md](API.md) 契约；正确处理 `CYCLE_DETECTED`、跨前置不阻断+提醒、完成任务/记时长绝不自动改 `mastery_status`、删节点/删任务保留学习历史、`merge`/`replace` 导入与全量导出。
  3. 挂载 `frontend/dist` 单源静态托管与 SPA fallback（若 `frontend/dist` 尚未构建，`/api/v1/*` 仍正常工作并返回友好提示页）。
  4. 提供可执行脚本 `scripts/start.sh`（支持默认单源模式与 `--dev` 双进程联调模式，Ctrl+C 干净退出，打印访问地址及 Tailscale Serve 命令示例）。
  5. 不引入重量级 ORM、微服务或未请求的空桩接口；禁止向远程仓库推送代码。
- **测试要求**：使用独立临时 `WINTER_DATA_DIR` 编写并运行 `pytest`，覆盖 [API.md](API.md) 第 5 节全部 8 类联调与边界场景；交付记录写明实测命令、结果、已知问题、启动方式及人工验收步骤，追加到 `docs/handoff/backend.md` 并提交。

### `M1-FE` · 前端应用与交互（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **目标**：实现 Winter OS M1 前端界面（React + TypeScript + Vite + Tailwind CSS），适配桌面端与 iPad Chrome 触控操作，覆盖科研知识树、每日任务、学习记录、基础进度总览与 JSON 导入导出。
- **前置任务**：无（需先 `git merge --ff-only <派发提交>` 同步基线）。
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **契约版本**：API v1.0（严格使用相对路径 `/api/v1/...`，严禁硬编码 `localhost` 或 IP；`vite.config.ts` 配置 `/api` 代理至 `http://127.0.0.1:8000`）。
- **页面与核心交互**：
  1. **今日总览（Dashboard）**：展示今日任务进度、今日/累计学习时长、活跃天数、知识树总进度与「核心必学」单独进度条、按领域进度卡片。
  2. **科研知识树**：
     - 筛选栏：按 8 个领域、三级优先级（核心必学 / 建议学习 / 进阶拓展）、掌握状态、关键字搜索。
     - 双视图切换：**图谱视图**（DAG 可视化依赖连线、按掌握状态与优先级清晰区分视觉样式、支持平移缩放与点击）与 **列表/阶段分组视图**（适配 iPad 竖屏与快速浏览）。
     - 节点详情抽屉/面板：完整展示全部 10 个核心教学字段；高亮提示未掌握前置节点（点击可跳转对应前置节点，但**绝不禁用**本节点的学习/修改/建任务按钮）；支持手动切换四档掌握状态、新增/编辑/删除节点、一键为当前节点创建今日任务或记录学习时长。
  3. **每日任务**：按日期切换、增删改查任务、可选关联知识节点；存在未掌握前置时温和提示不阻断；将关联了未掌握节点的任务标为完成（`mastery_reminder: true`）时，弹出温和提示引导用户自行决定是否去更新节点掌握状态，**严禁前端擅自调用修改掌握状态接口**。
  4. **学习记录**：手动录入/查看/删除学习时长记录（关联可选节点与任务），查看筛选后的累计时长。
  5. **数据管理**：知识树 JSON 导出（含/不含进度）、JSON 导入（选 `merge`/`replace`、保留进度开关，完整展示后端校验/环检测错误）、恢复/补全默认 BCI 模板按钮、M1 全量基础数据 JSON 下载按钮。
- **体验与适配要求**：
  - 优先保证桌面端（≥1024px）与 iPad Chrome（768px–1024px）布局整洁、无横向溢出、核心触控目标 ≥ `44×44px`。
  - 处理加载态、空数据态（如无任务、筛选无结果）与后端统一错误格式 `error.message` 展示。
  - `npm run build` 稳定输出到 `frontend/dist`。
  - 不承担代码审查；禁止向远程仓库推送代码。
- **测试要求**：编写并运行 `vitest` + Testing Library 关键交互测试（知识树筛选/详情 10 字段渲染、未掌握前置提醒不锁死操作、完成任务提示不自动改掌握状态、导入报错展示、空数据态），运行 `npm run build` 验证构建通过；交付记录写明实测命令、结果、已知问题、启动/预览方式及人工验收清单，追加到 `docs/handoff/antigravity.md` 并提交。

---

## 派发模板

每项任务记录唯一 ID、目标、前置任务、责任方、允许改动路径、契约版本、验收条件、测试要求、阻塞项及交付提交。派发记录所在的 `main` 提交作为基线，用 `git log -1 --format=%H main -- docs/TASKS.md` 查询最新看板提交，历史任务按 ID 查派发提交。

状态依次为草拟、已派发、进行中、待审查、待验收、已完成。出现阻塞或需要返修时注明原因及责任方。只有主仓库的协调者更新看板，子分支通过各自交接文档报告进度。
