# 决策记录

## D-001 · 2026-12-31 · 已确认

采用 Codex 与 Antigravity 直接协作。双方使用独立工作区，以 Git 提交和交接文档交换信息。Codex 负责后端，独立 Codex 会话审查两端，Antigravity 负责前端。当前不使用 Hermes 或 DeepSeek Harness。用户触发下一阶段，客户端不会自动互相通知。

## D-002 · 2026-12-31 · 已确认

调整 D-001 的分工。Claude 在 Antigravity 主仓库会话中负责整体筹划、接口契约、任务派发和共享文档维护，不写业务代码。Codex 负责后端，并默认以全新只读会话审查两端。Antigravity 前端会话负责前端。Codex 额度不足或用户指定时，由全新的 Antigravity Claude 只读会话审查。客户端之间仍不自动通知，由用户触发下一阶段。D-001 中其余约定继续有效。

## D-003 · 2026-12-31 · 已确认

细化 D-002 的模型分工。Antigravity 主仓库协调会话使用 Gemini Neon 或 Claude Opus 5.5 负责整体筹划、接口契约、任务派发和共享文档维护，不写业务代码。Codex 负责后端。Antigravity（agy）前端会话负责前端。独立代码审查默认使用全新 Codex（gpt-6.3-astra）只读会话，Codex 额度不足或用户指定时改用全新 Antigravity Claude Opus 5.5 只读会话。D-001、D-002 中其余约定继续有效。

## D-004 · 2026-12-31 · 已确认

确认 Winter OS V1 产品范围与三期里程碑节奏。首版聚焦「科研知识树」与「学习管理」，采用可选联动；按 M1（最小可用版本）、M2（完善学习功能）、M3（完善系统体验）分三期交付，每期均需独立可运行、可测试、可验收并经独立审查修复与用户人工验收后再进入下一期。V1 范围外包括 EEG 交互实验室、独立在线编程训练平台与 AI 教学助手，仅通过模块化结构预留扩展位，不提前编写大量空接口。

## D-005 · 2026-12-31 · 已确认

确认技术栈与运行架构。以 Ubuntu 为主要运行环境，采用 Python（FastAPI + Uvicorn + Pydantic v2 + 标准库 `sqlite3`）后端与 React + TypeScript + Vite + Tailwind CSS 前端。前后端分离，统一走相对路径 `/api/v1`，生产/访问态由 FastAPI 单源托管 `frontend/dist` 并处理 SPA 回退，天然适配本机与 Tailscale Serve 私有网络多设备访问（优先桌面端与 iPad Chrome 触控）。数据统一存储在本地 `data/` 目录（`data/winter_os.db`），启用 `WAL` 与外键约束，并自 M1 起采用编号 SQL 迁移脚本保障 M1→M2→M3 数据无损兼容。避免引入微服务与重量级 ORM/依赖。

## D-006 · 2026-12-31 · 已确认

确认学习进度逻辑与协作红线：
1. 完成任务与累计学习时长不直接等同于掌握知识，严禁系统自动将节点置为已掌握；M1 掌握状态仅支持手动修改并记录来源（`manual`），模型层预留后续基于测试结果（`assessment`）和实践成果（`practice`）评估的字段。
2. 知识树允许跨越未掌握前置节点提前学习与建任务，系统仅温和提示未掌握前置（防卡壳），严禁强制锁定学习路线。
3. 知识树支持标准 JSON 导入导出（含 10 个核心教学字段与无环校验），便于外部 AI 辅助生成与迭代教学内容。
4. 审查红线更新（覆盖 D-002/D-003 中“额度不足自动切换”表述）：若 Codex 审查不可用，必须先暂停并向用户汇报，未经用户明确确认不得自动切换备选审查模型。
5. 每个里程碑交付须提供测试报告、已知问题、启动方式及人工验收清单；禁止未经授权向远程仓库推送代码。常规技术决策自主完成，重大架构变更、付费服务、数据删除与权限扩大须先向用户确认。

## D-007 · 2026-12-31 · 已确认

