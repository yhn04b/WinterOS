# 任务看板

**当前阶段：V1 / M1-R1 已完成重新集成、隔离回归验证与教学内容复核，待独立 Codex（`gpt-6.3-astra`）只读工程复审。暂停 M2，不得提前合入 main。**

由主仓库协调会话（Gemini Neon 或 Claude Opus 5.5）在 `main` 维护。每个里程碑完成后须经独立 Codex（`gpt-6.3-astra`）只读审查、修复并经用户人工体验和验收后，再进入下一里程碑。

| ID | 事项 | 状态 | 责任方 | 契约 / 验收依据 |
|---|---|---|---|---|
| OPS-001 | 建立双客户端交接规范及工作区 | 已完成 | Codex | 四个分支与工作区可读，交接文档齐全 |
| OPS-002 | 调整协作分工：Claude 统筹，Codex 后端及默认审查，Antigravity 前端 | 已完成 | Claude | AGENTS.md、README、交接流程与 D-002 一致 |
| OPS-003 | 明确各角色模型分工：Neon/Opus 5.5 统筹，Codex 后端，agy 前端，默认 Codex gpt-6.3-astra / 备选 agy Opus 5.5 审查 | 已完成 | 协调会话 | AGENTS.md、README、交接流程与 D-003 一致 |
| M1-BE | M1 后端、SQLite 迁移、BCI 初始知识树种子、一键启动脚本与测试 | 待审查 | Codex（`dev/backend`） | API v1.0，交接 `c25eb81`（实现 `6a751d6`），已合入 `8626128` |
| M1-FE | M1 前端、知识树 DAG/列表视图、每日任务、学习记录、导入导出与测试 | 待审查 | Antigravity 前端（`dev/frontend`） | API v1.0，交接 `9c3b483`（实现 `a614282`），已合入 `8626128` |
| M1-INT | M1 首轮集成与独立 Codex 工程审查（R0） | 首审未通过（待返修） | 协调会话 + 独立 Codex 工程审查 | 目标 R0 `1216ddd708403157798037d1af64ed93d92f9948`（原集成代码 `8626128b50b7eea7909c0e477a7180d809e70fe5`）；FAIL（P0=0, P1=3, P2=4）；首审隔离跑 `test_api.py` 20 项、前端 Vitest 12 项与构建通过，未跑 `test_start.py` 3 项及真机/私网验证，且首审未自证精确模型标识（复审时由调用方核实记录）。协调者先前冒烟记录单独保留，勿混作独立审查证据 |
| M1-BE-R1 | M1 后端返修：PATCH 语义验证、`--dev` 端口导出、教学前置拆分 | 待复审 | Codex（`dev/backend`） | API v1.0；交接 `0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`（实现 `65295cfd0dbfc1f01d80fd1af8d8b5ae1c910915`），已合入 `a3b10ce9e769b64caab3e799de619936ef7744cd` |
| M1-FE-R1 | M1 前端返修：局部 PATCH、筛选刷新、截断显示、代理、触控热区、防乱序 | 待复审 | Antigravity 前端（`dev/frontend`） | API v1.0；交接 `96afd422d9ca3d7394c826bce8c800a3b677147c`（实现 `e63de1829043365385a791032519bbf85cd22d0f`），已合入 `a3b10ce9e769b64caab3e799de619936ef7744cd` |
| M1-INT-R1 | M1 R1 重新集成、隔离回归验证与独立 Codex 只读复审 | 待独立工程复审 | 协调会话 + 独立 Codex（`gpt-6.3-astra`）工程复审 | 复审目标 R1 `ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`（代码 `a3b10ce9e769b64caab3e799de619936ef7744cd`）；教学复核 PASS；禁止提前合入 `main`、暂停 M2 |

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

## M1 首审（R0）缺陷台账与 R1 返修派单详情

> 首审基线：`279316e88534bb7010be4e0e32aee3cc5cd0e4c7`｜原集成代码：`8626128b50b7eea7909c0e477a7180d809e70fe5`｜首审目标 R0：`1216ddd708403157798037d1af64ed93d92f9948`
> 契约版本：`API v1.0`（语义澄清见 [API.md](API.md) 与 [DECISIONS.md](DECISIONS.md) D-007）
> 同步方式说明：因 `dev/backend`、`dev/frontend` 均已在 `279316e` 上产生提交而 `main` 已推进，**无法 `git merge --ff-only`**；因 `main` 仅改共享文档与开发分支零路径重叠，统一要求双端在干净工作区执行 **`git merge --no-ff <R1派发完整哈希>`**（禁止 `reset`、`rebase` 或强推）。

### 首审缺陷台账（P0=0，P1=3，P2=4）

