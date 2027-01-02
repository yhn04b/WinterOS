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

## 2026-12-31 · M1-BE-R1 / M1-FE-R1 / M1-INT-R1 · R0 首审未通过，拟定 R1 返修派单（等待回执）

- **日期 / 状态 / 负责方**：2026-12-31｜`M1-INT` 首审未通过（待返修）；`M1-BE-R1`、`M1-FE-R1` **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - 首审基线：`279316e88534bb7010be4e0e32aee3cc5cd0e4c7`
  - 原集成代码：`8626128b50b7eea7909c0e477a7180d809e70fe5`
  - 首审目标 R0（`integration` 当前干净 HEAD，无后续提交）：`1216ddd708403157798037d1af64ed93d92f9948`
  - `dev/backend`（干净）：`c25eb8116f12a194f8a51ed6c5db1b78b328c729`（实现 `6a751d626abac624e0e8746339e599d348665f2a`）
  - `dev/frontend`（干净）：`9c3b48307900c8b3dc89a85aedcbb96dc2052c6d`（实现 `a6142827e2921b088a211f2225e89fabbefc0448`）
  - `main`（本条派单提交前）：`c7766d7943de9b0376b310c44b42fa740e3c9a91`
- **R0 首审结果与证据区分**：
  - 独立工程首审结论：**FAIL**（P0=0，P1=3，P2=4），全部 7 项缺陷台账见 `docs/TASKS.md`。
  - 首审隔离运行后端 `test_api.py` 20 项、前端 Vitest 12 项与生产构建（含类型检查）通过；未运行 `test_start.py` 3 项，未做真实浏览器 E2E、iPad 真机及私网部署验证。首审报告未自行确认精确模型标识，复审时由调用方核实记录。
  - 协调者先前在 `1216ddd` 前记录的单源 10 项冒烟结果单独保留于 `integration:docs/handoff/review.md`，**不混作独立审查证据**。
- **M1 教学内容审查结论（主仓库协调会话执行）**：
  - 已通读 `backend/app/data/bci_seed_tree.json` 全量 8 领域 / 32 节点 / 47 边（核心 18 节点 1320 分钟、建议 10 节点 645 分钟、进阶 4 节点 285 分钟）。
  - 总体评估：**内容准确、面向初学者友好、不堆砌术语、层次清晰**。LaBraM 相关节点准确区分了第一阶段频谱重建/神经分词与第二阶段掩码建模及下游微调，实验公平比较与防数据泄漏切中科研入门常见误区。
  - 确定 `M1-P2-003` 修订方案：`math_linear_algebra` 与 `eeg_channels` 维持原前置集合（`[]` 与 `["dsp_sample"]`），不将核心必学节点挂到 `recommended` 工具节点上；将两节点 `practice_tasks` 拆分为「纸笔必做练习」与「可选编程/绘图核对（标明建议前置 `python_numpy` / `python_plot`）」，维持 8 领域 / 32 节点 / 47 边不变。
  - 教学观察（不阻塞 M1，留待 M2 增强）：部分 `recommended_resources` 指向官方文档首页/总览（如 `scikit-learn` 用户指南、`d2l-zh` 仓库首页），M2 可结合文献管理细化到具体章节锚点与中文入门视频。
- **API v1.0 契约决策**：已写入 `docs/API.md` 与 `docs/DECISIONS.md`（D-007），明确 PATCH 局部更新语义、`mastery_updated_at` 行为、`study-logs` 截断显示、不按内容去重与 `WINTER_PORT` 开发代理对齐。
- **分支同步方案**：因 `dev/backend`、`dev/frontend` 与 `main` 已分叉（仅共享文档差异、零路径重叠），双端确认目录干净后使用 `git merge --no-ff <本条提交完整40位哈希>` 同步。
- **阻塞项 / 真实状态**：协调会话无法直接向 Codex 与 Antigravity 前端会话发令，本派单提交后真实状态为**等待用户转发至两会话并回传回执**。**暂停 M2，禁止提前合入 main，禁止 git push。**

## 2026-12-31 · M1-INT-R1 · 已重新集成，待独立工程复审

- **日期 / 状态 / 负责方**：2026-12-31｜待独立工程复审｜主仓库协调会话
- **已核实完整哈希**：
  - R0 首审目标：`1216ddd708403157798037d1af64ed93d92f9948`
  - R1 派发提交（`main`）：`27ec43efa6a28fc7af0a2b179e066dec76baa3cf`
  - `M1-BE-R1`（`dev/backend`）：交接 `0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`（实现 `65295cfd0dbfc1f01d80fd1af8d8b5ae1c910915`）
  - `M1-FE-R1`（`dev/frontend`）：交接 `96afd422d9ca3d7394c826bce8c800a3b677147c`（实现 `e63de1829043365385a791032519bbf85cd22d0f`）
  - R1 代码合并提交（`integration`）：`a3b10ce9e769b64caab3e799de619936ef7744cd`（`--no-ff` 零冲突合入，确认 R0 为其祖先）
  - **复审目标 R1（`integration` HEAD）**：`ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`（证据位置：`docs/handoff/review.md`）
- **教学内容复核结论**：**PASS**（`M1-P2-003` 两节点练习拆分为纸笔必做 + 可选编程/绘图核对，原前置与 8/32/47 结构及 `1320/645/285` 分钟保持不变）。
- **协调者隔离集成验证摘要**（不替代独立工程复审）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（Vitest 7 个文件 36 项通过）。
  - 后端：`backend/.venv/bin/pytest -v backend/tests --tb=short` 退出码 `0`（`test_api.py` 23/23、`test_start.py` 4/4，1 条 Starlette/httpx 弃用警告）。
  - 真实联调：单源 `./scripts/start.sh`（`18092`）A1–A9b 全通（含双客户端交叉 PATCH、105 条日志截断与导出、环检测回滚、重启持久化与端口释放）；真实 `--dev`（`WINTER_PORT=18093`）Vite 代理（`5173`）转发 `/api/v1/health` 与 `/api/v1/tasks` 均 200，`SIGINT` 释放双端口。
- **审查红线**：由全新只读 Codex（`gpt-6.3-astra`）会话复审 `git diff 1216ddd708403157798037d1af64ed93d92f9948..ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`；调用方核实精确模型标识；若 Codex 不可用必须先暂停并向用户汇报，未经确认不得切换其他模型。**暂停 M2，不得提前合入 main，禁止 git push。**

## 2026-12-31 · M1-INT-R1 复审结论与 M1-FE-R2 / M1-INT-R2 派单（等待回执）

- **日期 / 状态 / 负责方**：2026-12-31｜`M1-INT-R1` 复审未通过（待 R2 返修）；`M1-FE-R2` **待转发（等待回执）**｜主仓库协调会话
- **R1 独立工程复审结果**（来源：`/home/canjia/Documents/ChatGPT/Winter-OS-M1-R1-Review-AGY.md`）：
  - 复审目标 R1：`ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`（`worktrees/integration` 当前保持干净不动，R0 为 `1216ddd708403157798037d1af64ed93d92f9948`）
  - 结论：**FAIL**（5 项已解决：`M1-P1-002`、`M1-P1-003`、`M1-P2-001`、`M1-P2-002`、`M1-P2-003`；2 项部分解决：`M1-P1-001`、`M1-P2-004`；剩余 P0=0、P1=1、P2=1，无新增独立编号，无后端业务返修要求）。精确模型标识由调用方核实。
  - 独立复审测试证据（与协调者冒烟分开记录）：后台并行首跑 `pytest` 26/27（默认端口 `--dev` SIGINT 退出等待超时，R0 同样出现，原因未完全确定）；独立前台重跑 `pytest` 27/27 通过（1 条弃用警告）；前端 `npm test` 7 文件 36/36 通过、`npm run build` 通过；补充临时测试 `probe.test.tsx` 与 `race.test.tsx` 均失败并精准复现两个剩余问题。未独立执行真实浏览器 E2E、iPad 真机、Tailscale Serve 或弱网响应丢失验证。