确立双轨审查分工与 M1 R1 返修契约决策（保持 API v1.0 不变）：
1. **双轨审查分工**：以后统一由全新 Codex（`gpt-6.3-astra`）只读会话负责**工程代码审查**，由 Antigravity 主仓库协调会话（Gemini Neon 或 Claude Opus 5.5）负责**教学内容审查**。若 Codex 审查不可用，仍须先暂停并向用户汇报，未经用户明确确认不得自动切换备选审查模型。
2. **PATCH 局部更新语义**：前端编辑表单仅提交相对初始值实际变化的字段（保留显式清空 `node_id: null`、显式 `0` 值与主动状态修改）；后端省略字段严格保留数据库当前值。`PATCH /api/v1/nodes/{node_id}` 省略 `mastery_status` 时原状态、`mastery_source` 与 `mastery_updated_at` 必须保持不变；显式提交 `mastery_status`（含相同值）视为用户主动手动确认/更新并刷新 `mastery_source = "manual"` 与 `mastery_updated_at`，但 `warning` 仅在状态实际变更为 `in_progress`/`mastered` 且存在未掌握前置时返回。同一字段的并发写覆盖（乐观锁/版本控制）暂不纳入 v1.0，记为 M1 已知限制。
3. **学习记录截断与去重语义**：`GET /api/v1/study-logs` 保持 v1.0 响应结构，前端明确区分「当前显示条数（受 `limit` 截断）」与「当前筛选全部匹配记录累计分钟」，达到上限时提示最多显示最近 `limit` 条并可缩小日期范围，不得推断必有更多记录；`GET /api/v1/export/data` 全量导出不截断。`POST /api/v1/study-logs` 不按内容去重（同一内容两次真实学习均返回 `201` 属预期），前端提交中须禁用按钮防重复点击，弱网响应丢失重复提交纳入人工验收核对。
4. **开发联调代理对齐**：`scripts/start.sh --dev` 导出 `WINTER_PORT`（默认 `8000`），`frontend/vite.config.ts` 读取 `process.env.WINTER_PORT || '8000'`，前端源码仍严格使用相对路径 `/api/v1`。
5. **`M1-P2-003` 教学内容修订方案（教学审查结论）**：`math_linear_algebra` 与 `eeg_channels` 维持原前置集合（`[]` 与 `["dsp_sample"]`），不将核心必学节点挂到 `recommended` 工具节点上；将两节点 `practice_tasks` 明确拆分为「纸笔必做练习」与「可选编程/绘图核对（标明建议前置节点）」，继续保持允许提前学习及 8 领域 / 32 节点 / 47 边结构不变。

## D-008 · 2026-12-31 · 已确认

确立审查后返修归属与独立性红线：
1. **审查后返修统一交由 Codex 执行**：自 M1 R2 起，独立工程审查或复审发现的代码问题（含前端与后端）统一由 **Codex** 执行返修。前端返修须在 `worktrees/frontend`（分支 `dev/frontend`）进行，仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；后端返修须在 `worktrees/backend`（分支 `dev/backend`）进行，仅修改 `backend/**`、`scripts/start.sh` 与 `docs/handoff/backend.md`；严禁跨工作区越界修改。
2. **审查独立性不变**：独立工程审查/复审仍须新开**全新只读 Codex（`gpt-6.3-astra`）会话**，不得复用开发或返修会话。若 Codex 审查不可用，仍须先暂停并向用户汇报，未经用户明确确认不得自动切换其他审查模型。教学内容审查继续由主仓库协调会话负责。

## D-009 · 2026-12-31 · 已确认

更新 D-008，确立新的前后端开发与双层复审路线（自 M2 起全面按此运转，M1 当前正处于大环节收官并直接执行全新只读 Codex 正式复审）：
1. **前端归属**：由 **Antigravity（agy）前端会话**（`worktrees/frontend` / `dev/frontend`）接手前端开发、交互与小环节返修；不兼任审查。
2. **小环节独立复审**：每完成一个小环节，新开**全新独立的 Antigravity（agy）只读会话**进行快速复审（不得复用前端开发或协调会话）。
3. **大环节（里程碑）收官复审与修改**：每个大环节完成后，在 `worktrees/integration` 集成，默认由**全新只读 Codex（`gpt-6.3-astra`）会话**执行全栈工程复审；若发现问题，由 **Codex 在对应工作区（`worktrees/backend` 或 `worktrees/frontend`）修改至全新只读 Codex 复审通过**（修改会话与复审会话严禁复用）。
4. **不变红线**：主仓库协调会话继续负责**教学内容审查**；若 Codex 审查不可用，须先暂停并向用户汇报，未经用户明确确认不得自动切换备选模型；严禁未经授权向远程仓库推送代码；里程碑通过后须等待用户人工体验与授权再进入下一里程碑。

## D-010 · 2026-12-31 · 已确认