| 缺陷编号 | 级别 | 责任方 | 证据位置 | 状态 | 验收条件 |
|---|---|---|---|---|---|
| M1-P1-001 | P1 | 前端主责 / 后端配合 | `NodeFormModal.tsx:81,173-194`、`TaskFormModal.tsx:50,83-90`；`tree.py:76-84`、`activity.py:68-76` | 已返修，待复审 | 编辑表单 PATCH 仅提交相对初始值实际变更字段（保留显式清空 `node_id:null`、显式 `0` 与主动状态修改）；后端省略字段保持原值，仅改标题时 `mastery_updated_at` 不变；前端断言实际请求体，后端读回校验，集成模拟双客户端改不同字段。同字段并发冲突暂记为 M1 已知限制 |
| M1-P1-002 | P1 | 前端 | `TasksPage.tsx:73-82,102-117,306,335` | 已返修，待复审 | 任务状态变更后按最新筛选条件重新查询或过滤，同步列表、计数与空状态，保留 `mastery_reminder` 且不自动改掌握状态；覆盖待办转完成、已完成转未完成、无筛选、最后一条退出列表及失败恢复 |
| M1-P1-003 | P1 | 前端 | `StudyLogsPage.tsx:43-60,149-159`；`activity.py:91-125` | 已返修，待复审 | 区分当前显示条数与全部匹配记录累计分钟；达到 `limit=100` 时提示最多显示最近 100 条并可缩小日期范围，不推断必有更多记录；回归覆盖 0、1、99、100、101、200 条与筛选，确认全量导出不截断 |
| M1-P2-001 | P2 | 前端主责 / 后端配合 | `scripts/start.sh:39-43`、`frontend/vite.config.ts:8-13` | 已返修，待复审 | `--dev` 导出 `WINTER_PORT`（默认 8000），Vite 代理读取 `process.env.WINTER_PORT \|\| '8000'`，前端源码保持相对 `/api/v1`；实测默认及自定义端口的健康检查与任务读取 |
| M1-P2-002 | P2 | 前端 | `TasksPage.tsx:384,467,479,488` | 已返修，待复审 | 任务编辑、删除及关联操作实际点击区域至少 `44×44` CSS px；在 768、820、1024px 视口测量，真机另验 |
| M1-P2-003 | P2 | 协调者定方案 / 后端改 | `backend/app/data/bci_seed_tree.json:189-218,460-491` | 已返修，待复审（教学复核 PASS） | 维持 `math_linear_algebra` 与 `eeg_channels` 原前置集合（`[]` 与 `["dsp_sample"]`），将 `practice_tasks` 拆分为「纸笔必做练习」与「可选编程/绘图核对（标明建议前置节点）」，保持允许提前学习及 8 领域/32 节点/47 边不变，不自动重置用户已有进度 |
| M1-P2-004 | P2 | 前端 | `KnowledgeTreePage.tsx:93-124`、`TasksPage.tsx:69-92`、`StudyLogsPage.tsx:43-70` | 已返修，待复审 | 使用 AbortController 或请求序号防止旧请求覆盖新条件的列表、错误或加载状态（兼顾知识树完整目录请求）；用可控延迟让请求逆序成功或失败，验证仅最新请求生效 |

> 重复学习记录说明：同一内容两次 `POST /api/v1/study-logs` 返回 `201` 属预期（两次真实学习），不按内容去重；前端须核查提交中禁用按钮防重复点击，弱网响应丢失重复提交纳入人工验收核对。