- **新协作决策（D-008）**：自 M1 R2 起，独立工程审查/复审后的代码返修（含前端与后端）统一由 **Codex** 在对应工作区执行（前端返修在 `worktrees/frontend` / `dev/frontend`，仅改 `frontend/**` 与 `docs/handoff/antigravity.md`）；独立工程复审仍须新开**全新只读 Codex（`gpt-6.3-astra`）会话**，不得复用返修会话。
- **派单信息**：
  - `M1-FE-R2`：起点 `96afd422d9ca3d7394c826bce8c800a3b677147c`，先用 `git merge --no-ff <本条提交完整40位哈希>` 同步；要求**先红后绿**，完成 `M1-P1-001` 与 `M1-P2-004`（含关联检查 `StudyLogsPage.tsx:118-120`）。
  - `M1-INT-R2`：草拟，待 `M1-FE-R2` 交付回执后重新集成并安排全新只读 Codex 复审。
- **真实状态 / 红线**：本会话无法直接操作 Codex 会话，派单状态为**待用户转发（等待回执）**。**暂停 M2，不得提前合入 main，禁止 git push。**

## 2026-12-31 · M1-FE-R2 预审结论与剩余 P2 补修派单（等待回执）

- **日期 / 状态 / 负责方**：2026-12-31｜`M1-FE-R2` 预审 `CONDITIONAL PASS`，剩余 P2 补修**待转发（等待回执）**；正式集成复审 `BLOCKED`（尚未集成 R2）｜主仓库协调会话
- **已核实回执与分支状态**：
  - `M1-FE-R2` 首轮交付（`dev/frontend`，干净）：交接 `bcfaa72c9d81a63123e10f4722825e72d3a4e31b`（实现 `0651c0051498f9dd2ee4db8f4799b08f5c07d055`），严格仅改动 `frontend/**` 与 `docs/handoff/antigravity.md`。
  - `integration`（干净）：仍停在 R1 `ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`。
  - `dev/backend`（干净）：停在 `0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`（无返修要求）。
- **前端预审结论**（来源：`/home/canjia/Documents/ChatGPT/Winter-OS-M1-R2-PreReview-AGY.md`）：
  - `M1-P1-001`：**已解决**（`probe.test.tsx` 在 R1 失败、R2 通过；**当前 P0=0，P1=0**）。
  - `M1-P2-004`：**部分解决（剩余 1 项 P2）**——写后按最新筛选重查已解决（`all → todo → done → done`）；独立 `lateerror.test.tsx` 复现 `TasksPage.tsx` 晚到的 PATCH 失败错误覆盖了当前筛选的 GET 失败提示（`StudyLogsPage.tsx:88,124` 同构）。
  - 预审隔离验证：R2 仓库 43 项 + 2 项独立用例共 45/45 通过、`tsc --noEmit` 与构建通过；仅 `lateerror.test.tsx` 失败。未验证 R2 集成后端、真机 iPad 或私网。
- **协调决策**：改动极小且边界清晰，先交由 Codex 在 `dev/frontend`（起点 `bcfaa72c9d81a63123e10f4722825e72d3a4e31b`）拆分 `loadError` 与 `actionError` 彻底消除该 P2（不新增缺陷编号），再一次性推进 `M1-INT-R2` 重新集成、全栈隔离回归与全新只读 Codex（`gpt-6.3-astra`）正式复审。
- **真实状态 / 红线**：等待用户转发补修指令给 Codex（`worktrees/frontend`）并回传交付哈希。**暂停 M2，不得提前合入 main，禁止 git push。**

## 2026-12-31 · M1-INT-R2 重新集成与新路线 D-009 落盘（待大环节正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M1-INT-R2` 待全新只读 Codex（`gpt-6.3-astra`）大环节正式复审｜主仓库协调会话
- **已核实完整哈希**：
  - R1 复审目标：`ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`（FAIL：5 项已解决、2 项部分解决）
  - `dev/backend`（无改动）：`0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`
  - `M1-FE-R2` 最终交接（`dev/frontend`）：`42325bfbe7282761dc9680abae9014ebe80cc0db`（首轮实现 `0651c0051498f9dd2ee4db8f4799b08f5c07d055` / P2 补修实现 `44c21070b705ac83acad8bda1d5745462d342a8b`）
  - R2 代码合并提交（`integration`）：`020d2b0f256186db5bea10bb63974b5ac729237e`（`--no-ff` 零冲突合入，确认 R1 为其祖先）
  - **正式复审目标 R2（`integration` HEAD）**：`1be71bf5850ebc04d17e3074f4764e501b9524ae`（证据位置：`docs/handoff/review.md`）
- **协调者隔离集成验证摘要**（不替代独立正式复审）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（Vitest 8 个文件 48 项通过，含 `lateerror.test.tsx` 5 项）。
  - 后端：`backend/.venv/bin/pytest -v backend/tests --tb=short` 退出码 `0`（`test_api.py` 23/23、`test_start.py` 4/4，1 条弃用警告）。
  - 真实联调：单源 `./scripts/start.sh`（`18094`）确认 Vite 页、SPA 回退、8/32/47、`learning_topics: ["one\ntwo", "three"]` 仅改标题保持原样与 `SIGINT` 端口释放；真实 `--dev`（`WINTER_PORT=18095`）Vite 代理转发 `health`/`tasks` 均 200，`SIGINT` 释放双端口。
- **新路线落盘（D-009）**：自 M2 起前端开发与小环节返修回归 agy 前端会话，小环节由全新独立只读 agy 会话复审，大环节收官由全新只读 Codex（`gpt-6.3-astra`）复审并由 Codex 修改至通过（修改与复审严禁复用）；教学内容审查继续由主仓库协调会话负责。M1 当前处于大环节收官，直接进入最终独立 Codex 正式复审。
- **停止条件**：若 Codex 审查不可用必须暂停汇报，未经用户确认不得切换模型。即使复审 PASS，仍须停在 M1 等待用户人工体验与授权后再合入 `main`，**暂停 M2，禁止 git push**。

## 2026-12-31 · M1-INT-R2 复审结论与 M1-FE-R3 / M1-INT-R3 派单（等待回执）

- **日期 / 状态 / 负责方**：2026-12-31｜`M1-INT-R2` 为 `CONDITIONAL PASS`（新增 P2 转 R3 返修）；`M1-FE-R3` **待转发（等待回执）**｜主仓库协调会话
- **R2 独立正式复审结果**（复审目标 `R2 = 1be71bf5850ebc04d17e3074f4764e501b9524ae`；`worktrees/integration` 当前保持干净不动）：
  - 结论：**`CONDITIONAL PASS`** — 原有 7 项缺陷（`M1-P1-001..003`、`M1-P2-001..004`）**全部已解决**，P0=0、P1=0；新增 1 项前端 P2 **`M1-P2-005`**（`NodeDetailDrawer.tsx:120-158` 与 `KnowledgeTreePage.tsx:440-456` 跨节点异步竞态，R1 与 R2 均已复现）。
  - 独立测试：R2 前端 Vitest 48/48、`tsc --noEmit`、Vite 构建通过；后端隔离 `pytest` 27/27（1 条弃用警告）；四组 R2 测试反测 R1 实现 26 通过 / 12 预期失败；额外双请求并发错误测试 6/6 全通过；跨节点抽屉竞态测试 R1/R2 均失败。精确模型标识需由调用方核实并记录。协调者集成记录未计入独立证据。
- **派单决策（依 D-009）**：M1 处于大环节收官阶段，将 `M1-FE-R3` 交由 **Codex** 在 `worktrees/frontend`（分支 `dev/frontend`，起点 `42325bfbe7282761dc9680abae9014ebe80cc0db`）仅修复 `M1-P2-005`（强制先红后绿）；完成后再重新集成生成 `R3`，交**全新只读 Codex（`gpt-6.3-astra`）**复审。
- **真实状态 / 红线**：等待用户转发 `M1-FE-R3` 给可写 Codex 会话并回传交付哈希。**暂停 M2，不得提前合入 main，禁止 git push。**