M1 已通过用户人工体验与验收并合入本地 `main`（合并提交 `9b5791fc6c4121a4a74ac246a4dbb5f526dc96c0`，源自 `integration` `dec42c111a3eacbbda5218f972f483617cde3e1b`），正式启动 V1 / M2（完善学习功能）并确认以下技术与协作方案：
1. **内置初始知识树升级**：将经实测验证的大一 + GPT 伴学版 BCI/EEG 知识树规格归档至 `docs/seeds/bci_freshman_gpt_v2.json`（8 领域 / 32 节点 / 47 边 / `core=18, recommended=10, advanced=4` / 每节点附定制 `GPT 提问卡`），由 `M2-BE-1` 升级为默认内置种子 `backend/app/data/bci_seed_tree.json`。遵守不覆盖原则：已有数据的数据库重启不得自动覆盖，仅新库初始化或显式调用 `POST /api/v1/tree/seed/reset` 时使用。
2. **数据库纯增量迁移（`0002_m2_learning_features.sql`）**：新增 5 张业务表（`node_notes`、`papers`、`weekly_goals`、`focus_sessions`、`reflections`），严禁 `DROP TABLE` 或重建 M1 表，确保 M1→M2 升级零数据丢失。`export/data` 同步升级至 `export_version: "1.1"`、`db_schema_version: 2`。
3. **PDF 存储与安全策略**：文献 PDF 上传存入 `<WINTER_DATA_DIR>/uploads/pdfs/<uuid>.pdf`（单文件上限 50 MiB，超限返回 `413 PAYLOAD_TOO_LARGE`；校验 `%PDF-` 文件头魔数，失败返回 `422 VALIDATION_ERROR`；后端新增轻量依赖 `python-multipart`）。读取响应设置 `Content-Type: application/pdf`、`Content-Disposition: inline`、`X-Content-Type-Options: nosniff`。删除文献或替换 PDF 时同步清理磁盘旧文件。
4. **前端渲染与轻量图表选型**：
   - 节点 Markdown/公式笔记：`react-markdown` + `remark-math` + `rehype-katex` + `katex`，**禁用 `rehype-raw` 防止 XSS**。
   - 文献 PDF 在线预览：`pdfjs-dist` Canvas 渲染（适配 iPad Chrome 触控缩放/翻页），并提供「新标签页打开原始 PDF」兜底按钮。
   - 学习统计图表：纯轻量 SVG/CSS，不引入重量级图表库。
5. **M2 两步切片（按 D-009 运转）**：
   - 第一小步（已派发 `M2-BE-1` / `M2-FE-1`）：节点笔记 + 文献管理与 PDF + 内置种子升级 + M1 R3 遗留的 2 项非阻断抽屉竞态回归测试；交付后新开**全新只读 Antigravity（agy）会话**快速复审。
   - 第二小步（草拟 `M2-BE-2` / `M2-FE-2`）：每周目标 + 专注计时（番茄/正计时，完成写入 `study_logs` 但**严禁**修改 `mastery_status`）+ 每日/每周复盘 + 学习统计 + 导出 v1.1；交付后同样经全新只读 agy 快速复审。
   - 大环节收官（草拟 `M2-INT`）：在 `worktrees/integration` 集成全量 M2，由**全新只读 Codex（`gpt-6.3-astra`）会话**正式全栈复审，发现问题由 Codex 修改至全新只读 Codex `PASS`，再交用户人工验收（未经授权不合入 `main`、不推送远程、不进入 M3）。

## D-011 · 2026-12-31 · 已确认

背景：用户在 M2 启动前确认纠正分工路线，改为由 **Antigravity（agy）** 同时接手后端日常开发，形成前后端双独立 agy 开发会话并行的模式（覆盖 D-009 中“Codex 负责后端”的条款，保留大环节收官复审与修复规则）。
1. **前后端开发归属**：前端开发及小环节返修由 **Antigravity（agy）前端会话**（`worktrees/frontend` / `dev/frontend`）负责；后端开发、数据库、算法、后端测试及小环节返修由 **Antigravity（agy）独立后端会话**（`worktrees/backend` / `dev/backend`）负责。两边必须开启独立会话并严格遵守工作区与文件归属隔离，均不兼任代码审查。
2. **小环节独立复审**：每完成一个小环节，新开**全新独立的 Antigravity（agy）只读会话**进行快速复审（严禁复用前端开发会话、后端开发会话或协调会话）。
3. **大环节（里程碑收官）复审与修改**：维持 D-009 不变。每个大环节完成后在 `worktrees/integration` 集成，默认由**全新只读 Codex（`gpt-6.3-astra`）会话**执行全栈工程复审；若发现问题，由 **Codex 在对应工作区（`worktrees/backend` 或 `worktrees/frontend`）修改至全新只读 Codex 复审通过**（修改会话与复审会话严禁复用）。
4. **不变红线**：主仓库协调会话继续负责**教学内容审查**；若 Codex 审查不可用，须先暂停并向用户汇报，未经用户明确确认不得自动切换备选审查模型（全新 Antigravity Claude Opus 5.5 只读会话）；严禁未经授权向远程仓库推送代码；里程碑通过后须等待用户人工体验与授权再进入下一里程碑。