### `M1-BE-R1` · 后端返修派单（Codex · `worktrees/backend` · 分支 `dev/backend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`c25eb8116f12a194f8a51ed6c5db1b78b328c729`（先确认目录干净后执行 `git merge --no-ff <R1派发完整哈希>`）
- **允许改动路径**：`backend/**`、`scripts/start.sh`、`docs/handoff/backend.md`
- **禁止改动路径**：`frontend/**`、`docs/`（除 `docs/handoff/backend.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **返修内容**：
  1. **`M1-P1-001`（配合）**：核查 `backend/app/routers/tree.py:76-84` 与 `activity.py:68-76` 对照 [API.md](API.md) D-007 澄清语义——省略字段严格保留原值；省略 `mastery_status` 时原状态、`mastery_source`、`mastery_updated_at` 必须不变；显式提交相同 `mastery_status` 刷新 `mastery_source="manual"` 与 `mastery_updated_at`，但 `warning` 仅在实际变更时返回。补充读写回归测试（覆盖仅改标题不改 `mastery_updated_at`、显式提交相同状态、两客户端先后改不同字段互不覆盖、显式清空 `node_id: null` 和显式 `0` 值）。
  2. **`M1-P2-001`（配合）**：在 `scripts/start.sh` 中 `export WINTER_PORT`（默认 `8000`），确保 `--dev` 子进程 Vite 可读取自定义端口；补充或更新 `backend/tests/test_start.py` 验证环境变量传递。
  3. **`M1-P2-003`（按协调者教学审查方案修订）**：修改 `backend/app/data/bci_seed_tree.json` 中 `math_linear_algebra` 与 `eeg_channels` 的 `practice_tasks`，明确区分「纸笔必做练习」与「可选编程/绘图核对（分别标注建议前置：`python_numpy`、`python_plot`）」，维持 `prerequisite_ids` 不变（不将核心节点挂到 `recommended` 工具节点上），复查 8 领域 / 32 节点 / 47 边 / 1320+645+285 分钟统计及 DAG 无环、种子加载与已有进度保护。
- **验证与交付要求**：使用隔离临时 `WINTER_DATA_DIR` 运行完整 `pytest`（须明确记录 `test_api.py` 与 `test_start.py` 各自收集/通过/跳过/失败数，以及空格路径、`--build`、`--dev`、`SIGINT`/`SIGTERM`、端口冲突表现），禁止 `git push`；追加 `docs/handoff/backend.md` 并回报实现与交接完整 40 位哈希、退出码、未验证项与风险。

### `M1-FE-R1` · 前端返修派单（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`9c3b48307900c8b3dc89a85aedcbb96dc2052c6d`（先确认目录干净后执行 `git merge --no-ff <R1派发完整哈希>`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **返修内容**：
  1. **`M1-P1-001`（主责）**：改造 `NodeFormModal.tsx` 与 `TaskFormModal.tsx`，编辑态 PATCH **仅提交相对初始值实际变更的字段**（保留显式清空 `node_id: null`、显式 `0` 值与主动状态变更），创建态保持完整提交。新增测试断言实际 PATCH 请求体不含未修改字段（如仅改节点标题不含 `mastery_status`，仅改任务标题不含 `actual_minutes`）。
  2. **`M1-P1-002`**：修复 `TasksPage.tsx`，任务状态变化后根据最新筛选条件重新查询或过滤，同步列表、计数与空状态，保留 `mastery_reminder` 且严禁自动修改掌握状态。覆盖待办转完成、已完成转未完成、无筛选、最后一条退出列表及请求失败恢复。
  3. **`M1-P1-003`**：修复 `StudyLogsPage.tsx`，明确区分「当前显示条数」与「全部筛选结果累计分钟」；达到 `limit=100` 时提示最多显示最近 100 条、可缩小日期范围，不得推断一定还有更多记录。覆盖 0、1、99、100、101、200 条与筛选回归。
  4. **`M1-P2-001`（主责）**：更新 `frontend/vite.config.ts`，将 proxy target 改为 `` `http://127.0.0.1:${process.env.WINTER_PORT || '8000'}` ``，保持前端业务代码仅使用相对路径 `/api/v1`。验证默认与自定义端口配置生效。
  5. **`M1-P2-002`**：调整 `TasksPage.tsx` 中任务编辑、删除及关联操作按钮的实际点击区域至至少 `44×44` CSS 像素（确保 `min-w-[44px] min-h-[44px]` 等样式生效）。在 768、820、1024px 视口核查/测量并记录结果（真机另验）。
  6. **`M1-P2-004`**：在 `KnowledgeTreePage.tsx`、`TasksPage.tsx`、`StudyLogsPage.tsx`（含知识树完整目录请求）中使用 `AbortController` 或单调请求序号，确保旧请求逆序返回或失败时不会覆盖新条件的列表、错误或加载状态。编写可控延迟逆序成功/失败测试。
  7. **防连点核查**：检查 `StudyLogFormModal.tsx` 提交期间按钮是否禁用以防重复点击（若缺失一并补齐并测）。
- **验证与交付要求**：运行 `npm run typecheck`、`npm run test`、`npm run build` 及硬编码主机扫描，禁止 `git push`；追加 `docs/handoff/antigravity.md` 并回报实现与交接完整 40 位哈希、退出码、通过/失败/跳过数、未验证项与风险。

### `M1-INT-R1` · 重新集成与独立只读复审（草拟）

- 双端均交付并回执后，由主仓库协调会话在干净的 `worktrees/integration` 按已核实的提交 `--no-ff` 合入，记录最终复审目标 `R1` 完整 40 位哈希。
- 隔离环境运行后端完整测试（单列 `test_start.py` 是否收集/跳过/受阻）、前端测试/类型检查/构建、真实单源与 `--dev` 联调（含空格路径、重启持久化、端口冲突、`SIGINT`/`SIGTERM` 清理）、双客户端交叉字段更新与学习记录截断动态验证。
- 将 `R1` 交给**全新只读 Codex（`gpt-6.3-astra`）会话**复审 `git diff 1216ddd708403157798037d1af64ed93d92f9948..<R1>`（逐项核验 7 个原编号，调用方核实精确模型标识）。若 Codex 不可用必须暂停汇报，未经确认不得切换其他模型。
- **停止条件**：存在未解决 P0 或影响强制验收的 P1 继续返修；有条件通过不得自动放行；即使复审 PASS 也必须停在 M1 待用户人工体验与验收授权后再合入 `main`，**不得启动 M2**。

---

## 派发模板

每项任务记录唯一 ID、目标、前置任务、责任方、允许改动路径、契约版本、验收条件、测试要求、阻塞项及交付提交。派发记录所在的 `main` 提交作为基线，用 `git log -1 --format=%H main -- docs/TASKS.md` 查询最新看板提交，历史任务按 ID 查派发提交。

状态依次为草拟、已派发、进行中、待审查、待验收、已完成。出现阻塞或需要返修时注明原因及责任方。只有主仓库的协调者更新看板，子分支通过各自交接文档报告进度。