## 2026-12-31 · M1-INT-R3 重新集成（待全新只读 Codex 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M1-INT-R3` 待全新只读 Codex（`gpt-6.3-astra`）正式复审｜主仓库协调会话
- **已核实完整哈希**：
  - R2 复审目标：`1be71bf5850ebc04d17e3074f4764e501b9524ae`（`CONDITIONAL PASS`：原 7 项全关闭，新增 P2 `M1-P2-005`）
  - `dev/backend`（无改动）：`0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`
  - `M1-FE-R3`（`dev/frontend`）：派单合并 `dcf256ed18b8b12e00eccaca685e681f9249697e`、实现与测试 `4d0ef7e7778e31f134bdc08bcfb5f785fd286321`、交接 `1b93881914c67e89e3d3cd5a148cbbd3b9c7ff28`
  - R3 代码合并提交（`integration`）：`c342371dc60a894cbd888cdf3ed0a7c22758f058`（`--no-ff` 零冲突合入，确认 R2 为其祖先）
  - **正式复审目标 R3（`integration` HEAD）**：`e715999f8e4cc0af5fc36b36ffb52632fa1ba525`（证据位置：`docs/handoff/review.md`）
- **协调者隔离集成验证摘要**（不替代独立正式复审）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（Vitest 8 文件 / 54 项通过）。
  - 后端：`backend/.venv/bin/pytest -v backend/tests --tb=short` 退出码 `0`（`test_api.py` 23/23、`test_start.py` 4/4，1 条弃用警告）。
  - 真实联调：单源 `./scripts/start.sh`（`18096`）A1–A5 通过；真实 `--dev`（`WINTER_PORT=18097`）Vite 代理转发 `health`/`tasks` 均 200，`SIGINT` 释放双端口。
- **停止条件**：交由全新只读 Codex（`gpt-6.3-astra`）正式复审 `git diff 1be71bf5850ebc04d17e3074f4764e501b9524ae..e715999f8e4cc0af5fc36b36ffb52632fa1ba525`（严禁复用返修会话）；不可用须暂停汇报不自动换模型。PASS 后出具 M1 四件套等待用户人工体验与授权后再合入 `main`，**暂停 M2，禁止 git push**。

## 2026-12-31 · M1-INT-R3 复审 PASS · 交付 M1 四件套（待用户人工验收与授权）

- **日期 / 状态 / 负责方**：2026-12-31｜**待验收（工程复审 `PASS` + 教学复核 `PASS`）**｜主仓库协调会话
- **最终关键哈希**：
  - `integration` 复审代码版本 `R3`：`e715999f8e4cc0af5fc36b36ffb52632fa1ba525`（合并 `c342371dc60a894cbd888cdf3ed0a7c22758f058`）
  - `integration` 复审结论记录提交：`dec42c111a3eacbbda5218f972f483617cde3e1b`（`docs/handoff/review.md`）
  - `dev/backend`：`0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`｜`dev/frontend`：`1b93881914c67e89e3d3cd5a148cbbd3b9c7ff28`
- **双轨审查结果**：
  - 独立工程复审（R3）：**`PASS`**（P0=0、P1=0、P2=0；原 7 项 + 新增 `M1-P2-005` 共 8 项全部关闭；精确模型标识由调用方核实）。
  - 教学内容复核（协调会话）：**`PASS`**（8 领域 / 32 节点 / 47 边 / 10 字段 / `1320/645/285` 分钟；`math_linear_algebra` 与 `eeg_channels` 纸笔必做与可选编程/绘图分离合理）。
- **M2 留待改进（非阻断）**：将同节点关闭重开与新写入挂起按钮保护补入正式前端回归测试；部分推荐资源链接细化到具体章节/视频；处理 Starlette/httpx 弃用警告与上游工具链审计告警。
- **停止条件**：已向用户交付 M1 四件套（测试报告、已知问题、启动方式、人工验收清单）。**未经用户人工验收与明确授权，不得将 `integration` 合入 `main`，不得推送远程，暂不启动 M2。**

## 2026-12-31 · M1 合入 `main` 与 M2 Step 1 派单（`M2-BE-1` / `M2-FE-1` 待转发）

- **日期 / 状态 / 负责方**：2026-12-31｜M1 **已完成并合入 `main`**；`M2-BE-1`、`M2-FE-1` **待转发（等待回执）**｜主仓库协调会话
- **M1 收官与合入记录**：
  - 用户已完成 M1 人工体验验收，并明确授权合入本地 `main`、且在 M2 将内置初始种子升级为大一 + GPT 伴学版。
  - `main` 执行 `git merge --no-ff dec42c111a3eacbbda5218f972f483617cde3e1b`，无冲突，生成合并提交 **`9b5791fc6c4121a4a74ac246a4dbb5f526dc96c0`**。未推送远程仓库。
- **M2 规划与契约发布（依 D-009 / D-010）**：
  - 已归档经实测验证的种子规格至 `docs/seeds/bci_freshman_gpt_v2.json`（8 领域 / 32 节点 / 47 边 / `core=18, recommended=10, advanced=4` / `1320/645/285` 分钟 / 每节点定制 `GPT 提问卡`；先前在临时库实测 `merge` 与 `replace` 均通过且保留既有掌握进度）。
  - 已发布 `docs/API.md` **`API v1.1`**（100% 兼容 v1.0），并在 `docs/ARCHITECTURE.md`（第 8 节）冻结 `0002_m2_learning_features.sql` 5 张增量表、`uploads/pdfs/<uuid>.pdf` 存储与安全规则、前端 Markdown/KaTeX（禁用 `rehype-raw`）及 `pdfjs-dist` Canvas 预览方案。
  - 本次文档派发提交哈希可通过 `git log -1 --format=%H main -- docs/TASKS.md` 查询。
- **双方改动范围（零重叠）**：
  - `M2-BE-1`（Codex，`worktrees/backend` / `dev/backend`）：`backend/**`、`docs/handoff/backend.md`
  - `M2-FE-1`（Antigravity 前端，`worktrees/frontend` / `dev/frontend`）：`frontend/**`、`docs/handoff/antigravity.md`
- **分支同步方式**：本条提交位于 `M1_MERGE_SHA` 之上，已包含 `dev/backend`（`0a487c5`）与 `dev/frontend`（`1b93881`），双端确认工作区干净后执行 `git merge --ff-only <M2派发完整40位哈希>`（若无法快进再改 `--no-ff`，严禁 `reset`/`rebase`/`git push`）。
- **真实状态 / 下一步**：协调会话无法直接向 Codex 与 Antigravity 前端会话发令，当前状态为**等待用户转发并回传交付哈希**。Step 1 双方均交付后，先新开**全新只读 Antigravity（agy）会话**快速复审 Step 1，通过后再派发 Step 2（`M2-BE-2` / `M2-FE-2`）。