## D-012 · 2026-12-31 · 已确认

背景：`M2-INT-R1` 独立复审发现旧版本允许写入的非周一 `weekly` 复盘（如周二 `2026-12-29`）在升级后若直接从历史列表点开，会污染前端 `weeklyKey` 状态并导致后续编辑/删除返回 `422`。确认旧版历史记录兼容与清理策略如下：
1. **保留只读不丢数据**：数据库中已有的旧版非周一 `weekly` 复盘继续通过 `GET /api/v1/reflections` 正常返回与展示，严禁自动删除或静默合并覆盖同周周一复盘。
2. **写入严格周一**：`PUT /api/v1/reflections/weekly/{period_key}` 维持严格周一校验（非周一返回 `422 VALIDATION_ERROR`），不再产生新的非周一记录。
3. **允许精准删除既有旧记录**：`DELETE /api/v1/reflections/weekly/{period_key}` 先校验合法 `YYYY-MM-DD`；若为非周一日期，当数据库中**存在**该条历史记录时允许删除并返回 `200`（方便用户保存/迁移内容后清理旧脏记录），若数据库中**不存在**该非周一记录仍返回 `422 VALIDATION_ERROR`。
4. **前端隔离展示与安全导航**：`PlanReviewPage` 的 `weeklyKey` 与前后周切换始终锁定在合法周一范围（`0001-01-01`..`9999-12-27`），到达上下界禁用对应按钮。历史列表中对非周一条目明确标注「旧版非周一记录」，点击仅进入只读兼容提示视图（展示原日期、心情与 Markdown 预览），提供「切换到所属周一（不覆盖已有周一复盘）」与「删除此旧记录」两项操作，绝不将 `weeklyKey` 污染为非周一。

## D-013 · 2027-01-01 · 已确认

背景：用户调整协作路线，确立「Antigravity Gemini Neon 整体规划与统筹 + Codex `gpt-6.2-sol` 代码编写与小环节复审 + Codex `gpt-6.3-astra` 大环节审查及大审查后修改」的新分工（覆盖 D-011 中开发与小环节复审归属条款，保留既有工作区隔离与安全红线）：
1. **整体规划与统筹**：Antigravity 主仓库协调会话（**Gemini Neon**）负责需求梳理、接口契约、任务拆分与派发、集成、验收建议、**教学内容审查**与 `main` 上的共享文档维护，不写业务代码。
2. **代码编写（前后端严格隔离）**：**Codex（`gpt-6.2-sol`）** 分别在独立前端工作区（`worktrees/frontend` / `dev/frontend`，更新 `docs/handoff/antigravity.md`）与独立后端工作区（`worktrees/backend` / `dev/backend`，更新 `docs/handoff/backend.md`）负责前后端日常开发、测试及小环节返修；开发会话不兼任代码审查。
3. **小环节独立复审**：每完成一个小环节，新开**全新独立只读 Codex（`gpt-6.2-sol`）会话**执行快速复审（严禁复用开发会话或协调会话）。
4. **大环节（里程碑收官）审查与修改**：每个大环节完成后在 `worktrees/integration` 集成，默认由**全新独立只读 Codex（`gpt-6.3-astra`）会话**执行全栈工程复审；若发现问题，由 **Codex（`gpt-6.3-astra`）在对应工作区（`worktrees/backend` 或 `worktrees/frontend`）修改至全新只读 Codex（`gpt-6.3-astra`）复审通过**（修改会话与复审会话严禁复用）。
5. **不变红线**：Codex（`gpt-6.2-sol` 或 `gpt-6.3-astra`）额度不足或服务故障导致开发/审查不可用时，必须先暂停并向用户汇报，未经用户明确确认不得自动切换备选模型（备选审查模型保留全新只读 Antigravity Claude Opus 5.5）；严禁启动 Hermes 或自动派发其他模型；严禁未经授权向远程仓库推送代码；每个里程碑须提供四件套并经用户人工体验验收与授权后再进入下一里程碑。保留既有交接文件名（`antigravity.md` / `backend.md` / `review.md`）以维持历史连续性。

后续每项记录日期、状态、背景、选项、选择依据、影响、替代或撤销条件。

## D-014 · 2027-01-01 · 用户授权协调交接

由当前 Codex 主仓库会话接替 Antigravity 负责后续集成、任务协调与共享文档。业务代码、测试代码和独立代码审查分别交由对应会话执行，遵循 D-013 的模型、工作区和只读复审要求。M2 交付后等待用户人工验收和合入授权。

## D-015 · 2027-01-02 · 已确认（Muse 试运行，OPS-004 合入 main 后生效）

背景：为降低 Codex 额度消耗，用户确认进入 Muse 试运行期（覆盖 D-013、D-014 中小环节开发与小环节复审的角色归属，保留既有工作区隔离与安全红线；历史决策原文不改写）：
1. **角色分工**：Codex 主仓库协调会话保留整体规划、统筹、**核心架构决策**、接口契约、任务派发、集成、验收建议与教学内容审查；**Muse** 在云端独立克隆及独立分支负责小规模前后端开发、Bug 修复、测试编写、文档维护与**小环节独立复审**，开发与审查使用相互独立的会话。
2. **大环节审查与返修**：大环节（里程碑收官）全栈审查与最终复审仍由全新独立只读 Codex（`gpt-6.3-astra`）会话负责；审查发现的普通实现缺陷优先由 Muse 返修，仅架构性缺陷、高风险问题或 Muse 无法解决的问题交由 Codex（`gpt-6.3-astra`）修改，修改会话与复审会话严禁复用。
3. **红线不变**：严守 PRD、ARCHITECTURE、API 契约及业务不变量；Muse 不得擅自修改核心架构、数据库 Schema、API 契约或扩大任务范围；不得删除测试、降低断言标准或绕过类型检查；每项任务须提供变更摘要、测试结果、风险说明及遗留问题；禁止直接推送 `main`、强制推送或未经批准合并 PR，所有仓库写入仍需用户授权；复杂问题优先由 Muse 自行定位和修复，不默认要求 Codex 接手。
4. **不可用机制**：Codex 任一会话（包括主仓库协调会话与大环节审查会话，不局限于 `gpt-6.3-astra`）或 Muse 额度不足或服务故障导致其职责不可用时，先暂停受影响的工作并向用户汇报，未经用户明确确认不得自动切换备选模型（备选审查模型保留全新只读 Antigravity Claude Opus 5.5）。严禁启动 Hermes 或自动派发其他模型。
5. **交接协议**：云端独立克隆与本机 Git Worktree 只通过远程分支、提交和 PR 交接；领取任务前执行 `git fetch origin`，以 `origin/main` 或派发 SHA 读取看板与契约，远程 `integration` 以 fetch 后的 `origin/integration` SHA 为准、本机 Worktree 仅干净可快进时同步。派单写明任务基线 SHA 与明确授权路径（`scripts/start.sh` 不在 `backend/**` 内，仅派单明确列出时可改，禁止自行扩大范围），交付报告交付 SHA 并创建 PR（独立小任务目标 `main`、里程碑任务目标 `integration`）。小环节审查目标为 PR Head SHA，大环节审查目标为集成提交 SHA；面向 `main` 的 PR 须先在隔离集成环境验证候选合并结果并通过全量回归及必要审查，再经用户授权合入，目标分支变化时即使 PR Head 未变化也须重新验证。细则见 [交接流程](handoff/README.md)。
6. **交接文件改名**：前端交接文件由 `docs/handoff/antigravity.md` 改为与模型无关的 `docs/handoff/frontend.md`，历史记录保留不改写，新记录一律写入新文件。
7. **试运行退出机制**：自 OPS-004 合入 `main` 起运行满一周或完成五个实际开发任务（以先到者为准，文档类任务不计）后，统计首次验收通过率、返工次数、缺陷数量、Codex 介入次数和额度消耗，由用户决定扩大 Muse 权限、维持试运行范围或回退到原分工；决定作出前不扩大范围，评估期满未决定时暂停承接新的 Muse 开发任务。