## 2026-12-31 · 分工更新（D-011）：`M2-BE-1` 改由 Antigravity 独立后端会话负责

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-BE-1`、`M2-FE-1` **待转发（等待回执）**｜主仓库协调会话
- **调整原因与依据**：用户在 M2 启动前确认由 **Antigravity（agy）** 同时接手后端日常开发，详见 [DECISIONS.md](DECISIONS.md) `D-011`。
- **最新责任分配**：
  - `M2-BE-1`（`worktrees/backend` / `dev/backend`）：由 `Codex` 调整为 **Antigravity 独立后端会话**；允许改动路径仍为 `backend/**`、`docs/handoff/backend.md`。
  - `M2-FE-1`（`worktrees/frontend` / `dev/frontend`）：仍由 **Antigravity 前端会话** 负责；允许改动路径仍为 `frontend/**`、`docs/handoff/antigravity.md`。
  - 小环节快速复审：每步完成后新开**全新只读 Antigravity（agy）会话**（严禁复用前端/后端开发或协调会话）。
  - 大环节收官复审与修复：维持不变，由**全新只读 Codex（`gpt-6.3-astra`）会话**全栈工程复审，发现问题由 Codex 在对应工作区修改至通过。
- **同步提示**：双端请以本次 `D-011` 更新后的最新 `main` 提交哈希（`git log -1 --format=%H main -- docs/TASKS.md`）为准执行 `git merge --ff-only`。严禁 `git push`。

## 2026-12-31 · M2 Step 1 已集成至 `integration`（`M2-Step1-Review` 待转发）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-BE-1`、`M2-FE-1` **待快速复审**；`M2-Step1-Review` **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - `main` 派发基线：`fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`
  - `M2-BE-1`（`dev/backend`）：交接 `de927347c32316facfb64bb894c9e9b526273379`（实现 `64ad2b08fda9406a646a6852cc82657cb01e6061`）
  - `M2-FE-1`（`dev/frontend`）：交接 `e4670f459fae6bbf94a2e38f38653f7c159b4a0f`（实现 `a2f0c7ab348a751db947a337303ab0bbbde73b09`）
  - `integration` 代码合并：`a9946eacfd0b3e1fbae053532dd46537f667a773`（零冲突、零越界）
  - `integration` 复审目标（记录于 `docs/handoff/review.md`）：`dc80409b45876ca0e2da250360a07d2a6241f22b`
- **教学种子复核与协调者验证摘要**（注：与独立快速复审证据分开）：
  - 教学内容复核：**`PASS`**（`bci_seed_tree.json` 与 `docs/seeds/bci_freshman_gpt_v2.json` 逐字节一致）。
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（10 文件 / 67 passed；本地打包 `pdf.worker.min`；12 条上游 npm 审计告警及 chunk > 500 kB 提示留待后续评估）。
  - 后端：隔离临时 `WINTER_DATA_DIR` 下 `pytest -v backend/tests --tb=short` 退出码 `0`（34 passed, 1 warning：`test_api.py` 23/23、`test_m2_step1.py` 7/7、`test_start.py` 4/4）。
  - 单源 `./scripts/start.sh`（端口 `18098`）10 项端到端冒烟全通（health v1.1/schema 2、SPA `/` 与 `/papers`、8/32/47+`GPT 提问卡`、笔记读写不改掌握、文献跨前置不阻断、非 PDF `422`、合法 PDF `200` 不暴露存储键、GET PDF 安全头、删除文献清磁盘、`SIGINT` 退出 0 端口释放）。
- **下一步 / 停止条件**：等待用户新开**全新独立只读 Antigravity（agy）会话**执行 Step 1 快速复审并回传结论；**通过前不派发 Step 2，不合入 `main`，禁止 `git push`**。

## 2026-12-31 · M2 Step 1 快速复审 `PASS` 与 M2 Step 2 派单（`M2-BE-2` / `M2-FE-2` 待转发）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-Step1-Review` **`PASS`**；`M2-BE-2`、`M2-FE-2` **待转发（等待回执）**｜主仓库协调会话
- **Step 1 独立只读 agy 快速复审结论**：
  - 复审目标：`dc80409b45876ca0e2da250360a07d2a6241f22b`（基线 `fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`）
  - 裁定：**`PASS`**（P0=0，P1=0，P2=3 非阻断加固项：`M2-S1-P2-1`、`M2-S1-P2-2`、`M2-S1-P2-3`，统一并入 Step 2 顺带收口）。已写入 `integration:docs/handoff/review.md`。
- **契约补充（保持 API v1.1）**：在 `docs/API.md` 4.7 明确导出 `papers` 严禁含 `pdf_storage_key` 或绝对路径；在 4.13 明确 `daily_minutes`、`tasks_completed`、`current_streak_days` 计算口径。
- **Step 2 派单与分支同步**：
  - `M2-BE-2`（Antigravity 后端，`worktrees/backend` / `dev/backend`）：`backend/**`、`docs/handoff/backend.md`
  - `M2-FE-2`（Antigravity 前端，`worktrees/frontend` / `dev/frontend`）：`frontend/**`、`docs/handoff/antigravity.md`
  - 因双方分支已有 Step 1 提交，请确认工作区干净后执行 `git merge --no-ff <本次main派发完整40位哈希>`（零冲突，严禁 `reset`/`rebase`/`git push`）。
- **下一步**：等待用户将 `M2-BE-2` 与 `M2-FE-2` 分别转发给对应的 Antigravity 独立开发会话并回传交付哈希；Step 2 交付后先执行全新只读 agy 快速复审，通过后进入 `M2-INT` 全新只读 Codex（`gpt-6.3-astra`）大环节全栈正式复审。

## 2026-12-31 · M2 Step 2 已集成至 `integration`（`M2-Step2-Review` 待转发）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-BE-2`、`M2-FE-2` **待快速复审**；`M2-Step2-Review` **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - Step 1 复审结论基线（`integration`）：`51d2f467c2c1264f20466c5a41af612c9ad1b799`
  - Step 2 派发基线（`main`）：`05e370106da6a4debbb03fc2731be996b622bbd3`
  - `M2-BE-2`（`dev/backend`）：交接 `1737ed118a43e76e1f904cfaaeaed70574138132`（实现 `41d15cf27fe32732161a30cc796e465e5367fe33`）
  - `M2-FE-2`（`dev/frontend`）：交接 `9dbcd25a0cabaec37b1a1079c194c604fe53bb65`（实现 `8dee515163be3287bdad9271712a81ce3cdfa260`）
  - `integration` 代码合并：`cb0dca63a28cef75c0f773f98b7f5b530de2450b`（无冲突、零越界）
  - `integration` 复审目标（记录于 `docs/handoff/review.md`）：`de8c30e2415b61af5dfb1ab8919c6634c0ea3716`
- **协调者隔离验证摘要**（与独立快速复审证据严格分离）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（13 文件 / 74 passed；本地打包 `pdf.worker.min`；12 条上游 npm 审计告警及 chunk > 500 kB 提示留待后续评估）。
  - 后端：临时 `WINTER_DATA_DIR` 下 `pytest -v backend/tests --tb=short` 退出码 `0`（41 passed, 1 warning：`test_api.py` 23/23、`test_m2_step1.py` 7/7、`test_m2_step2.py` 7/7、`test_start.py` 4/4）。
  - 单源 `./scripts/start.sh`（端口 `18099`）9 项端到端冒烟全通（health v1.1/schema 2、SPA `/` `/focus` `/plan` `/papers`、`M2-S1-P2-3` 纯中文文件名兜底与早退 `422`、每周目标聚合、专注 `start`/`409`/`finish` 不改掌握且任务+目标累加/`cancel` 不记日志、复盘 CRUD、统计 14 天序列与连续天数、导出 v1.1 齐全无 `pdf_storage_key`、`SIGINT` 退出 `0` 端口释放）。
- **下一步 / 停止条件**：等待用户新开**全新独立只读 Antigravity（agy）会话**执行 Step 2 快速复审；通过后进入 `M2-INT`（**全新只读 Codex `gpt-6.3-astra`** 全栈工程正式复审）。**暂不合入 `main`，禁止 `git push`。**

## 2026-12-31 · M2 Step 2 快速复审 `FAIL` 与 `M2-FE-2-R1` 返修派单（待转发）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-Step2-Review` 首轮 **`FAIL`**；`M2-FE-2-R1` **待转发（等待回执）**｜主仓库协调会话
- **复审结果摘要**（复审目标 `de8c30e2415b61af5dfb1ab8919c6634c0ea3716`，差异基准 `51d2f467c2c1264f20466c5a41af612c9ad1b799`）：
  - Step 1 全部 3 项 P2（`M2-S1-P2-1/2/3`）均已彻底收口；
  - 后端（`M2-BE-2`）：**0 缺陷通过**（`pytest` 41/41 通过），无需后端返修；
  - 前端（`M2-FE-2`）：发现 1 P1 + 2 P2 — `M2-S2-P1-1`（复盘切换日期/周期未清草稿且加载中/失败未禁用保存删除）、`M2-S2-P2-1`（仅查最近 30 条导致超限历史空白覆盖风险）、`M2-S2-P2-2`（总览领域分布 `.slice(0, 6)` 丢弃 `transformer_pretrain`/`labram_repro`）。
- **返修派单**：`M2-FE-2-R1` 交由 **Antigravity 前端会话**（`worktrees/frontend` / `dev/frontend`，起点 `9dbcd25a0cabaec37b1a1079c194c604fe53bb65`），要求**强制先红后绿**，仅改 `frontend/**` 与 `docs/handoff/antigravity.md`，使用 `git merge --no-ff <本次main派发完整40位哈希>` 同步。
- **下一步**：`M2-FE-2-R1` 交付集成后，重新执行全新只读 agy 快速复审；`PASS` 后再进入 `M2-INT` 全新只读 Codex（`gpt-6.3-astra`）大环节全栈正式复审。**暂不合入 `main`，禁止 `git push`。**

## 2026-12-31 · `M2-FE-2-R1` 已集成至 `integration`（Step 2 R1 快速复审待转发）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-FE-2-R1` **待快速复审**；`M2-Step2-Review` R1 **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - Step 2 首审结论基准（`integration`）：`714270a23a2bf556ebec5ec53464186f80a5e587`
  - `M2-FE-2-R1`（`dev/frontend`）：交接 `8204dab224857edb9ec539b60e2881b779d64380`（实现 `9b4f0733f62fc3b9f8e50b61e64af5c3ebcdca41`）
  - `integration` 代码合并：`cd9c615f60daf67b10bffe5871b2a61d231d2795`（无冲突、零后端改动）
  - `integration` 复审目标：`52af98943ac8e8995059450ec06d51bad2859558`（记录于 `docs/handoff/review.md`）
- **协调者隔离验证摘要**（不替代独立复审证据）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（13 文件 / 78 passed）；
  - 后端：临时 `WINTER_DATA_DIR` 下 `pytest -v backend/tests --tb=short` 退出码 `0`（41 passed, 1 warning）；
  - 单源 `./scripts/start.sh`（端口 `18100`）4/4 靶向冒烟通过（health+SPA、31 条每日复盘下 `limit=30` 缺旧日期而精确查询命中、`labram_repro` 30 分钟在 8 领域分析中可见、`SIGINT` 退出 `0` 释放端口）。
- **下一步**：等待用户新开**全新独立只读 Antigravity（agy）会话**执行 Step 2 R1 快速复审；`PASS` 后进入 `M2-INT` 全新只读 Codex（`gpt-6.3-astra`）大环节全栈正式复审。**暂不合入 `main`，禁止 `git push`。**

## 2026-12-31 · M2 Step 2 R1 快速复审 `PASS` 与 `M2-INT` 全栈收官复审就绪（待转发 Codex）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-Step2-Review` R1 **`PASS`**；教学内容复核 **`PASS`**；`M2-INT` **待转发（等待回执）**｜主仓库协调会话
- **关键核实哈希**：
  - M1 合入祖先：`9b5791fc6c4121a4a74ac246a4dbb5f526dc96c0`
  - M2 全量业务代码起始基线：`fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`
  - Step 2 R1 通过提交（`integration`）：`52af98943ac8e8995059450ec06d51bad2859558`（`M2-S2-P1-1`/`P2-1`/`P2-2` 全关闭，P0=0/P1=0/P2=0）
  - **`M2-INT` 正式复审目标提交（`integration`）**：`0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`（已记录于 `docs/handoff/review.md`）
- **教学内容复核（协调会话）**：**`PASS`** — `integration:backend/app/data/bci_seed_tree.json` 与 `main:docs/seeds/bci_freshman_gpt_v2.json` 逐字节一致。
- **下一步 / 红线**：由用户新开**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT` 全栈工程正式复审（不可用须暂停汇报，未经确认不得自动切换备选模型）。`PASS` 后整理 M2 四件套待用户人工验收与授权后再合入 `main`。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT` 首审 `FAIL` · 契约澄清与 `M2-BE-R1` / `M2-FE-R1` 派单（待转发 Codex）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-INT` 首审 **`FAIL`**；`M2-BE-R1`、`M2-FE-R1` **待转发（等待回执）**｜主仓库协调会话
- **首审结论摘要**（复审目标 `0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`，精确模型标识由调用方核实）：
  - **`FAIL`**（P0=0，P1=1，P2=5；M1 原 8 项缺陷零回归；M1 五表无损升级、专注并发与三写原子性、超限量导出 v1.1、Markdown/KaTeX 安全与 `.mjs` worker MIME 验证通过）。
  - 6 项缺陷：`M2-INT-P1-001`（PDF 替换提交前删旧导致回滚丢附件）、`M2-INT-P2-001`（PDF 落盘长持 SQLite 写锁）、`M2-INT-P2-002`（Dashboard 基础 `loadData` 缺防乱序）、`M2-INT-P2-003`（周目标与每周复盘缺周一约束）、`M2-INT-P2-004`（极端合法日期 500）、`M2-INT-P2-005`（文献/周目标单值忙碌态跨记录误解锁）。
- **契约澄清（API v1.1）**：在 `docs/API.md` 4.10/4.12 明确周一约束与 `week_start <= 9999-12-20`，在 4.13 明确 `end_date - (days - 1) >= 0001-01-01`（越界返回 `422`）及连续天数遇 `date.min` 安全终止。
- **返修派单（依 D-009 / D-011）**：
  - `M2-BE-R1`（**Codex**，`worktrees/backend` / `dev/backend`，起点 `1737ed118a43e76e1f904cfaaeaed70574138132`）：`P1-001`、`P2-001`、`P2-003`（后端）、`P2-004`，强制先红后绿。
  - `M2-FE-R1`（**Codex**，`worktrees/frontend` / `dev/frontend`，起点 `8204dab224857edb9ec539b60e2881b779d64380`）：`P2-002`、`P2-003`（前端）、`P2-005`，强制先红后绿。
- **下一步 / 红线**：等待用户新开两个独立**可写 Codex 会话**（严禁复用只读审查会话）执行返修；完成后集成至 `worktrees/integration` 并交**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R1`。**暂不合入 `main`，禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT-R1` 重新集成（待全新只读 Codex 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-BE-R1`、`M2-FE-R1` **待正式复审**；`M2-INT-R1` **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - 首审目标 `M2-INT`：`0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`（结论 `bb16d63230ca1f67c63911717b372c7212555f5f`）
  - R1 派发基线：`a68d2c201b9e57ed043e011b2aa38e654366b0c4`
  - `M2-BE-R1`（`dev/backend`）：交接 `b35390b6f76a26c832008dc8bb6dd00ec0e13b4b`（实现 `d6bbc3b442639fa488bf8ab65ce09d4dab7ede61`）
  - `M2-FE-R1`（`dev/frontend`）：交接 `514d9732f03840b7bf29de4c563980cdc918dc49`（实现 `097d75ab49be1968e37eafd067085c8eb362a97c`）
  - `integration` 代码合并：`99d402365233ef52e496a6413430ffaa985b90ca`（无冲突、零越界）
  - `integration` **复审目标 `M2-INT-R1`**：`be18bd547f22d5865aa40d97bbb8dafe9ac89823`（已记录于 `docs/handoff/review.md`）
- **协调者隔离验证摘要**（不替代独立正式复审证据）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（14 文件 / 83 passed）；
  - 后端：临时 `WINTER_DATA_DIR` 下前台 `pytest -v backend/tests --tb=short` 退出码 `0`（60 passed, 1 warning，含 `test_start.py` 4/4）；
  - 单源 `./scripts/start.sh`（端口 `18101`）5/5 靶向冒烟通过（health+SPA、周一约束周二 `422`/周一 `201`/`200`、极端日期 `0001-01-01 d=1` `200`/`d=14` `422`/`9999-12-27` `422`、PDF 上传/替换/下载新字节/删除清磁盘、`SIGINT` 退出 `0` 释放端口）。
- **下一步 / 红线**：等待用户新开**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R1` 正式复审（严禁复用返修或首审会话；不可用暂停汇报，不自动切换模型）。`PASS` 后出具 M2 四件套待用户人工验收与授权。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT-R1` 复审 `FAIL` · `D-012` 旧数据策略与 `M2-BE-R2` / `M2-FE-R2` 派单（待转发 Codex）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-INT-R1` **`FAIL`**（4 项已关，剩 1 P1 + 1 P2）；`M2-BE-R2`、`M2-FE-R2` **待转发（等待回执）**｜主仓库协调会话
- **复审摘要**（目标 `be18bd547f22d5865aa40d97bbb8dafe9ac89823`）：`M2-INT-P2-001`、`P2-002`、`P2-004`、`P2-005` 关闭；M1 原 8 项零回归；正式回归 143/143 全过、首审基线反测 24/24 全败、并发双替换 10/10 通过。仅剩：
  - `M2-INT-P1-001`（P1 · 后端）：ASGI 请求在 `_commit_pdf` 线程执行期间被显式取消时，外层 `except BaseException` 误删已引用新文件致 `404`。
  - `M2-INT-P2-003`（P2 · 前端为主 + 旧数据兼容）：历史列表点击旧版非周一复盘直接 `setWeeklyKey(item.period_key)`，致周切换漂移与 `422`。
- **决策与契约更新**：新增 [DECISIONS.md](../DECISIONS.md) **`D-012`** 并在 `docs/API.md` 4.12 明确旧版非周一历史记录「只读保留、写入严格周一、已存在旧记录允许精准删除 `200`（不存在仍 `422`）、前端隔离只读兼容区」。
- **R2 派单（依 D-009 / D-011 / D-012）**：
  - `M2-BE-R2`（**Codex**，`worktrees/backend` / `dev/backend`，起点 `b35390b6f76a26c832008dc8bb6dd00ec0e13b4b`）：`_commit_pdf` 放入 `anyio.CancelScope(shield=True)` 并独占新文件生命周期 + D-012 精准删除旧非周一复盘，强制先红后绿。
  - `M2-FE-R2`（**Codex**，`worktrees/frontend` / `dev/frontend`，起点 `514d9732f03840b7bf29de4c563980cdc918dc49`）：`weeklyKey` 锁定合法周一及 `0001-01-01`..`9999-12-27` 上下界禁用 + 历史非周一记录只读兼容区（切所属周一不覆盖、支持删除清理），强制先红后绿。
- **下一步 / 红线**：等待用户新开两个独立**可写 Codex 会话**（严禁复用只读审查会话）执行 R2 返修；完成后重新集成并由**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R2`。**暂不合入 `main`，禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT-R2` 重新集成（待全新只读 Codex 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-BE-R2`、`M2-FE-R2` **待正式复审**；`M2-INT-R2` **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - R1 目标 `M2-INT-R1`：`be18bd547f22d5865aa40d97bbb8dafe9ac89823`（结论 `daf8e131781f2cea30423c2f34b2b9a2efadb453`）
  - R2 派发基线（含 `D-012`）：`0e6a6be253219506209967eb0c769d341d062a8c`
  - `M2-BE-R2`（`dev/backend`）：交接 `c6589e7a5fa480a9c4c959e357ade6ae4b60283b`（实现 `033870c97236a11bb103f429ab70c0749e7ba290`）
  - `M2-FE-R2`（`dev/frontend`）：交接 `0f184bedce47421ca4eb2a3d4f9dfdd5c26c4205`（实现 `bdc28e82a383983ec7266aa26276687ecc1202ed`）
  - `integration` 代码合并：`a742bae46de0e962f1ff7b288239682bedf21d35`（无冲突、零越界）
  - `integration` **复审目标 `M2-INT-R2`**：`dbdcbfcecdb8d5fd4f667b76811a2203c34c70f4`（已记录于 `docs/handoff/review.md`）
- **协调者隔离验证摘要**（不替代独立正式复审证据）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（14 文件 / 86 passed）；
  - 后端：临时 `WINTER_DATA_DIR` 下前台 `pytest -v backend/tests --tb=short` 退出码 `0`（64 passed, 1 warning，含 `test_start.py` 4/4 与 R2 4 项）；
  - 单源 `./scripts/start.sh`（端口 `18102`）D-012 冒烟 5/5 通过（`GET` 返回周一+旧周二、`PUT` 周二 `422`、`DELETE` 已存在周二 `200`/重复 `DELETE` `422`、周一完好、`SIGINT` 退出 `0` 释放端口）。
- **下一步 / 红线**：等待用户新开**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R2` 正式复审（严禁复用返修或历史审查会话；不可用暂停汇报，不自动切换模型）。`PASS` 后出具 M2 四件套待用户人工验收与授权。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT-R3` 重新集成（Codex R3 两项 P2 修复，待全新只读 Codex 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-BE-R3`、`M2-FE-R3` **待正式复审**；`M2-INT-R3` **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - R2 目标 `M2-INT-R2`：`dbdcbfcecdb8d5fd4f667b76811a2203c34c70f4`
  - `M2-BE-R3`（`dev/backend`）：`add5175aa6ebbdd5b841fcb853fe4d9bfc43072d`（`M2-INT-P2-006`：`_PdfHandoff` 线程安全所有权交接防排队取消孤立文件）
  - `M2-FE-R3`（`dev/frontend`）：`5da5b3085480cd0a8d5f46818d44aa65e46610fb`（`M2-INT-P2-007`：`historySeqRef` 防旧周复盘删除后过期历史快照回流）
  - `integration` 代码合并：`4e48159c4db2bc9da84861a43d434c98bdd25308`（无冲突、精确 4 文件）
  - `integration` **复审目标 `M2-INT-R3`**：`174a943fc30991b8ef8006702069e76f2fd621e8`（已记录于 `docs/handoff/review.md`）
- **协调者隔离验证摘要**（不替代独立正式复审证据）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（14 文件 / 87 passed）；
  - 后端：临时 `WINTER_DATA_DIR` 下前台 `pytest -v backend/tests --tb=short` 退出码 `0`（65 passed, 1 warning，含 `test_start.py` 4/4 与 `test_r2_cancel_pdf[queued]`）；
  - `ruff` 未在当前 venv/PATH 中找到，协调者未重跑（由 Codex 回执自述通过）。
- **下一步 / 红线**：等待用户新开**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R3` 正式复审（严禁复用返修或历史会话；不可用暂停汇报，不自动切换模型）。`PASS` 后立即出具 M2 四件套待用户人工验收与授权。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT-R3` `CONDITIONAL PASS` · 授权启用备选路径并派发 `M2-FE-R4`

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-INT-R3` **`CONDITIONAL PASS`**（后端全清零，前端仅 2 项 P2）；`M2-FE-R4` **待转发（等待回执）**｜主仓库协调会话
- **复审摘要**（目标 `174a943fc30991b8ef8006702069e76f2fd621e8`）：`M2-INT-P1-001`、`P2-003`、`P2-006`、`P2-007` 全部关闭（原 8 项缺陷全闭环，后端 65/65 零缺陷）；新增 2 项纯前端 P2（无数据库损坏）：`M2-INT-P2-008`（普通周一复盘删除期间切周）与 `M2-INT-P2-009`（新建普通周复盘保存期间切周）。
- **备选路径授权记录**：Codex 额度已耗尽；按协作红线暂停汇报后，用户明确授权启用备选收官方案：由 **Antigravity 前端会话**（`worktrees/frontend` / `dev/frontend`，起点 `5da5b3085480cd0a8d5f46818d44aa65e46610fb`）完成 `M2-FE-R4`，集成后交**全新只读 Antigravity Claude Opus 5.5 会话**执行 `M2-INT-R4` 复审（严禁复用前端开发或协调会话）。
- **下一步 / 红线**：等待用户将 `M2-FE-R4` 转发给 agy 前端会话并回传哈希；`M2-INT-R4` `PASS` 后立即出具 M2 四件套待用户人工验收与授权。**暂不合入 `main`，禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT-R4` 重新集成（待全新只读 Antigravity Claude Opus 5.5 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-FE-R4` **待正式复审**；`M2-INT-R4` **待转发（等待回执）**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - R3 目标 `M2-INT-R3`：`174a943fc30991b8ef8006702069e76f2fd621e8`（结论 `433c0871d1e86ae57376425a44ac45746bc724ec`）
  - `M2-FE-R4`（`dev/frontend`）：交接 `1a7f5dfef5e4dc129ab89d6aad73cc38a3fbf6f4`（实现 `e5d9de5aab85f0071d82bb9d460e8a371a0367bf`）
  - `integration` 代码合并：`0c9495433093b16631757f234398c50dda75feae`（无冲突、零后端改动）
  - `integration` **复审目标 `M2-INT-R4`**：`8fea9979601209bb98e1250fdaaa58754e7261f6`（已记录于 `docs/handoff/review.md`）
- **协调者隔离验证摘要**（不替代独立正式复审证据）：
  - 前端：`npm ci && npm run typecheck && npm run test && npm run build` 退出码 `0`（14 文件 / 89 passed）；
  - 后端：临时 `WINTER_DATA_DIR` 下前台 `pytest -v backend/tests --tb=short` 退出码 `0`（65 passed, 1 warning，含 `test_start.py` 4/4）。
- **下一步 / 红线**：等待用户新开**全新独立只读 Antigravity Claude Opus 5.5 会话**执行 `M2-INT-R4` 正式复审（严禁复用前端开发会话或协调会话）；`PASS` 后立即出具 **M2 四件套**待用户人工验收与授权。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · `M2-INT-R4` `CONDITIONAL PASS` 放行 · 交付 M2 四件套（待用户人工验收与授权）

- **日期 / 状态 / 负责方**：2026-12-31｜**待验收（工程复审 `CONDITIONAL PASS` 放行 + 教学内容复核 `PASS`）**｜主仓库协调会话
- **最终关键哈希**：
  - `integration` 复审代码目标 `M2-INT-R4`：`8fea9979601209bb98e1250fdaaa58754e7261f6`（合并 `0c9495433093b16631757f234398c50dda75feae`）
  - `dev/backend`：`add5175aa6ebbdd5b841fcb853fe4d9bfc43072d`｜`dev/frontend`：`1a7f5dfef5e4dc129ab89d6aad73cc38a3fbf6f4`
  - 教学内容复核（协调会话）：**`PASS`**（`bci_seed_tree.json` 与 `docs/seeds/bci_freshman_gpt_v2.json` 逐字节一致）
- **最终工程复审结果**：
  - 全量自动化回归 **154/154 通过**（前端 14 文件 / 89 passed + 后端 `pytest` 65 passed 含 `test_start.py` 4 项）；
  - `M2-INT-P1-001`、`P2-001..009` 共 10 项与 M1 原 8 项均已闭环无回归；
  - 1 项非阻断 P2 留待 M3 收口：`M2-INT-R4-P2-001`（保存周复盘期间「周→日→周」快速往返时历史列表暂缺其他周，不丢数据、刷新恢复）。
- **停止条件**：已向用户交付 M2 四件套（测试报告、已知问题、启动方式、人工验收清单）。**未经用户人工验收与明确授权，不得将 `integration` 合入 `main`，不得推送远程，暂不启动 M3。**

## 2027-01-01 · 派发 `M2-FE-UX1`（科研知识树「通俗学习路线图」可视化重做）

- **日期 / 状态 / 负责方**：2027-01-01｜**待转发（等待回执）**｜Antigravity 前端（`worktrees/frontend` / `dev/frontend`）
- **需求来源**：用户在 M2 人工验收体验期间反馈原知识树 DAG 图谱过于复杂，希望改用更通俗易懂的图表形式展示。
- **范围与边界**：纯前端体验优化（`frontend/**` 与 `docs/handoff/antigravity.md`），零后端/数据库/共享接口变更（维持 `API v1.1`），不引入新第三方图表库；起点提交 `1a7f5dfef5e4dc129ab89d6aad73cc38a3fbf6f4`。
- **重做要点**：4 阶段闯关式学习路线图（内置 8 领域映射 + 自定义导入领域通用降级）、自然滚动免缩放拖拽、「只看寒假主线」一键开关与绿色「可开始」徽章、告别 47 条交叉连线改为按需聚焦高亮直接前置/后续并支持关系条跳转、默认路线图视图 + 保留列表视图与 `NodeDetailDrawer` 10 项教学详情体验、iPad Chrome 触控热区 ≥ `44×44px`。
- **后续流程**：前端交付回执 → 协调会话集成至 `worktrees/integration` → 全新只读 Antigravity（agy）会话快速复审 → 提交用户继续 M2 人工验收与合入授权。**严禁 `git push`，暂不进入 M3。**

## 2027-01-01 · 集成 `M2-FE-UX1`（待全新只读 agy 快速复审）

- **日期 / 状态 / 负责方**：2027-01-01｜**待审查（已集成，待全新只读 agy 快速复审）**｜主仓库协调会话
- **关键哈希**：
  - `integration` 对比基线：`b79e529158e2bf2d4b9cfdf5d2b11d3c1057694f`
  - `dev/frontend` 交付交接：`6d3d328f162a89bc21283e6da9042f534576b92d`（实现 `514560e1cee1610b34bb4e3f47a2adee5682c001`）
  - `integration` 合并目标：`6dc0b358823991358c7227b24b61e8930f46fb8c`（无冲突合并，已核验基线为祖先）
- **改动范围**：仅 4 个文件（`TreeGraphView.tsx`、`KnowledgeTreePage.tsx`、`knowledgeTree.test.tsx`、`docs/handoff/antigravity.md`），零后端/数据库/契约变动。
- **协调者烟雾核验**（不替代独立只读复审证据）：
  - 在 `worktrees/integration/frontend` 执行 `npm run typecheck && npm run test && npm run build`，退出码 `0`（14 文件 / 94 passed，`✓ built in 2.23s`，保留既有 >500 kB chunk 提示）。
  - 核验 `worktrees/integration` 工作区干净，未推送远端。
- **下一步**：新开**全新独立只读 Antigravity（agy）会话**快速复审 `6dc0b358823991358c7227b24b61e8930f46fb8c`（对比 `b79e529158e2bf2d4b9cfdf5d2b11d3c1057694f`）；通过后继续 M2 人工体验验收与授权。**严禁 `git push`，暂不进入 M3。**

## 2027-01-01 · `M2-FE-UX1` 快速复审结论 · `CONDITIONAL PASS`

- **日期 / 状态 / 负责方**：2027-01-01｜**待验收（快速复审 `CONDITIONAL PASS`：P0=0 / P1=0 / P2=3）**｜主仓库协调会话 + 全新独立只读 Antigravity（agy）复审会话
- **复审目标 / 基线**：`6dc0b358823991358c7227b24b61e8930f46fb8c`（基线 `b79e529158e2bf2d4b9cfdf5d2b11d3c1057694f`）
- **实测结果**：隔离 `/tmp` 副本 `typecheck` 退出码 `0`、Vitest `14 files / 94 passed`（含 `knowledgeTree.test.tsx` `20/20`）、`vite build` 退出码 `0`、安全扫描零命中；审查前后原工作区干净。
- **3 项非阻断 P2**：`M2-UX1-P2-1`（筛选隐藏聚焦节点后清除筛选复活旧聚焦态，已动态复现）、`M2-UX1-P2-2`（`Layout.tsx:61` `overflow-x-hidden` 导致关系条无法吸顶，且 `<lg` 恢复后需防顶栏遮挡）、`M2-UX1-P2-3`（关系条双列 Grid 缺 `min-w-0`、跳转按钮补 `min-w-[44px]`）。
- **结论记录**：已写入 `integration:docs/handoff/review.md`。
- **下一步**：等待用户选择——① 先启动体验新版「学习路线图」，满意后将 3 项小 P2 留待 M3 收口并继续 M2 验收合入；② 顺手派 `M2-FE-UX1-R1` 一次性修完 3 项 P2 后再体验。**严禁 `git push`，暂不进入 M3。**

## 2027-01-01 · 派发 `M2-FE-UX1-R1`（一次性收口 `M2-UX1-P2-1/2/3`）

- **日期 / 状态 / 负责方**：2027-01-01｜**待转发（等待回执）**｜Antigravity 前端（`worktrees/frontend` / `dev/frontend`）
- **需求来源**：用户决定一次性修复 `M2-FE-UX1` 快速复审指出的 3 项小 P2。
- **范围与起点**：仅限 `frontend/**` 与 `docs/handoff/antigravity.md`（零后端/接口改动，API v1.1 不变），起点 `6d3d328f162a89bc21283e6da9042f534576b92d`。
- **修复要点**：① `TreeGraphView.tsx` 补 `useEffect` 在 `!nodeMap.has(focusedNodeId)` 时清空聚焦态防复活；② `Layout.tsx:61` `overflow-x-hidden` → `overflow-x-clip` 且关系条仅桌面端吸顶（`lg:sticky lg:top-2 z-20`）防 iPad 竖屏顶栏遮挡；③ 关系条双列 Grid 补 `min-w-0`、跳转按钮补 `min-w-[44px]`。
- **流程**：前端先红后绿提交交付 → 协调会话集成至 `worktrees/integration` → 全新只读 agy 快速复审 → 启动体验与 M2 验收合入。**严禁 `git push`，暂不进入 M3。**

## 2027-01-01 · 集成 `M2-FE-UX1-R1`（待全新只读 agy 快速复审）

- **日期 / 状态 / 负责方**：2027-01-01｜**待审查（已集成，待全新只读 agy 快速复审）**｜主仓库协调会话
- **关键哈希**：
  - `integration` 对比基线：`efe1b3759e1ee8aaafd79e500ced6e0da5cd5930`（代码对比基线 `6dc0b358823991358c7227b24b61e8930f46fb8c`）
  - `dev/frontend` 交付交接：`1521efbe44dc6e3864305d16d8e8014d54bee910`（实现 `4409ae8005a38b2542709bf5d256581c76e05d36`，派发合并 `adc595711fb053fd6f0784c9da56bc6bb2e57c81`）
  - `integration` 合并目标：`390a6642c1bf748ce20bcc69e08d49de5fec79b3`（无冲突合并，已核验基线为祖先）
- **改动范围**：仅 4 个文件（`TreeGraphView.tsx`、`Layout.tsx`、`knowledgeTree.test.tsx`、`docs/handoff/antigravity.md`），零后端/数据库/接口变动。
- **协调者烟雾核验**（不替代独立只读复审证据）：
  - 在 `worktrees/integration/frontend` 执行 `npm run typecheck && npm run test && npm run build`，退出码 `0`（14 文件 / `96 passed`，`✓ built in 2.10s`，保留既有 >500 kB chunk 提示）。
  - `worktrees/integration` 工作区干净，未推送远端。
- **下一步**：新开**全新独立只读 Antigravity（agy）会话**快速复审 `390a6642c1bf748ce20bcc69e08d49de5fec79b3`（对比 `6dc0b358823991358c7227b24b61e8930f46fb8c`），通过后体验新版路线图并完成 M2 验收合入。**严禁 `git push`，暂不进入 M3。**

## 2027-01-01 · `M2-FE-UX1-R1` 快速复审 `CONDITIONAL PASS` · 协作路线升级为 `D-013`

- **日期 / 状态 / 负责方**：2027-01-01｜**待验收（`M2-FE-UX1-R1` `CONDITIONAL PASS`：P0=0 / P1=0 / P2=1 非阻断）**｜主仓库协调会话（Antigravity Gemini Neon）
- **复审结果记录**：已写入 `integration:docs/handoff/review.md`（目标 `390a6642c1bf748ce20bcc69e08d49de5fec79b3`；隔离 `typecheck` 0、Vitest `14 files / 96 passed`、`vite build` 0、安全扫描零命中、基线 `6dc0b35` 反测 2/2 精准失败）。`M2-UX1-P2-1` 与 `P2-3` 闭环，`P2-2` 遗留 1 项 1 行非阻断 P2：`M2-UX1-R1-P2-1`（`frontend/src/index.css:6-8` `html, body { overflow-x: hidden; }` → `overflow-x: clip;`）。
- **协作路线升级（`D-013`）**：按用户最新指定同步更新 `AGENTS.md`、`README.md`、`docs/handoff/README.md`、`docs/DECISIONS.md`、`docs/TASKS.md`——**Antigravity Gemini Neon** 负责整体规划与统筹；**Codex（`gpt-6.2-sol`）** 负责前后端代码编写及小环节独立只读复审；**Codex（`gpt-6.3-astra`）** 负责大环节独立只读审查及大审查后的代码修改。
- **下一步**：等待用户决定——① 直接启动体验新版路线图（`index.css` 1 行留待 M3）；② 按 `D-013` 派 Codex（`gpt-6.2-sol`）顺手修完 `index.css:8`；③ 验收通过后授权合入 `main` 并启动 M3。**严禁 `git push`。**

## 2027-01-01 · 按 `D-013` 派发 `M2-FE-UX1-R2`（Codex `gpt-6.2-sol` 修复 `index.css:8`）

- **日期 / 状态 / 负责方**：2027-01-01｜**待转发（等待回执）**｜Codex（`gpt-6.2-sol`，`worktrees/frontend` / `dev/frontend`，依 `D-013`）
- **需求来源**：用户确认先顺手修掉 `M2-UX1-R1-P2-1`。
- **范围与起点**：仅限 `frontend/**` 与 `docs/handoff/antigravity.md`（零后端/接口改动，API v1.1 不变），起点 `1521efbe44dc6e3864305d16d8e8014d54bee910`。
- **修复内容**：`frontend/src/index.css:8` `overflow-x: hidden;` → `overflow-x: clip;` 并补先红后绿回归断言。
- **后续流程**：Codex（`gpt-6.2-sol`）交付 → 协调会话集成至 `worktrees/integration` → 全新只读 Codex（`gpt-6.2-sol`）快速复审 → 启动体验新版路线图与 M2 验收合入。**严禁 `git push`，暂不进入 M3。**

## 2027-01-01 · 协调交接及 UX1-R2

用户授权当前 Codex 接替 Antigravity 负责后续集成与协调，开发和审查分配给独立会话，沿用 D-013 模型与隔离要求。M2 等用户人工验收。R2 集成 13b42d8，独立快速复审通过，另派 R3 处理根目录测试 ENOENT。

## 2027-01-01 · M2 等待用户人工验收

集成 c2c5635ff1be2ec0c6262c4a5e69bc532b4bd38c，独立复审记录 integration a5b393b。R2、R3 通过，协调回归 97+65 全过，构建与 Chrome 双尺寸滚动检查通过。M2-INT-R4-P2-001 按 R4 裁定留至 M3，Safari、iPad 真机及个人旧库迁移未验证。

在 integration 执行 `WINTER_HOST=127.0.0.1 WINTER_PORT=8000 WINTER_DATA_DIR="$HOME/.local/share/winter-os/m2-acceptance" ./scripts/start.sh` 可重启已停止的验收服务。当前用户服务 winter-m2-acceptance，入口 http://127.0.0.1:8000/tree 。验收覆盖路线图与吸顶、笔记公式、文献 PDF、目标与任务、专注及统计、日周复盘和导出。等待用户体验与合入授权。

## 2027-01-01 · M2 人工验收通过

用户确认当前版本并授权合入 main 和推送 GitHub main。集成基线 27fdce84501ddf99ca768f3271cbe2cb64e981ad。UX3、UX4、UX5 独立快速复审均通过。UX5 前端 97 项通过，生产构建通过，六类表单在两种视口下均居中且无横向溢出。M2-INT-R4-P2-001 留至 M3。

## M3 派单与验收依据

用户已验收 M2，基线 569977d。派单 7f87c36。前端补充 PRD 第三阶段模块联动，任务可带入专注，记录可定位任务，活动计时优先。后端按 API v1.1 增量处理 ZIP。验收检查如下。

- 从旧版创建含任务和附件的临时库，升级后核对计数和附件，验证归档、拒绝破损包、预览和确认恢复、回退副本。
- 在平板尺寸打开主要页面，验证导航、触控、PDF 缩放翻页。记录首屏指标与溢出情况。
- 通过既有 Tailscale Serve 验证 HTTPS、SPA、API 及附件读取。将主机回环验证与远端设备体验分开记录。
- 从任务开始专注，保存时长并定位原任务。保存周复盘期间切换至日再回到周，核对历史完整性。

## M3 待人工验收

基线 569977d，验收代码 f9a4d60，审查交接 5c747f2。前端 102/102，后端 71/71，构建通过。浏览器隔离样本库验证新增文献后取消保留、恢复后消失，PDF 翻页及分块异常刷新成功。Tailscale Serve 本机 HTTPS 路由、健康、下载与同源校验通过。教学种子与 M2 相同，8 领域 32 节点均有教学介绍、练习、资源与掌握标准。

在 integration 用 WINTER_DATA_DIR="$HOME/.local/share/winter-os/m3-acceptance" ./scripts/start.sh --build 启动，当前用户服务 winter-m3-acceptance 端口 8000。验收任务到专注及学习记录回跳、周复盘历史、触屏 PDF、ZIP 下载校验及覆盖恢复。实体 iPad、远端设备、真实掉电及满体积待验。等待用户验收与合入授权。

## 2027-01-02 · M3 人工验收通过

用户确认 M3 验收完成并授权合并至 main、推送 GitHub。集成 d1b7129 相对验收代码 f9a4d60 仅追加看板、协调交接和复审记录。前后端及集成分支均可快进至合并后的基线。

## 2027-01-02 · V1-FE-PDF-1 验收通过

用户已验收 84669ab 的 PDF 双指缩放，授权保留合并历史并推送 GitHub main。独立只读复审通过。Chrome 触控模拟 100% → 250% → 66%，网页缩放保持 1，无误翻页。前端 109 项通过，构建通过。
