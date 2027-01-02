# 任务看板

**M3 已完成人工验收并合入 main**。用户于 2027-01-02 确认验收并授权推送。验收代码 f9a4d60，集成 d1b7129，独立复审记录 5c747f2，173 项测试通过。

| 任务 | 范围 | 状态 |
|---|---|---|
| M3-BE | dev/backend 独立 Codex 后端，backend/**、后端交接。完整备份校验恢复、异常回滚与并发保护、性能及回归测试 | 已完成 |
| M3-FE | dev/frontend 独立 Codex 前端，frontend/**、前端交接。数据管理备份校验与明确确认恢复、iPad 触控与 PDF 手势、性能优化、R4 周复盘历史 P2、回归测试和构建 | 已完成 |
| M3-INT | 协调者集成、性能及私网验证、独立小审与全栈复审、验收交付 | 已完成 |

由 Codex 主仓库协调会话按 D-014 在 `main` 维护。**Muse 试运行期（OPS-004 已确认，合入 `main` 后生效）**：Codex 保留整体规划、核心架构决策、接口契约、任务派发、集成与大环节审查；**Muse** 在独立工作区及独立分支负责小规模前后端开发、Bug 修复、测试编写、文档维护与小环节独立复审，开发与审查使用相互独立的会话。Muse 严守 PRD、ARCHITECTURE、API 契约及业务不变量，不得擅自修改核心架构、数据库 Schema、API 契约或扩大任务范围，不得删除测试、降低断言标准或绕过类型检查；每项任务须提供变更摘要、测试结果、风险说明及遗留问题；禁止直接推送 `main`、强制推送或未经批准合并 PR，所有仓库写入仍需用户授权；复杂问题优先由 Muse 自行定位和修复，不默认要求 Codex 接手。大环节（里程碑收官）全栈审查与最终复审仍由**全新只读 Codex（`gpt-6.3-astra`）会话**负责，普通实现缺陷优先由 Muse 返修，架构性缺陷、高风险或 Muse 无法解决的问题才交 Codex 修改，再经用户人工体验验收。云端独立克隆领取任务前先 `git fetch origin` 并以 `origin/main` 或派发 SHA 读取看板与契约，与本机 Worktree 按任务基线 SHA、交付 SHA、PR 交接；小环节审查目标为 PR Head SHA、大环节为集成提交 SHA，面向 `main` 的 PR 先在隔离集成环境验证候选合并结果并通过全量回归及必要审查后经用户授权合入，目标分支变化时重新验证；`scripts/start.sh` 仅派单明确授权时可改；前端交接文件改为 `docs/handoff/frontend.md`。试运行满一周或完成五个实际开发任务后统计首次验收通过率、返工次数、缺陷数量、Codex 介入次数和额度消耗，由用户决定是否扩大权限。D-013、D-014 为历史决策记录，角色归属以 D-015 与用户审核通过后的 [AGENTS.md](../AGENTS.md) 为准。

| ID | 事项 | 状态 | 责任方 | 契约 / 验收依据 |
|---|---|---|---|---|
| OPS-001 | 建立双客户端交接规范及工作区 | 已完成 | Codex | 四个分支与工作区可读，交接文档齐全 |
| OPS-002 | 调整协作分工：Claude 统筹，Codex 后端及默认审查，Antigravity 前端 | 已完成 | Claude | AGENTS.md、README、交接流程与 D-002 一致 |
| OPS-003 | 明确各角色模型分工：Neon/Opus 5.5 统筹，Codex 后端，agy 前端，默认 Codex gpt-6.3-astra / 备选 agy Opus 5.5 审查 | 已完成 | 协调会话 | AGENTS.md、README、交接流程与 D-003 一致 |
| OPS-004 | Muse 试运行角色调整：Muse 接管小环节开发与独立复审，Codex 保留核心架构决策及大环节审查 | 已完成 | Muse 拟定，用户审核 | AGENTS.md、README、本看板、交接流程、DECISIONS D-015、PRD、ARCHITECTURE 一致；前端交接文件改名 frontend.md 且历史记录保留 |
| M1-BE | M1 后端、SQLite 迁移、BCI 初始知识树种子、一键启动脚本与测试 | 已完成（已合入 `main` `9b5791f`） | Codex（`dev/backend`） | API v1.0，交接 `c25eb81`（实现 `6a751d6`），经 R3 复审 PASS 后合入 `main` |
| M1-FE | M1 前端、知识树 DAG/列表视图、每日任务、学习记录、导入导出与测试 | 已完成（已合入 `main` `9b5791f`） | Antigravity 前端（`dev/frontend`） | API v1.0，交接 `9c3b483`（实现 `a614282`），经 R3 复审 PASS 后合入 `main` |
| M1-INT | M1 首轮集成与独立 Codex 工程审查（R0） | 已完成（R0 FAIL，后续已在 R3 闭环） | 协调会话 + 独立 Codex 工程审查 | 目标 R0 `1216ddd708403157798037d1af64ed93d92f9948`；全部 7 项缺陷已闭环 |
| M1-BE-R1 | M1 后端返修：PATCH 语义验证、`--dev` 端口导出、教学前置拆分 | 已完成（已合入 `main` `9b5791f`） | Codex（`dev/backend`） | API v1.0；交接 `0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`（实现 `65295cfd0dbfc1f01d80fd1af8d8b5ae1c910915`） |
| M1-FE-R1 | M1 前端返修：局部 PATCH、筛选刷新、截断显示、代理、触控热区、防乱序 | 已完成（已合入 `main` `9b5791f`） | Antigravity 前端（`dev/frontend`） | API v1.0；交接 `96afd422d9ca3d7394c826bce8c800a3b677147c`（实现 `e63de1829043365385a791032519bbf85cd22d0f`） |
| M1-INT-R1 | M1 R1 重新集成、隔离回归验证与独立 Codex 只读复审 | 已完成（R1 FAIL，后续已在 R3 闭环） | 协调会话 + 独立 Codex 工程复审 | 目标 R1 `ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09` |
| M1-FE-R2 | M1 小范围前端 R2 返修：多行条目快照对比、写后刷新最新条件与错误提示分离 | 已完成（已合入 `main` `9b5791f`） | Codex（`worktrees/frontend` / `dev/frontend`） | API v1.0；最终交接 `42325bfbe7282761dc9680abae9014ebe80cc0db` |
| M1-INT-R2 | M1 R2 重新集成、回归验证与全新只读 Codex 独立复审 | 已完成（R2 CONDITIONAL PASS，新增 P2 已在 R3 闭环） | 协调会话 + 独立 Codex 工程复审 | 目标 R2 `1be71bf5850ebc04d17e3074f4764e501b9524ae` |
| M1-FE-R3 | M1 小范围前端 R3 返修：详情抽屉跨节点异步竞态（`M1-P2-005`） | 已完成（已合入 `main` `9b5791f`） | Codex（`worktrees/frontend` / `dev/frontend`，依 D-009 大环节收口规则） | API v1.0；交接 `1b93881914c67e89e3d3cd5a148cbbd3b9c7ff28`（实现 `4d0ef7e7778e31f134bdc08bcfb5f785fd286321`） |
| M1-INT-R3 | M1 R3 重新集成、回归验证与全新只读 Codex 正式复审 | 已完成（已合入 `main` `9b5791f`） | 协调会话 + 独立 Codex（`gpt-6.3-astra`）工程复审 | 复审目标 `R3 = e715999f8e4cc0af5fc36b36ffb52632fa1ba525`；结论 `dec42c111a3eacbbda5218f972f483617cde3e1b`（`PASS`）；用户已验收 |
| M2-BE-1 | M2 Step 1 后端：`0002` 增量迁移、升级内置大一 GPT 种子、节点笔记 API、文献与 PDF API | 已完成（Step 1 快速复审 PASS，待 M2 收官合入 `main`） | Antigravity 后端（`worktrees/backend` / `dev/backend`） | API v1.1（Step 1）；交接 `de927347c32316facfb64bb894c9e9b526273379`（实现 `64ad2b08fda9406a646a6852cc82657cb01e6061`） |
| M2-FE-1 | M2 Step 1 前端：Markdown+KaTeX 节点笔记、文献库与 PDF.js 预览、2 项抽屉回归补测 | 已完成（Step 1 快速复审 PASS，待 M2 收官合入 `main`） | Antigravity 前端（`worktrees/frontend` / `dev/frontend`） | API v1.1（Step 1）；交接 `e4670f459fae6bbf94a2e38f38653f7c159b4a0f`（实现 `a2f0c7ab348a751db947a337303ab0bbbde73b09`） |
| M2-BE-2 | M2 Step 2 后端：每周目标、专注计时、复盘、学习统计、导出 v1.1 + 收口 `M2-S1-P2-3` | 已完成（Step 2 快速复审 PASS，待 `M2-INT` 收官复审） | Antigravity 后端（`worktrees/backend` / `dev/backend`） | API v1.1（Step 2）；交接 `1737ed118a43e76e1f904cfaaeaed70574138132`（实现 `41d15cf27fe32732161a30cc796e465e5367fe33`） |
| M2-FE-2 | M2 Step 2 前端：专注计时、计划与复盘、总览 SVG 统计图、导出 v1.1 提示 + 收口 `M2-S1-P2-1/2` | 已完成（R1 返修后快速复审 PASS，待 `M2-INT` 收官复审） | Antigravity 前端（`worktrees/frontend` / `dev/frontend`） | API v1.1（Step 2）；交接 `9dbcd25a0cabaec37b1a1079c194c604fe53bb65`（实现 `8dee515163be3287bdad9271712a81ce3cdfa260`） |
| M2-FE-2-R1 | M2 Step 2 前端返修：修复 `M2-S2-P1-1`（复盘切换串稿/误写误删）、`M2-S2-P2-1`（>30 条历史精确查询）、`M2-S2-P2-2`（总览展示全部 8 领域） | 已完成（Step 2 R1 快速复审 PASS，待 `M2-INT` 收官复审） | Antigravity 前端（`worktrees/frontend` / `dev/frontend`） | API v1.1；交接 `8204dab224857edb9ec539b60e2881b779d64380`（实现 `9b4f0733f62fc3b9f8e50b61e64af5c3ebcdca41`） |
| M2-INT | M2 大环节集成与全新只读 Codex（`gpt-6.3-astra`）全栈工程复审 | 首审未通过（`FAIL`：0 P0 / 1 P1 / 5 P2，转 R1 返修） | 协调会话 + 独立 Codex（`gpt-6.3-astra`） | 复审目标 `0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`；M1 原 8 项零回归 |
| M2-BE-R1 | M2 收官后端返修：`M2-INT-P1-001`、`P2-001`、`P2-003`（后端）、`P2-004` | 已完成（M2 已验收） | Codex（`worktrees/backend` / `dev/backend`，依 D-009/D-011） | API v1.1；交接 `b35390b6f76a26c832008dc8bb6dd00ec0e13b4b`（实现 `d6bbc3b442639fa488bf8ab65ce09d4dab7ede61`） |
| M2-FE-R1 | M2 收官前端返修：`M2-INT-P2-002`、`P2-003`（前端）、`P2-005` | 已完成（M2 已验收） | Codex（`worktrees/frontend` / `dev/frontend`，依 D-009/D-011） | API v1.1；交接 `514d9732f03840b7bf29de4c563980cdc918dc49`（实现 `097d75ab49be1968e37eafd067085c8eb362a97c`） |
| M2-INT-R1 | M2 R1 重新集成与全新只读 Codex（`gpt-6.3-astra`）正式复审 | 复审未通过（`FAIL`：0 P0 / 1 P1 / 1 P2，转 R2 返修） | 协调会话 + 独立 Codex（`gpt-6.3-astra`） | 复审目标 `be18bd547f22d5865aa40d97bbb8dafe9ac89823`；原 6 项关闭 4 项 |
| M2-BE-R2 | M2 收官后端 R2：`M2-INT-P1-001`（取消上传防失联）+ `M2-INT-P2-003`（D-012 旧周复盘精准删除） | 已完成（M2 已验收） | Codex（`worktrees/backend` / `dev/backend`，依 D-009/D-011/D-012） | API v1.1（D-012）；交接 `c6589e7a5fa480a9c4c959e357ade6ae4b60283b`（实现 `033870c97236a11bb103f429ab70c0749e7ba290`） |
| M2-FE-R2 | M2 收官前端 R2：`M2-INT-P2-003`（历史非周一复盘只读兼容条 + 最小/最大周一边界） | 已完成（M2 已验收） | Codex（`worktrees/frontend` / `dev/frontend`，依 D-009/D-011/D-012） | API v1.1（D-012）；交接 `0f184bedce47421ca4eb2a3d4f9dfdd5c26c4205`（实现 `bdc28e82a383983ec7266aa26276687ecc1202ed`） |
| M2-INT-R2 | M2 R2 重新集成与全新只读 Codex（`gpt-6.3-astra`）正式复审 | 已发现 2 项新 P2，转 `M2-INT-R3` 复审 | 协调会话 + 独立 Codex（`gpt-6.3-astra`） | R2 目标 `dbdcbfcecdb8d5fd4f667b76811a2203c34c70f4`；Codex 已修复 `P2-006`/`P2-007` 未自签 PASS |
| M2-BE-R3 | M2 后端 R3：`M2-INT-P2-006`（`_PdfHandoff` 线程安全所有权交接防排队取消孤立文件） | 已完成（M2 已验收） | Codex（`worktrees/backend` / `dev/backend`） | 提交 `add5175aa6ebbdd5b841fcb853fe4d9bfc43072d`（2 文件） |
| M2-FE-R3 | M2 前端 R3：`M2-INT-P2-007`（`historySeqRef` 防旧周复盘删除后过期历史快照回流） | 已完成（M2 已验收） | Codex（`worktrees/frontend` / `dev/frontend`） | 提交 `5da5b3085480cd0a8d5f46818d44aa65e46610fb`（2 文件） |
| M2-INT-R3 | M2 R3 重新集成与全新只读 Codex（`gpt-6.3-astra`）正式复审 | 有条件通过（`CONDITIONAL PASS`：0 P0 / 0 P1 / 2 P2，后端全清零，转 `M2-FE-R4`） | 协调会话 + 独立 Codex（`gpt-6.3-astra`） | 复审目标 `174a943fc30991b8ef8006702069e76f2fd621e8`；原 8 项全部闭环 |
| M2-FE-R4 | M2 前端 R4 收官返修：`M2-INT-P2-008`（普通复盘删除期间切周）+ `M2-INT-P2-009`（新建复盘保存期间切周） | 已完成（M2 已验收） | Antigravity 前端（`worktrees/frontend` / `dev/frontend`，用户授权备选路径） | API v1.1；交接 `1a7f5dfef5e4dc129ab89d6aad73cc38a3fbf6f4`（实现 `e5d9de5aab85f0071d82bb9d460e8a371a0367bf`） |
| M2-INT-R4 | M2 R4 集成与全新只读 Antigravity Claude Opus 5.5 正式复审 | 已完成（M2 已验收） | 协调会话 + 全新只读 agy Claude Opus 5.5（用户明确授权备选审查模型） | 复审目标 `8fea9979601209bb98e1250fdaaa58754e7261f6`；已出具 M2 四件套待用户人工验收 |
| M2-FE-UX1 | 科研知识树「通俗学习路线图」可视化重做（阶段闯关地图 + 寒假主线聚焦 + 按需高亮前后置，取代 47 线蜘蛛网画布） | 已完成（M2 已验收） | Antigravity 前端（`worktrees/frontend` / `dev/frontend`） | API v1.1（零后端/接口改动）；交接 `6d3d328f162a89bc21283e6da9042f534576b92d`（实现 `514560e1cee1610b34bb4e3f47a2adee5682c001`）；集成目标 `6dc0b358823991358c7227b24b61e8930f46fb8c`；94/94 通过 |
| M2-FE-UX1-R1 | `M2-FE-UX1` 3 项小 P2 收口：聚焦态防幽灵复活、恢复桌面端吸顶且防 iPad 顶栏遮挡、关系条 Grid `min-w-0` 与 `min-w-[44px]` | 已完成（M2 已验收） | Antigravity 前端（`worktrees/frontend` / `dev/frontend`） | API v1.1（零后端改动）；交接 `1521efbe44dc6e3864305d16d8e8014d54bee910`（实现 `4409ae8005a38b2542709bf5d256581c76e05d36`）；集成目标 `390a6642c1bf748ce20bcc69e08d49de5fec79b3`；96/96 通过 |
| M2-FE-UX1-R2 | 收口 `M2-UX1-R1-P2-1`：`frontend/src/index.css:8` `overflow-x: hidden` 改为 `overflow-x: clip` 恢复真实浏览器 `position: sticky` | 复审通过（13b42d8） | Codex（`gpt-6.2-sol`，`worktrees/frontend` / `dev/frontend`，依 D-013） | API v1.1（零后端改动）；先红后绿补测；Vitest + typecheck + build + 安全扫描 |
| M2-FE-UX1-R3 | 修复测试路径依赖 | 已完成（M2 已验收） | Codex 前端 | 见下方派单 |
| M2-FE-UX2 | 知识树节点详情居中 | 已完成（M2 已验收） | 独立 Codex 前端 gpt-6.2-sol | 基于 dev/frontend 60a4292 合并本次 main 派单。API v1.1。仅改 frontend/src 下节点详情与相关测试、docs/handoff/antigravity.md。桌面按用户参考图居中，宽约 68vw、高约 72dvh，平板和小屏自适应。保留内部滚动、关闭及嵌套操作。类型检查、测试、构建及 diff 检查，分提交实现和交接。 |
| M2-FE-UX2-R1 | 清除父层间距导致弹窗下偏 10px | 已完成（M2 已验收） | Codex 前端 | 基于 be5da36 合并本次 main，限节点详情组件、相关测试、前端交接，API v1.1。四尺寸双轴居中，类型检查、测试及构建。 |
| M2-FE-UX3 | 节点详情紧凑排版 | 已完成（M2 已验收） | Codex 前端 | 从 9f6f94b 合并本次 main 派单，限节点详情、相关测试和前端交接，API v1.1。桌面短项并排减少空白与滚动，小屏适配，类型测试构建。 |
| M2-FE-UX4 | 详情按内容混排 | 已完成（M2 已验收） | 前端 Codex | a1a5110 合并本次 main，API v1.1，仅 NodeDetailDrawer.tsx 及前端交接。概念、依赖、笔记、文献整行，动机与科研联系、内容与资源、实践与自测、任务与记录分别成对，小屏单列。测试、构建。 |
| M2-FE-UX5 | 其他页面弹窗居中混排 | 已完成（M2 已验收） | Codex 前端 | cfd2998 合并本次 main，限 frontend/src 各 FormModal、FocusPage、相关弹窗和前端交接。API v1.1。检查全部类似详情和表单，校正居中和滚动，按功能配对，窄屏单列，长表单加宽。测试构建。 |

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
| M1-P1-001 | P1 | 前端主责 / 后端配合（R2 返修由 Codex 完成） | `NodeFormModal.tsx:96,120-129,235-250`、`TaskFormModal.tsx:104-114` | 已解决（R2 正式复审确认） | 初始文本快照、局部 PATCH、零请求、显式零值及空关联均通过验证；`formPatchDiff.test.tsx` 在 R1 失败 3 项、R2 全通过 |
| M1-P1-002 | P1 | 前端 | `TasksPage.tsx:130-160` | 已解决（R1 独立复审确认） | 普通完成、取消完成、最后一条退出筛选和提醒测试通过；交叉延迟操作见 `M1-P2-004` |
| M1-P1-003 | P1 | 前端 | `StudyLogsPage.tsx:25,56-77,179-205` | 已解决（R1 独立复审确认） | 显示条数与全部匹配分钟分开，达到上限时正确提示 |
| M1-P2-001 | P2 | 前端主责 / 后端配合 | `scripts/start.sh:40-43`、`frontend/vite.config.ts:8-20` | 已解决（R1 独立复审确认） | 默认及自定义端口配置、启动夹具测试通过 |
| M1-P2-002 | P2 | 前端 | `TasksPage.tsx:241,249,452,481,500,510,521,535,547,556` | 已解决（R1 独立复审确认） | 核心操作声明最小 `44×44`，组件断言通过，真机待验 |
| M1-P2-003 | P2 | 协调者定方案 / 后端改 | `backend/app/data/bci_seed_tree.json:215-216,487-488` | 已解决（R1 独立复审确认；教学复核 PASS） | 纸笔必做与编程选做分开，明确工具前置；种子测试在 R0 失败、R1 通过 |
| M1-P2-004 | P2 | 前端（R2 返修由 Codex 完成） | `TasksPage.tsx:79-125,166-195,368-375`、`StudyLogsPage.tsx:55-105,126-134,309-316`、`KnowledgeTreePage.tsx:99-177,448-510` | 已解决（R2 正式复审确认） | 最新筛选重查、逆序响应防护和读写错误分离均通过原范围复核，独立双请求并发错误 6/6 全通过 |
| M1-P2-005 | P2 | 前端（大环节收口由 Codex 在 `dev/frontend` 修复，依 D-009） | `NodeDetailDrawer.tsx:77`、`KnowledgeTreePage.tsx:440`、`knowledgeTree.test.tsx:214` | 已解决（R3 正式复审确认） | R2→R3 新增 6 项在 R2 全败/R3 全过；独立补测同节点重开 6/6 与跨节点新写入挂起 6/6 全过；移除会话代次反向验证 3 项失败确认保护生效；非阻断建议 M2 补入正式回归集 |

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

## M1 R2 小范围前端返修派单详情

> R1 复审目标：`ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`（FAIL：5 项已解决，2 项前端部分解决；无新增独立编号，无后端业务返修）
> 契约版本：`API v1.0`（不变，含 D-007 语义澄清）｜ 返修归属决策：[DECISIONS.md](DECISIONS.md)（D-008：审查后代码返修统一交由 Codex 执行）

### `M1-FE-R2` · 前端 R2 小范围返修（Codex · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`96afd422d9ca3d7394c826bce8c800a3b677147c`（先确认工作区干净，再执行 `git merge --no-ff <R2派发完整40位哈希>` 同步；禁止 `reset`、`rebase`、强推、`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：
  1. 先将 R1 独立复审报告中的两个失败场景写成正式 Vitest 回归测试；
  2. 在未修复的 R1 代码上执行并记录失败输出证据；
  3. 再实施最小范围修复，全量重跑 `npm run typecheck`、`npm run test`、`npm run build` 及运行时源码硬编码主机扫描并确认全部通过。
- **具体返修内容**：
  1. **`M1-P1-001`（多行教学条目误判）**：改造 `frontend/src/components/NodeFormModal.tsx`，为 `learning_topics`、`mastery_criteria`、`practice_tasks` 保存初始多行文本快照；仅当对应文本框内容相对初始快照确实发生变动时才解析并生成 PATCH 字段。补测混合单行与多行条目（如 `["one\ntwo"]` 仅改标题）、无修改保存不发请求、跨客户端仅改标题；保留显式 `0` 值、解除关联 `node_id: null` 与主动修改状态的现有语义。同一字段并发冲突仍按 D-007 处理。
  2. **`M1-P2-004`（延迟写请求结束后重查旧筛选条件）**：改造 `frontend/src/pages/TasksPage.tsx`（排查 `handleStatusChange`、`handleDelete` 及表单保存刷新），确保异步写操作完成后按最新 `filtersRef.current` 刷新，或由当前页面状态统一触发刷新，避免旧闭包条件发出新序号 GET 覆盖当前视图。补测写入期间切换日期、状态、节点以及过期失败响应。同步关联检查并加固 `frontend/src/pages/StudyLogsPage.tsx:118-120` 删除后刷新（及排查 `KnowledgeTreePage.tsx` 同类异步写后刷新闭包风险，不新增缺陷编号）。
- **验证与交付回执**：先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交。回报：先红后绿证据、实现与交接完整 40 位哈希、改动路径、对应缺陷编号、命令、工作目录、退出码、通过/失败/跳过数、未验证项与风险。

#### R2 预审剩余 P2 补修要求（起点 `bcfaa72c9d81a63123e10f4722825e72d3a4e31b`）

- **当前状态**：待转发（等待回执）；仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`，保持 API v1.0 与相对路径 `/api/v1`，禁止 `git push`。
- **同步方式**：确认 `worktrees/frontend` 干净后，执行 `git merge --no-ff <本次补修派发完整40位哈希>`。
- **强制先红后绿**：先将 `lateerror` 场景写成正式 Vitest 回归测试并在 `bcfaa72` 上确认失败（红测），再实施最小修复并全量重跑 `typecheck`、`test`、`build` 与硬编码主机扫描通过。
- **具体改动**：
  1. `frontend/src/pages/TasksPage.tsx`：拆分 `loadError`（仅由 `loadData` 读写，保留重试按钮 `onRetry={loadData}`）与 `actionError`（仅由 `handleStatusChange` / `handleDelete` 读写，带具体操作说明与关闭按钮，发起或失败时绝不清空 `loadError`）。
  2. `frontend/src/pages/StudyLogsPage.tsx`（第 88、124 行）：同步拆分 `loadError` 与 `actionError`（删除学习记录失败不覆盖列表加载错误与重试入口）。
  3. 补测两个错误按相反顺序到达（先 GET 失败后晚到 PATCH/DELETE 失败，以及先写失败后切筛选 GET 失败）均能同时保留并清晰展示，不新增缺陷编号。

### `M1-INT-R2` · R2 重新集成与全新只读独立复审（有条件通过，转 R3）

- `M1-FE-R2` 交付并回执后，已于 `worktrees/integration` 生成 `R2 = 1be71bf5850ebc04d17e3074f4764e501b9524ae`；全新只读复审结论 `CONDITIONAL PASS`（原 7 项全部关闭，P0=0、P1=0，新增 1 项 P2 `M1-P2-005`）。

---

## M1 R3 小范围前端返修派单详情（`M1-P2-005`）

> R2 复审目标：`1be71bf5850ebc04d17e3074f4764e501b9524ae`（`CONDITIONAL PASS`：原 7 项全关闭，P0=0、P1=0，新增 P2 1 项 `M1-P2-005`）
> 契约版本：`API v1.0`（不变）｜ 返修归属：[DECISIONS.md](DECISIONS.md)（`D-009`：大环节收官复审发现的问题由 Codex 在对应工作区修改至全新只读 Codex 复审通过）

### `M1-FE-R3` · 前端 R3 小范围返修（Codex · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`42325bfbe7282761dc9680abae9014ebe80cc0db`（确认干净后执行 `git merge --no-ff <本次派发完整40位哈希>`；禁止 `reset`、`rebase`、强推、`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：先将跨节点延迟掌握状态 PATCH 成功/失败、延迟 DELETE 成功/失败、跨节点 `retryLoad` 写成正式 Vitest 回归测试，在未修复代码上确认失败并记录红测输出；再实施最小修复并全量绿测通过。
- **具体返修内容**：
  1. **`frontend/src/components/NodeDetailDrawer.tsx`**：
     - 引入 `activeNodeIdRef` 与单调请求/会话代次校验当前打开的节点身份；切换 `nodeId` 或关闭抽屉时重置 `updatingMastery`、`deleting`、`warning`、`error`、`confirmDelete`，避免旧节点写入态锁死新节点按钮。
     - `handleMasteryChange`：无论是否已切换节点，PATCH 成功后均调用 `onNodeUpdated()` 刷新知识树；但仅当响应仍匹配当前 `nodeId` 与对应会话/写入代次时，才更新 `detail`（并校验 `prev?.id === targetId`）、`warning`、`error` 与 `updatingMastery`；失败时同理，过期错误不得污染当前节点。
     - `handleDelete`：DELETE 成功后仍调用 `onNodeDeleted(targetId)` 通知外层刷新与提示；过期失败不得污染当前节点错误或 `deleting` 状态。
     - `retryLoad`：纳入现有 `useEffect`（如递增 `retryTick` 触发带取消/代次保护的加载），消除无保护的裸 `getNodeDetail` 竞态。
  2. **`frontend/src/pages/KnowledgeTreePage.tsx:451-456`**：`onNodeDeleted(deletedId)` 仅在当前仍选中 `deletedId` 时关闭抽屉（`setSelectedNodeId((prev) => (prev === deletedId ? null : prev))`），不误关闭用户已切换到的其他节点抽屉，同时保留删除提示与知识树刷新。
- **验证与回执**：在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build` 及运行时源码硬编码主机扫描，全部通过后先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；回报先红后绿证据、完整 40 位哈希、改动路径、命令、退出码、通过/失败/跳过数、未验证项与风险。

### `M1-INT-R3` · R3 重新集成与全新只读 Codex 正式复审（草拟）

- `M1-FE-R3` 交付并回执后，由主仓库协调会话在干净的 `worktrees/integration` `--no-ff` 合入生成 `R3`（保留 `R2 = 1be71bf5850ebc04d17e3074f4764e501b9524ae` 为祖先），执行全栈隔离回归与单源/代理冒烟。
- 将 `R3` 交给**全新只读 Codex（`gpt-6.3-astra`）会话**正式复审 `git diff 1be71bf5850ebc04d17e3074f4764e501b9524ae..<R3>`（严禁复用返修会话；若 Codex 不可用，暂停并汇报，未经用户确认不得切换模型）。
- **停止条件**：复审 PASS 后提交 M1 四件套（测试报告、已知问题、启动方式、人工验收清单），等待用户人工体验和授权后再合入 `main` 并进入 M2。

---

## M2 Step 1 派单详情（API v1.1 · D-009 / D-010 / D-011）

> 契约版本：[API.md](API.md)（v1.1，100% 兼容 v1.0）｜ 架构规范：[ARCHITECTURE.md](ARCHITECTURE.md)（第 8 节）｜ 决策依据：[DECISIONS.md](DECISIONS.md)（D-010、D-011）
> 种子规格：[docs/seeds/bci_freshman_gpt_v2.json](seeds/bci_freshman_gpt_v2.json)（已通过结构校验与临时库 merge/replace 实测）
> 最新派发基线查询命令：`git log -1 --format=%H main -- docs/TASKS.md`
> 同步方式：双端先确认各自工作区干净，执行 `git merge --ff-only <M2派发完整40位哈希>`（若因本地提交无法快进则使用 `--no-ff`；严禁 `reset`、`rebase` 或 `git push`）。

### `M2-BE-1` · 增量迁移、种子升级、节点笔记与文献/PDF（Antigravity 后端 · `worktrees/backend` · 分支 `dev/backend`）

- **当前状态**：待转发（等待回执）
- **允许改动路径**：`backend/**`、`docs/handoff/backend.md`
- **禁止改动路径**：`frontend/**`、`scripts/**`、`docs/`（除 `docs/handoff/backend.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **契约与任务清单**：
  1. **增量数据库迁移 `backend/migrations/0002_m2_learning_features.sql`**：按 [ARCHITECTURE.md](ARCHITECTURE.md) 第 8 节新建 5 张表（`node_notes`、`papers`、`weekly_goals`、`focus_sessions`、`reflections`）及索引，**严禁** `DROP TABLE` 或重建 M1 既有表；升级后 `db_schema_version == 2`。
  2. **升级内置初始知识树种子**：将 `docs/seeds/bci_freshman_gpt_v2.json` 完整同步为 `backend/app/data/bci_seed_tree.json`。遵守不覆盖原则：仅空库初始化或显式调用 `POST /api/v1/tree/seed/reset` 时使用；**M1 已有数据升级到 schema v2 时不得自动覆盖用户节点与进度**。
  3. **确保 `tree/import` `replace` 模式保护 `node_notes` 与 M2 关联**：`replace` 须按 ID 原位更新保留节点、仅删除导入包中不存在的节点；失效的 `papers.node_id` / `weekly_goals.node_id` / `focus_sessions.node_id` 置为 `null`（不删历史记录）。
  4. **健康检查与节点详情扩展**：`GET /api/v1/health` 更新为 `app_version: "0.2.0"`、`api_version: "1.1"`、`db_schema_version: 2`；`GET /api/v1/nodes/{node_id}` 增加 `note_md`、`note_updated_at`、`linked_papers`。
  5. **依赖与端点实现**：
     - 在 `backend/requirements.txt` 添加 `python-multipart`。
     - 实现 4.8 `PUT /api/v1/nodes/{node_id}/note`（upsert，严禁修改 `mastery_status`）。
     - 实现 4.9 文献 CRUD 与 PDF 附件：`GET/POST /api/v1/papers`、`GET/PATCH/DELETE /api/v1/papers/{paper_id}`、`POST/GET/DELETE /api/v1/papers/{paper_id}/pdf`。
     - PDF 安全硬要求：落盘 `<WINTER_DATA_DIR>/uploads/pdfs/<uuid>.pdf`（禁止暴露存储键/绝对路径）；流式限制 ≤ 50 MiB（超限 `413 PAYLOAD_TOO_LARGE` 且无残留文件）；校验 `%PDF-` 魔数（失败 `422 VALIDATION_ERROR`）；响应头含 `Content-Type: application/pdf`、`Content-Disposition: inline`、`X-Content-Type-Options: nosniff`；替换/删除 PDF 或删除文献同步清理磁盘旧文件。
  6. **Step 1 边界**：本小步无需实现 Step 2 的 `weekly-goals` / `focus-sessions` / `reflections` / `analytics` 路由与 `export/data` v1.1 扩展（勿写空桩接口）。
- **测试要求**：使用独立临时 `WINTER_DATA_DIR` 运行 `pytest`（覆盖 `test_api.py`、`test_start.py` 及新增 M2 Step 1 测试），必须验证：
  - M1 schema v1 已有数据无损迁移到 schema v2 且不被新种子覆盖；
  - 新空库自动加载大一 GPT 版 8/32/47 种子（含每节点 `GPT 提问卡`）；
  - 节点笔记读写及 `replace` 导入保留同 ID 节点笔记；
  - 文献 CRUD、跨前置不阻断、删节点保留文献（`node_id = null`）；
  - 非 PDF 拒收 `422`、>50 MiB 拒收 `413` 无残余、合法 PDF 响应头检查、替换与删除清理磁盘文件；
  - 全量操作不自动改变 `mastery_status`。
- **交付回执**：先提交实现与测试，再追加 `docs/handoff/backend.md` 并提交；回报实现与交接完整 40 位哈希、命令、退出码、收集/通过/失败/跳过数、未验证项与风险。禁止 `git push`。

### `M2-FE-1` · 节点笔记、文献库与 PDF.js 预览 + 抽屉回归补测（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **契约与任务清单**：
  1. **API 类型与客户端封装**：按 [API.md](API.md) v1.1 扩展 `frontend/src/api/types.ts` 与 `client.ts`（节点详情附加字段、笔记 PUT、文献 CRUD 与 PDF 上传/删除/预览 URL），严格使用相对路径 `/api/v1/...`，禁止硬编码主机/IP。
  2. **节点 Markdown + KaTeX 笔记**（`NodeDetailDrawer.tsx` 内独立笔记区/标签页）：
     - 引入 `react-markdown` + `remark-math` + `rehype-katex` + `katex`（**严禁启用 `rehype-raw` 防止 XSS**）。
     - 支持编辑/预览切换（或桌面分栏）、保存提示、未保存离开提醒、加载/错误态与 `PUT /api/v1/nodes/{node_id}/note` 会话代次保护（切节点不串稿）。
     - 同步展示 `linked_papers` 列表，点击可跳转文献库查看对应文献。
  3. **新页面：科研文献库（`PapersPage`）**：
     - 接入顶部/侧栏导航，支持按 `reading_status`、关联知识节点、`tag`、`q` 搜索筛选。
     - 文献新增/编辑（最小差量 PATCH，保持显式清空 `node_id: null` / `year: null`）/删除；关联未掌握前置节点时温和提示不阻断；严禁自动修改节点 `mastery_status`。
     - PDF 上传（前端友好提示 50 MiB 上限与 `.pdf` 格式，并完整展示后端 `413` / `422` `error.message`）、删除 PDF、替换为新 PDF。
     - PDF 在线预览：使用 `pdfjs-dist` Canvas 渲染（本地 worker 打包，禁止依赖外网 CDN；支持翻页与缩放，适配 iPad Chrome 触控热区 ≥ `44×44px`），并提供**「新标签页打开原始 PDF」**兜底按钮。
  4. **补齐 M1 R3 两项非阻断抽屉回归测试**（写入 `frontend/src/__tests__/knowledgeTree.test.tsx`）：
     - 同一节点关闭后重新打开时，旧会话延迟 PATCH 成功/失败与 DELETE 失败响应不污染新会话状态；
     - 跨节点切换且新节点写请求仍挂起时，旧请求返回不提前解除新节点的按钮禁用态。
  5. **Step 1 边界**：本小步不开发 Step 2 的每周目标、专注计时、复盘、统计图页面。
- **测试与验证要求**：
  - 在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build` 及运行时源码硬编码主机扫描（零匹配）。
  - Vitest 须覆盖：笔记编辑保存/预览与 KaTeX 渲染、XSS 注入（`<script>` 与 `<img onerror>`）不产生可执行脚本/危险属性、切节点不串笔记、文献筛选/CRUD/未掌握前置提醒、PDF 上传报错（`413`/`422`）与预览降级兜底入口、空数据态，以及上述 2 项 M1 R3 回归补测。
- **交付回执**：先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；回报实现与交接完整 40 位哈希、命令、退出码、通过/失败/跳过数、未验证项与风险。禁止 `git push`。

### `M2-Step1-Review`（已完成：`PASS`）

- **状态**：已完成（**`PASS`：P0=0 / P1=0 / P2=3 非阻断加固项并入 Step 2 收口**）。
- **复审目标**：`dc80409b45876ca0e2da250360a07d2a6241f22b`（集成代码 `a9946eacfd0b3e1fbae053532dd46537f667a773`），对比基线 `fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`。
- **结论记录**：已写入 `integration:docs/handoff/review.md`。
- **并入 Step 2 收口的非阻断 P2 清单**：
  - `M2-S1-P2-1`（前端）：`MarkdownRenderer.tsx` 未拦截协议相对 URL（`//host/...`）。
  - `M2-S1-P2-2`（前端）：`pdfjs.ts` `loadPdfJs()` 会永久缓存失败的动态导入 Promise。
  - `M2-S1-P2-3`（后端）：`services/papers.py` 纯中文文件名 ASCII 兜底退化为 `pdf.pdf`；`save_paper_pdf` 流式魔数校验未在首块尽早 `422` 失败。

---

## M2 Step 2 派单详情（API v1.1 · D-010 / D-011）

> 契约版本：[API.md](API.md)（v1.1，已补充 4.7/4.13 口径细化）｜ 架构规范：[ARCHITECTURE.md](ARCHITECTURE.md)（第 8 节）｜ 决策依据：[DECISIONS.md](DECISIONS.md)（D-010、D-011）
> 最新派发基线查询命令：`git log -1 --format=%H main -- docs/TASKS.md`
> 同步方式：因 `dev/backend`（`de927347...`）与 `dev/frontend`（`e4670f45...`）已在 `fa4b18f` 上产生 Step 1 提交而 `main` 推进了文档提交，双方确认工作区干净后执行 **`git merge --no-ff <M2_STEP2_DISPATCH_SHA>`**（零路径冲突；严禁 `reset`、`rebase` 或 `git push`）。

### `M2-BE-2` · 每周目标、专注计时、复盘、统计、导出 v1.1 + `M2-S1-P2-3` 收口（Antigravity 后端 · `worktrees/backend` · 分支 `dev/backend`）

- **当前状态**：待转发（等待回执）
- **允许改动路径**：`backend/**`、`docs/handoff/backend.md`
- **禁止改动路径**：`frontend/**`、`scripts/**`、`docs/`（除 `docs/handoff/backend.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **契约与任务清单**：
  1. **收口 `M2-S1-P2-3`（`backend/app/services/papers.py`）**：
     - `content_disposition` 先剥离 `.pdf` 后缀再做正则清洗与 `.strip("._ ")`，确保纯中文文件名 ASCII 兜底回退为 `<paper_id>.pdf`（同时保留 `filename*=UTF-8''...`）；
     - `save_paper_pdf` 在流式读取循环中一旦 `len(head) >= len(PDF_MAGIC)` 立即校验 `%PDF-` 魔数，不合法提前返回 `422 VALIDATION_ERROR` 并清理临时文件。
  2. **4.10 每周目标（`GET/POST /api/v1/weekly-goals`、`PATCH/DELETE /api/v1/weekly-goals/{goal_id}`）**：
     - `actual_minutes` 按 `[week_start, week_start + 6天]` 动态聚合 `study_logs`（绑定 `node_id` 仅统计该节点，否则统计全站该周）；
     - 最小部分更新支持显式 `node_id: null`，省略字段严格保留数据库值；绝不修改节点 `mastery_status`。
  3. **4.11 专注计时（`GET /api/v1/focus-sessions`、`POST /start`、`POST /{id}/finish`、`POST /{id}/cancel`）**：
     - 单运行会话约束（已有 `status = 'running'` 时再 `start` 返回 `409 CONFLICT`）；
     - `pomodoro` 校验 `planned_minutes` `1..180`，`stopwatch` 可为 `null`；
     - `finish` 仅允许 `running` 状态（否则 `409`），在单事务内写入 `study_logs`、若关联 `task_id` 累加 `daily_tasks.actual_minutes`、更新会话为 `completed` 并关联 `study_log_id`，**严禁修改节点 `mastery_status`**；
     - `cancel` 仅允许 `running` 状态（否则 `409`），不生成 `study_logs`。
  4. **4.12 每日/每周复盘（`GET /api/v1/reflections`、`PUT/DELETE /api/v1/reflections/{period_type}/{period_key}`）**：
     - 严格校验 `period_type`（`daily` \| `weekly`）与合法 `YYYY-MM-DD`，支持 `content_md` 最多 200,000 字符。
  5. **4.13 学习统计（`GET /api/v1/analytics/learning?days=14&end_date=...`）**：
     - 严格对齐 [API.md](API.md) 4.13 口径（`days` `1..90`、`daily_minutes` 固定升序补 `0`、`tasks_completed` 统计 `task_date == date` 且 `status == 'done'`、`current_streak_days` 当天有学习从 `end_date` 起算否则从 `end_date - 1` 起算、`by_domain`、`papers_summary`）。
  6. **4.7 导出 v1.1（`GET /api/v1/export/data`）**：
     - 升级为 `export_version: "1.1"`、`db_schema_version: 2`，补齐 `node_notes`、`papers`（**严禁**包含 `pdf_storage_key` 或绝对路径）、`weekly_goals`、`focus_sessions`、`reflections`。
- **测试要求**：在独立临时 `WINTER_DATA_DIR` 下运行全量 `pytest`（新增 `backend/tests/test_m2_step2.py` 覆盖以上全部端点、409 单运行会话、finish 不改 mastery、cancel 不记日志、streak/统计边界、导出 v1.1 无 `pdf_storage_key` 泄露与 `M2-S1-P2-3` 回归）。
- **交付回执**：先提交实现与测试，再追加 `docs/handoff/backend.md` 并提交；回报实现与交接完整 40 位哈希、命令、退出码、收集/通过/失败/跳过数、未验证项与风险。禁止 `git push`。

### `M2-FE-2` · 专注计时、计划与复盘、总览 SVG 统计图、导出 v1.1 + `M2-S1-P2-1/2` 收口（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **契约与任务清单**：
  1. **收口 `M2-S1-P2-1` 与 `M2-S1-P2-2`**：
     - `MarkdownRenderer.tsx` 排除协议相对链接 `//...`（`(trimmed.startsWith('/') && !trimmed.startsWith('//'))`），并在 `nodeNotes.test.tsx` 增补断言；
     - `pdfjs.ts` 在 `loadPdfJs()` 的 `.catch` 中清空 `cachedPdfJs = null`，避免瞬时导入失败永久卡死预览，并增补回归测试。
  2. **API 类型与客户端封装**：按 [API.md](API.md) v1.1 扩展 `frontend/src/api/types.ts` 与 `client.ts`（每周目标、专注计时、复盘、学习统计、导出 v1.1；严格使用相对路径 `/api/v1/...`，严禁硬编码主机/IP）。
  3. **导航与新页面**（总计 8 项，桌面侧栏与移动端 `grid-cols-4` 对称 2×4，热区 ≥ `44×44px`）：
     - **专注计时页（`/focus` · `FocusPage`）**：支持番茄钟（预设 25/45/60 及自定义 1–180 分钟）与正计时模式；可选关联知识节点与任务；启动/刷新恢复 `active_session`；实时计时显示；结束弹窗可微调分钟与填写总结，调用 `/finish` 后明确提示「已写入学习记录，未自动修改知识掌握状态」；取消会话不记日志；展示近期专注记录；处理 `409 CONFLICT` 与读写错误分离。
     - **计划与复盘页（`/plan` · `PlanReviewPage`）**：上半区「每周目标」（按周切换、CRUD、最小差量 PATCH 支持显式清空 `node_id: null`、进度条显示 `actual_minutes / target_minutes`）；下半区「每日/每周复盘」（切换每日/每周与日期/周次、复用 `MarkdownRenderer` 编辑/预览、保存/删除与未保存提醒）。
  4. **升级今日总览（`DashboardPage`）**：接入 `GET /api/v1/analytics/learning`（支持 `7天 / 14天 / 30天` 切换），使用**纯轻量 SVG/CSS** 渲染每日学习分钟柱状图、连续学习天数（`current_streak_days`）、按领域时长横向分布条与文献阅读状态卡片；若存在 `active_session` 则展示运行中专注会话快捷入口。
  5. **升级数据管理（`DataManagementPage`）**：更新全量基础数据导出说明为 `export_version: "1.1"`（说明已含笔记、文献元信息、每周目标、专注记录与复盘，不含 PDF 二进制本体）。
- **测试与验证要求**：在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build`、运行时源码硬编码主机/CDN 扫描与 `rehype-raw` 禁用检查；新增 Vitest 覆盖 `M2-S1-P2-1/2` 回归、专注计时启动/恢复/结束不改掌握/取消/409、每周目标 CRUD 与进度、每日/每周复盘编辑预览与 XSS 防护、总览轻量 SVG 统计图与空态。
- **交付回执**：先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；回报实现与交接完整 40 位哈希、命令、退出码、通过/失败/跳过数、未验证项与风险。禁止 `git push`。

### `M2-Step2-Review`（已完成：`R1 PASS`）

- **结论**：已完成（**R1 `PASS`：P0=0 / P1=0 / P2=0**；`M2-S2-P1-1`、`M2-S2-P2-1`、`M2-S2-P2-2` 全部关闭，4 条新增回归在旧基线 `714270a` 4/4 红测、在 `52af989` 全绿，额外 3/3 边界探针及后端 `pytest` 41/41 通过）。
- **首轮记录**：`FAIL`（`714270a23a2bf556ebec5ec53464186f80a5e587`）；**R1 通过目标**：`52af98943ac8e8995059450ec06d51bad2859558`（结论写入 `integration:docs/handoff/review.md`）。

### `M2-FE-2-R1` · Step 2 前端小范围返修（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`9dbcd25a0cabaec37b1a1079c194c604fe53bb65`（先确认目录干净，再执行 `git merge --no-ff <本次main派发完整40位哈希>`；严禁 `reset`/`rebase`/`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：
  1. 先为以下 3 个缺陷编写正式 Vitest 回归测试，并在未修复代码上确认失败（保留红测输出摘要）；
  2. 再实施最小范围修复，全量运行 `npm run typecheck`、`npm run test`、`npm run build`、运行时源码硬编码主机/CDN 与 `rehype-raw` 扫描并全部通过。
- **返修清单**：
  1. **`M2-S2-P1-1`（P1 · `frontend/src/pages/PlanReviewPage.tsx:177-234,857-977`）**：
     - 在 `periodType` / `periodKey` 切换的 `useLayoutEffect` 中同步清空 `contentDraft`、`savedContent`、`moodDraft`、`savedMood`、`reflUpdatedAt`（切换 `periodType` 时同时清空 `reflectionsList`）；
     - 在 `reflLoading || Boolean(reflLoadError)` 时禁用「保存复盘」「删除复盘」按钮；`reflLoadError` 存在时不渲染旧草稿编辑区，仅展示错误与重试入口。
     - 回归测试：覆盖「放弃修改并切换 + 慢请求返回前不可保存」「切换后加载失败不显示旧内容、不误删、不残留上一周期列表」。
  2. **`M2-S2-P2-1`（P2 · `frontend/src/pages/PlanReviewPage.tsx:197-219`）**：
     - `loadReflections` 并行（或未命中时补发）一次精确查询 `getReflections({ period_type: periodType, key_from: periodKey, key_to: periodKey, limit: 1 })` 以填充当前编辑区；近期列表仍由 `limit: 30` 驱动。注意保留会话代次与 `AbortController` 保护。
     - 回归测试：模拟近期 30 条列表不含目标旧日期，精确查询命中后正常回填且不会空白覆盖。
  3. **`M2-S2-P2-2`（P2 · `frontend/src/pages/DashboardPage.tsx:477-509`）**：
     - 移除 `domainAnalytics.slice(0, 6)`，完整渲染全部 8 个领域（按 `minutes` 降序或原序展示全部均可，推荐保留有学习时长领域排前或全量展示 8 个，确保 `transformer_pretrain` 与 `labram_repro` 始终可见）。
     - 回归测试：模拟仅 `labram_repro` 有时长时，总览「按领域时长分布」卡片完整渲染第 7、8 领域。
- **交付回执**：先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；回报先红后绿证据、实现与交接完整 40 位哈希、命令、退出码、通过/失败/跳过数、未验证项与风险。禁止 `git push`。

### `M2-INT` · M2 大环节收官全栈工程正式复审（首审 `FAIL`，转 R1 返修）

- **首审结论**：**`FAIL`**（P0=0 / P1=1 / P2=5；M1 原 8 项缺陷零回归；复审目标 `0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`；精确模型标识 `gpt-6.3-astra` 由调用方核实）。
- **结论记录**：`integration:docs/handoff/review.md`。

---

## M2-INT 首审缺陷台账与 R1 收官返修派单（D-009 / D-011）

> 返修归属：依 [DECISIONS.md](DECISIONS.md) D-009 / D-011，大环节收官复审发现的问题统一由 **Codex** 在对应工作区修改至全新只读 Codex 复审 `PASS`（**修改会话与复审会话严禁复用**）。
> 契约版本：[API.md](API.md)（v1.1，已澄清 4.10/4.12 周一约束与 4.13 极端日期边界）。
> 同步方式：双端确认工作区干净后执行 `git merge --no-ff <本次main派发完整40位哈希>`（零路径冲突；严禁 `reset`/`rebase`/`git push`）。

### 首审缺陷台账（P0=0，P1=1，P2=5）

| 缺陷编号 | 级别 | 责任方 | 位置 | 状态 |
|---|---|---|---|---|
| M2-INT-P1-001 | P1 | 后端（Codex） | `services/papers.py:199-304` | 已解决（`M2-INT-R3` 复审确认） |
| M2-INT-P2-001 | P2 | 后端（Codex） | `db.py:25-35`、`routers/papers.py:44-46`、`services/papers.py:220` | 已解决（`M2-INT-R1` 复审确认） |
| M2-INT-P2-002 | P2 | 前端（Codex） | `DashboardPage.tsx:96-140` | 已解决（`M2-INT-R1` 复审确认） |
| M2-INT-P2-003 | P2 | 后端 + 前端 + 文档 | `learning.py`、`PlanReviewPage.tsx`、`format.ts` | 已解决（`M2-INT-R3` 复审确认） |
| M2-INT-P2-004 | P2 | 后端（Codex） | `services/learning.py` | 已解决（`M2-INT-R1` 复审确认） |
| M2-INT-P2-005 | P2 | 前端（Codex） | `useRecordBusy.ts`、`PapersPage.tsx`、`PlanReviewPage.tsx` | 已解决（`M2-INT-R1` 复审确认） |
| M2-INT-P2-006 | P2 | 后端（Codex） | `services/papers.py:199-304`、`test_m2_step2.py` | 已解决（`M2-INT-R3` 复审确认） |
| M2-INT-P2-007 | P2 | 前端（Codex） | `PlanReviewPage.tsx`、`planReview.test.tsx` | 已解决（`M2-INT-R3` 复审确认） |
| M2-INT-P2-008 | P2 | 前端（agy） | `PlanReviewPage.tsx`、`planReview.test.tsx` | 已解决（`M2-INT-R4` 复审确认） |
| M2-INT-P2-009 | P2 | 前端（agy） | `PlanReviewPage.tsx`、`planReview.test.tsx` | 已解决（`M2-INT-R4` 复审确认） |
| M2-INT-R4-P2-001 | P2 | 前端（非阻断已知问题） | `PlanReviewPage.tsx` | M3 已补回归，已验收（周→日→周保存往返历史暂缺，不丢数据） |

### `M2-BE-R1` · 后端收官返修（Codex · `worktrees/backend` · 分支 `dev/backend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`1737ed118a43e76e1f904cfaaeaed70574138132`（确认干净后 `git merge --no-ff <本次main派发完整40位哈希>`）
- **允许改动路径**：`backend/**`、`docs/handoff/backend.md`
- **禁止改动路径**：`frontend/**`、`scripts/**`、`docs/`（除 `docs/handoff/backend.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：先为 4 项缺陷编写正式 `pytest` 回归测试并在未修复代码上确认失败，再实施最小修复并全量重跑测试。
- **返修清单**：
  1. **`M2-INT-P1-001` + `M2-INT-P2-001`（PDF 事务/文件一致性 + 缩短 SQLite 写锁）**：
     - 上传/替换拆为：事务外预检文献是否存在 + 流式落盘校验（≤50 MiB、`%PDF-` 魔数早退）→ 短 SQLite 写事务重验文献存在、读取旧 `pdf_storage_key`、更新元信息并组装响应 → **事务成功提交后再尽力清理旧文件**（清理失败记警告不破坏已提交 `200` 响应）→ 若事务或提交失败，回滚保留旧文件并尽力清理新文件。
     - `DELETE /pdf` 与 `DELETE /papers/{id}` 同理先提交数据库事务，再尽力删除磁盘旧文件。
     - 补测：替换中途 `get_paper` / 提交失败后原 PDF 仍可下载且内容一致；文件清理失败不影响 `200`；慢盘写入期间并发复盘保存正常返回 `200` 不超时。
  2. **`M2-INT-P2-003`（后端周一约束）**：
     - `POST/PATCH /api/v1/weekly-goals` 的 `week_start`（及 `GET` 若传 `week_start`）与 `PUT/DELETE /api/v1/reflections/weekly/{period_key}` 强制校验周一（`weekday() == 0`），非周一返回 `422 VALIDATION_ERROR`；补测周二 `2026-12-29` 返回 `422` 而周一 `2026-12-28` 通过。
  3. **`M2-INT-P2-004`（极端合法日期边界）**：
     - `week_start + 6天` 溢界（最晚 `9999-12-20`，如 `9999-12-27`）与 `analytics` `end_date - (days - 1)` 低于 `0001-01-01`（如 `end_date=0001-01-01&days=14`）返回 `422 VALIDATION_ERROR`；`current_streak_days` 遇 `date.min` 安全终止；补测 `end_date=0001-01-01&days=1`（`200`）、`days=14`（`422`）、`week_start=9999-12-27`（`422`）。
- **验证与回执**：独立临时 `WINTER_DATA_DIR` 下**前台**运行完整 `pytest -v backend/tests --tb=short`（含 `test_start.py`）、`ruff check backend/app backend/tests`、`pip check`、`git diff --check`。先提交实现与测试，再追加 `docs/handoff/backend.md` 并提交；严禁 `git push`。

### `M2-FE-R1` · 前端收官返修（Codex · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`8204dab224857edb9ec539b60e2881b779d64380`（确认干净后 `git merge --no-ff <本次main派发完整40位哈希>`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：先为 3 项缺陷编写正式 Vitest 回归测试并在未修复代码上确认失败，再实施最小修复并全量重跑校验与构建。
- **返修清单**：
  1. **`M2-INT-P2-002`（`DashboardPage.tsx` 基础 `loadData()` 防乱序）**：
     - 为基础 `loadData()`（含 `getProgressOverview`、`getTasks`、`getTree`、`getFocusSessions`）增加 `AbortController` 与单调请求序号，全面保护成功、失败及 `finally`，避免刷新或保存学习记录后晚到旧响应覆盖最新数据。
     - 补测：刷新乱序（新先回旧后回）与保存学习记录后乱序。
  2. **`M2-INT-P2-003`（`WeeklyGoalFormModal.tsx` 及 `PlanReviewPage.tsx` 周一约束）**：
     - 周目标表单选择非周一日期时自动归一化到所属周一（或显式校验阻止非周一提交并清晰提示所属周一起止），确保与后端 `API v1.1` 周一口径完全一致；补测。
  3. **`M2-INT-P2-005`（`PapersPage.tsx` / `PlanReviewPage.tsx` 跨记录并发禁用保护）**：
     - 将单一 `busyPaperId` / `busyGoalId` 改为按记录 ID 计数的集合/Map（如 `Record<string, number>`），每个写操作结束仅释放自身记录的忙碌计数，防止 A/B 交叉完成提前解除仍在运行记录的按钮禁用；补测文献与周目标 A/B 交叉完成顺序。
- **验证与回执**：在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build`、运行时源码硬编码主机/CDN 与 `rehype-raw` 扫描。先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；严禁 `git push`。

### `M2-INT-R1`（复审 `FAIL`：4 项关闭，2 项部分解决）

- **结论**：`FAIL`（P0=0 / P1=1 / P2=1；复审目标 `be18bd547f22d5865aa40d97bbb8dafe9ac89823`，结论记录 `bb16d63` 之后的最新 `integration` 提交；精确模型标识 `gpt-6.3-astra` 由调用方核实）。
- **通过**：`M2-INT-P2-001`、`P2-002`、`P2-004`、`P2-005` 关闭；M1 原 8 项零回归；正式测试 143/143 全过；首审基线反测 24/24 全败；并发双替换 10/10 轮通过。
- **遗留转 R2**：`M2-INT-P1-001`（取消上传防失联）与 `M2-INT-P2-003`（旧版非周一复盘兼容，决策见 [DECISIONS.md](DECISIONS.md) D-012）。

---

## M2-INT-R2 极小范围收官返修派单（D-009 / D-011 / D-012）

### `M2-BE-R2` · 后端 R2 返修（Codex · `worktrees/backend` · 分支 `dev/backend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`b35390b6f76a26c832008dc8bb6dd00ec0e13b4b`（确认干净后 `git merge --no-ff <本次main派发完整40位哈希>`；严禁 `reset`/`rebase`/`git push`）
- **允许改动路径**：`backend/**`、`docs/handoff/backend.md`
- **禁止改动路径**：`frontend/**`、`scripts/**`、`docs/`（除 `docs/handoff/backend.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：先编写以下正式 pytest 回归测试并在未修复代码上确认失败，再实施最小修复并全量重跑。
- **返修清单**：
  1. **`M2-INT-P1-001`（取消上传导致附件失联，`backend/app/services/papers.py:220-275`）**：
     - 将 `_commit_pdf` 设为对 `new_path` 生命周期的**唯一拥有者**，并在 `with anyio.CancelScope(shield=True):` 内执行 `await anyio.to_thread.run_sync(_commit_pdf, ...)`；
     - 进入提交屏蔽区**之前**（预检/流式读取/校验/落盘阶段）发生异常或取消：清理临时/新文件，数据库与旧文件完全不变；
     - 一旦进入 `_commit_pdf` 屏蔽区：外层 `except BaseException` **绝不再删除新文件**；仅由 `_commit_pdf` 自身严格判定——SQLite 事务回滚失败时删除 `new_path` 并保留 `old_path`；SQLite 事务成功提交后尽力清理 `old_path`（清理失败记警告不破坏响应）。
     - 补测 3 类真实 ASGI 取消自动化测试：① 提交前取消；② 提交进行中取消（线程同步屏障）；③ 提交完成后取消。每种情况均断言数据库 `pdf_storage_key`、磁盘文件集合与 `GET /api/v1/papers/{id}/pdf` 下载内容 100% 一致。
  2. **`M2-INT-P2-003`（配合 D-012 旧版非周一记录精准删除）**：
     - 更新 `DELETE /api/v1/reflections/weekly/{period_key}`：先校验合法 `YYYY-MM-DD`；若 `period_key` 为非周一，当数据库中**存在**该条历史记录时允许删除并返回 `200`，若数据库中**不存在**仍返回 `422 VALIDATION_ERROR`；`PUT` 维持严格周一 `422`。
     - 补测：旧版非周一记录可 `GET` 读取、`PUT` 被拒 `422`、`DELETE` 已存在旧记录返回 `200`、再次 `DELETE`（已不存在）返回 `422`。
- **验证与回执**：独立临时 `WINTER_DATA_DIR` 下**前台**运行完整 `pytest -v backend/tests --tb=short`（含 `test_start.py`）、`ruff check backend/app backend/tests`、`pip check`、`git diff --check`。先提交实现与测试，再追加 `docs/handoff/backend.md` 并提交；严禁 `git push`。

### `M2-FE-R2` · 前端 R2 返修（Codex · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`514d9732f03840b7bf29de4c563980cdc918dc49`（确认干净后 `git merge --no-ff <本次main派发完整40位哈希>`；严禁 `reset`/`rebase`/`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：先编写以下正式 Vitest 回归测试并在未修复代码上确认失败，再实施最小修复并全量重跑。
- **返修清单（`M2-INT-P2-003` · `PlanReviewPage.tsx` 与 `format.ts`）**：
  1. 确保 `weeklyKey` 及全部周切换入口永远为合法周一（`0001-01-01`..`9999-12-27`），前后周切换按钮在最小周一 `0001-01-01`（前一周禁用）与最大周一 `9999-12-27`（后一周禁用）处安全受控，不溢出。
  2. 历史周复盘列表识别非周一记录并明确标注「旧版非周一记录」；点击该条目时**绝不**将 `weeklyKey` 设为非周一，而是展示只读兼容提示区（显示原日期、心情与 Markdown 预览内容，复用 `MarkdownRenderer` 禁 `rehype-raw`），提供：
     - 「切换到所属周一」（仅导航至对应周一，**绝不覆盖**该周已有周一复盘）；
     - 「删除此旧记录」（调用 `DELETE /api/v1/reflections/weekly/<legacy_key>`，清理后刷新列表并收起兼容区）。
  3. 补测：旧版周二记录 `2026-12-29` 进入历史列表 → 点击不污染 `weeklyKey` → 点前/后周始终发合法周一请求 → 「切换到所属周一」`2026-12-28` 不覆盖已有周一复盘 → 删除旧周二记录成功刷新 → `0001-01-01` 前一周禁用与 `9999-12-27` 后一周禁用边界断言。
- **验证与回执**：在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build`、运行时源码硬编码主机/CDN 与 `rehype-raw` 扫描。先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；严禁 `git push`。

### `M2-INT-R3`（`CONDITIONAL PASS`：后端全清零，新增 2 项前端 P2）

- **结论**：`CONDITIONAL PASS`（P0=0 / P1=0 / P2=2；复审目标 `174a943fc30991b8ef8006702069e76f2fd621e8`）。原 8 项缺陷全闭环，后端零缺陷（65/65）。
- **备选路径授权**：Codex 额度已耗尽；经用户明确确认，派发 `M2-FE-R4` 由 Antigravity（agy）前端会话收尾，集成后由**全新只读 Antigravity Claude Opus 5.5 会话**执行 `M2-INT-R4`。

### `M2-FE-R4` · 前端极小范围收官返修（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待转发（等待回执）
- **起点提交**：`5da5b3085480cd0a8d5f46818d44aa65e46610fb`（确认干净后执行 `git merge --no-ff <本次main派发完整40位哈希>`；严禁 `reset`/`rebase`/`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **强制流程（先红后绿）**：先编写以下 2 项正式 Vitest 回归测试并在未修复代码上确认失败，再实施最小修复并全量重跑。
- **返修清单（`frontend/src/pages/PlanReviewPage.tsx` & `frontend/src/__tests__/planReview.test.tsx`）**：
  - 将**编辑器状态保护**（`isCurrent()`：草稿、保存提示、错误、按钮禁用）与**历史列表同步**解耦：
    1. 维护 `activePeriodTypeRef`（随 `periodType` 在 `useLayoutEffect` 同步）。
    2. `handleSaveReflection` 成功返回 `saved` 后：编辑器状态仍仅在 `isCurrent()` 时更新；无论是否切周（即使 `!isCurrent()`），只要 `activePeriodTypeRef.current === saved.period_type`，必须递增 `historySeqRef.current++` 使切周前在途历史快照失效，并将 `saved` 同步写入/按 `period_key` 倒序更新 `reflectionsList`（**严禁污染另一复盘类型**）。
    3. `handleDeleteReflection` 成功删除 `(targetType, targetKey)` 后：编辑器状态仍仅在 `isCurrent()` 时重置；无论是否切周（即使 `!isCurrent()`），只要 `activePeriodTypeRef.current === targetType`，必须递增 `historySeqRef.current++` 使切周前在途删除前快照失效、立即从 `reflectionsList` 移除对应条目，并按最新 `historySeq` + `activePeriodTypeRef.current === targetType` 刷新同类型历史列表。
    4. 同步检查 `loadReflections` 写 `reflectionsList` 时校验 `historySeq === historySeqRef.current && activePeriodTypeRef.current === periodType`，以及 `handleDeleteLegacyReflection` 刷新历史列表时兼容切周（`activePeriodTypeRef.current === 'weekly' && historySeq === historySeqRef.current`）。
  - 补齐 2 项正式回归测试（`planReview.test.tsx`）：
    1. **`M2-INT-P2-008`**：删除普通周一复盘期间切周，延迟 DELETE 与切周前历史快照，DELETE 成功后释放旧快照，断言已删除的 `2026-12-28` 不再出现在历史列表；
    2. **`M2-INT-P2-009`**：新建并保存普通周复盘期间切周（确认放弃修改并切换），延迟 PUT 与切周前历史快照，PUT 成功后释放旧快照，断言当前编辑器保持目标周次且历史列表包含新保存记录。
- **验证与回执**：在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build`、运行时源码硬编码主机/CDN 与 `rehype-raw` 扫描、`git diff --check`。先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；严禁 `git push`。

### `M2-INT-R4`（待验收：`CONDITIONAL PASS` 放行）

- **结论**：**`CONDITIONAL PASS`（不阻塞本里程碑：P0=0 / P1=0 / P2=1 留待 M3）** — 复审目标 `8fea9979601209bb98e1250fdaaa58754e7261f6`，由用户明确授权的全新只读 Antigravity Claude Opus 5.5 会话执行。
- **闭环与回归**：`M2-INT-P2-008` 与 `P2-009` 已解决（R3 基线反测 2/2 失败），前端 `89/89`、后端 `65/65`（全量 **154/154** 通过），原 10 项 M2 缺陷与 M1 原 8 项缺陷均无回归。
- **留待 M3**：`M2-INT-R4-P2-001`（保存周复盘期间做「周→日→周」快速往返时历史列表暂缺其他周，不丢数据、刷新恢复）。
- **停止条件**：已交付 M2 四件套待用户人工验收与授权后再合入 `main` 和进入 M3；严禁 `git push`。

---

## M2 人工验收体验优化派单（纯前端 · API v1.1 不变）

### `M2-FE-UX1` · 科研知识树「通俗学习路线图」可视化重做（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待验收（全新只读 agy 快速复审 **`CONDITIONAL PASS`**：P0=0 / P1=0 / P2=3；`94/94` 通过，待用户决定直接体验或先顺手收口 3 项小 P2）
- **复审记录（3 项非阻断 P2）**：
  - `M2-UX1-P2-1`：`TreeGraphView.tsx:211-225` 筛选隐藏已聚焦节点后清除筛选时旧聚焦关系条会「幽灵复活」（已由 `/tmp` 探针复现）。
  - `M2-UX1-P2-2`：`Layout.tsx:61` `overflow-x-hidden` 导致吸顶关系条在真实浏览器失效；改用 `overflow-x-clip` 后 `<lg`（iPad 竖屏）需匹配顶栏偏移防遮挡。
  - `M2-UX1-P2-3`：吸顶关系条双列 Grid 子项缺 `min-w-0`，跳转按钮建议补 `min-w-[44px]`。
- **起点提交**：`1a7f5dfef5e4dc129ab89d6aad73cc38a3fbf6f4`（确认 `worktrees/frontend` 干净后执行 `git merge --no-ff <本次main派发完整40位哈希>`；严禁 `reset`/`rebase`/`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **契约版本**：API v1.1（零后端/接口改动，继续严格使用相对路径 `/api/v1/...`，不引入新的第三方图表库）
- **核心重做目标**（改造 `frontend/src/components/TreeGraphView.tsx` 与 `frontend/src/pages/KnowledgeTreePage.tsx`）：
  1. **分阶段「学习路线图」布局（零缩放拖拽、直接自然滚动）**：
     - 取代原自由拖拽画布 + 47 条同时渲染的交叉贝塞尔曲线，改为自上而下的**闯关式阶段地图**，桌面与 iPad Chrome 均无需缩放拖拽即可看清。
     - 对内置 BCI 8 领域映射为 4 个通俗阶段（每个阶段展示阶段进度条、已掌握数与预计总时长）：
       - 阶段 1「打好工具与数学直觉」：`python_sci`、`math_foundations`
       - 阶段 2「看懂脑电波与信号」：`dsp`、`eeg_bci`
       - 阶段 3「机器学习与 PyTorch 动手练」：`ml_dl`、`pytorch`
       - 阶段 4「读懂 Transformer 与 LaBraM 复现」：`transformer_pretrain`、`labram_repro`
     - **通用降级**：对用户自定义导入的非内置领域，按 `domains.sort_order` 自动分组展示（如每 2 个领域一组或单领域独立阶段），绝不硬编码丢弃任何自定义节点或领域。
     - 阶段之间用清晰的向下引导箭头连接，直观表达「先学什么 → 再学什么」。
  2. **「现在可学」与「寒假主线」引导**：
     - 顶部工具条提供一键开关**「只看寒假主线（核心必学）」**（可快速隐藏建议/进阶节点，并与顶部优先级筛选保持清晰语义不冲突）以及直观图例（已掌握 / 学习中 / 现在可开始 / 有未掌握前置）。
     - 对「未掌握（`not_started` / `review_needed`）且 `unmet_prerequisites.length === 0`」的节点，在卡片上标注醒目的绿色「可开始」徽章，帮助初学者一眼知道下一步从哪里入手；若存在未掌握前置，以温和文案标注（如 `建议先看 N 项`），严禁锁死点击。
  3. **「按需看关系」告别蜘蛛网**：
     - 默认不画满屏交叉线，保持界面清爽易读。
     - 支持聚焦查看任意节点的上下游关系（每张卡片提供「查关系」小按钮，或支持悬停/点击聚焦）：聚焦某节点时，仅高亮其直接前置（标「↑ 前置」：已掌握绿框 / 未掌握琥珀虚线框）与直接后续（标「↓ 解锁」：蓝框），淡化无关节点；并在顶部/吸顶关系条中列出当前聚焦节点的「前置（点击可跳转）」与「解锁后续（点击可跳转）」，以及「打开详情」「取消聚焦」按钮。
     - 点击节点卡片主体仍直接打开 `NodeDetailDrawer`（完整保留 10 项教学字段、笔记与关联文献体验，不破坏既有操作直觉）。
  4. **视图切换与默认体验**：
     - 视图切换按钮更新为「路线图」（推荐默认展示清爽的「路线图」，让用户一打开就能看到通俗路线图，并保留「列表视图」切换）。
     - 全部按钮与交互热区满足 iPad Chrome `≥ 44×44px` 触控规范，无横向溢出。
- **测试与验证要求**：
  - 更新 `frontend/src/__tests__/knowledgeTree.test.tsx`（同步更新原对「放大图谱」的断言，并新增路线图阶段分组、自定义导入领域降级展示、「可开始」徽章、「只看寒假主线」快捷切换、聚焦查看上下游前置/后续关系与点击打开 10 项教学详情的回归测试）。
  - 在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build`、运行时源码硬编码主机/CDN 与 `rehype-raw` 扫描、`git diff --check`。
  - 先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；汇报实现与交接完整 40 位哈希、命令、退出码、通过/失败/跳过数、未验证项与风险；严禁 `git push`。

### `M2-FE-UX1-R1` · 路线图 3 项小 P2 极小范围收口（Antigravity 前端 · `worktrees/frontend` · 分支 `dev/frontend`）

- **当前状态**：待验收（快速复审 **`CONDITIONAL PASS`**：0 P0 / 0 P1 / 1 非阻断 P2 `M2-UX1-R1-P2-1`，`96/96` 通过）
- **复审遗留（1 行非阻断 P2）**：`M2-UX1-R1-P2-1` — `frontend/src/index.css:6-8` 既有全局 `html, body { overflow-x: hidden; }` 会导致真实浏览器 `position: sticky` 继续失效，建议 1 行改为 `overflow-x: clip;`（可按 `D-013` 派 Codex `gpt-6.2-sol` 顺手收口或留待 M3）。
- **起点提交**：`6d3d328f162a89bc21283e6da9042f534576b92d`（确认 `worktrees/frontend` 干净后执行 `git merge --no-ff <本次main派发完整40位哈希>`；严禁 `reset`/`rebase`/`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **返修清单（3 项 P2）**：
  1. **`M2-UX1-P2-1`（聚焦态防幽灵复活，`frontend/src/components/TreeGraphView.tsx`）**：
     - 增加 `useEffect`：当 `focusedNodeId && !nodeMap.has(focusedNodeId)` 时将 `focusedNodeId` 清空为 `null`，确保切换筛选（如开启「只看寒假主线」或切换领域/搜索）隐藏聚焦节点、或删除已聚焦节点后，后续清除筛选不会让旧聚焦关系条「幽灵复活」。
  2. **`M2-UX1-P2-2`（吸顶关系条在真实浏览器生效且防 iPad 竖屏顶栏遮挡，`frontend/src/components/Layout.tsx` + `TreeGraphView.tsx`）**：
     - `Layout.tsx:61` 外层容器将 `overflow-x-hidden` 改为 `overflow-x-clip`（保持横向溢出裁切同时不再破坏后代 `position: sticky`）。
     - `TreeGraphView.tsx:343-348` 关系条改为仅桌面端吸顶（`lg:sticky lg:top-2 z-20`），在 `<lg`（iPad 竖屏，顶部已有较高 2 行吸顶导航栏）保持正常文档流展示，彻底避免被 `sticky top-0 z-30` 移动端顶栏遮挡或压缩正文视口。
  3. **`M2-UX1-P2-3`（关系条超长标题防撑宽与极短标题触控热区，`TreeGraphView.tsx:376-431`）**：
     - 为吸顶关系条双列 Grid 的两个子容器（前置/解锁列）补 `min-w-0`，确保内部 `truncate` 正常收缩不撑破 50% 列宽；
     - 为关系条中的节点跳转按钮补 `min-w-[44px]`（与现有 `min-h-[44px]` 共同兜底极短标题触控热区）。
- **测试与验证要求（先红后绿）**：
  - 在 `frontend/src/__tests__/knowledgeTree.test.tsx` 补充回归测试：① 聚焦非核心节点 → 开启「只看寒假主线」隐藏该节点 → 关闭开关后断言聚焦关系条不再复活且所有卡片恢复正常不淡化（在修复前确认红测失败、修复后转绿）；② 显式断言点击「查关系」不弹出详情抽屉；③ 校验关系条双列含 `min-w-0`、跳转按钮含 `min-w-[44px]`、`lg:sticky` 与 `Layout` `overflow-x-clip`（或相应组件断言）。
  - 在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build`、硬编码主机/CDN 与 `rehype-raw` 扫描、`git diff --check`。
  - 先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；汇报实现与交接完整 40 位哈希、先红后绿证据、命令、退出码、通过/失败/跳过数、未验证项与风险；严禁 `git push`。

### `M2-FE-UX1-R2` · `index.css` 1 行吸顶修复（Codex `gpt-6.2-sol` · `worktrees/frontend` · 分支 `dev/frontend` · 依 `D-013`）

- **当前状态**：复审通过，交接 708990d，集成 13b42d8。
- **起点提交**：`1521efbe44dc6e3864305d16d8e8014d54bee910`（确认 `worktrees/frontend` 干净后执行 `git merge --no-ff <本次main派发完整40位哈希>`；严禁 `reset`/`rebase`/`git push`）
- **允许改动路径**：`frontend/**`、`docs/handoff/antigravity.md`
- **禁止改动路径**：`backend/**`、`scripts/**`、`docs/`（除 `docs/handoff/antigravity.md`）、`AGENTS.md`、`README.md`、`.gitignore`、`archive/`、`roles/`、`winter`
- **返修内容（`M2-UX1-R1-P2-1`）**：
  1. 将 `frontend/src/index.css:6-8` 中 `html, body` 的 `overflow-x: hidden;` 改为 `overflow-x: clip;`，确保真实 Chrome / Safari 中桌面端关系条 `lg:sticky lg:top-2` 与 `<lg` 顶栏 `sticky top-0` 吸顶生效且仍裁切横向溢出。
  2. 在 `frontend/src/__tests__/knowledgeTree.test.tsx` 补充回归断言（如读取 `src/index.css` 断言 `html, body` 使用 `overflow-x: clip` 且不再出现 `overflow-x: hidden`），遵循**先红后绿**流程（先确认在修复前失败，修复后转绿）。
- **验证与回执**：在 `frontend/` 下运行 `npm run typecheck`、`npm run test`、`npm run build`（并确认生产 CSS 产物中 `html,body` 含 `overflow-x:clip`）、运行时源码硬编码主机/CDN 与 `rehype-raw` 扫描、`git diff --check`。先提交实现与测试，再追加 `docs/handoff/antigravity.md` 并提交；汇报实现与交接完整 40 位哈希、先红后绿证据、命令与退出码、通过/失败/跳过数、未验证项与风险；严禁 `git push`。

### M2-FE-UX1-R3 · 测试工作目录兼容

交接 60a4292，复审 PASS，记录见 integration a5b393b。原派单交给独立 Codex gpt-6.2-sol 前端会话。基于 dev/frontend 708990d 合并本次 main 派单。仅允许 frontend/src/__tests__/knowledgeTree.test.tsx 与 docs/handoff/antigravity.md。API v1.1。修复 P3，根目录 frontend/node_modules/.bin/vitest run --root frontend knowledgeTree.test.tsx 与 frontend 内运行均通过，检查类型与 diff，分别提交测试和交接。

---

## 派发模板

每项任务记录唯一 ID、目标、前置任务、责任方、允许改动路径、契约版本、验收条件、测试要求、阻塞项及交付提交。派发记录所在的 `main` 提交作为基线，用 `git log -1 --format=%H main -- docs/TASKS.md` 查询最新看板提交，历史任务按 ID 查派发提交。

状态依次为草拟、已派发、进行中、待审查、待验收、已完成。出现阻塞或需要返修时注明原因及责任方。只有主仓库的协调者更新看板，子分支通过各自交接文档报告进度。

### M3-BE-R1 · 复审通过

独立后端会话基于 2acb05f 按原路径返修。首轮复审定位附件发布中途失败的遗留文件 P1，补充受控回收、关键字段校验、慢上传并发验证、附件往返、性能与全量回归。

### M3-FE-R1 · 复审通过

独立前端会话基于 0c01ce0 按原归属修复 PDF 斜向滚动误翻页 P2、增加手势与周日周竞态及联动测试，落实性能优化、备份交互异常处理、触控与加载体验。

### M3-FE-R2 · 复审通过

前端原范围 d9cd27a 起，补 PDF 分块加载失败局部处理和重试、触控尺寸与回归。

### M3-BE-R2 · 复审通过

后端 d4d13fa 起原路径。协调验证发现在旧版样本库恢复后原任务数仍为 122，预期 121。P1 排查、修复、添加写后回读与跨版本恢复回归。

### M3 集成复审首轮返修 · 复审通过

基线 8074524。独立全栈复审发现 P1 两项、P2 两项。M3-BE-R3 后端 e33c948 起负责重复 PDF 引用、提交后清理失败返回及计时业务校验。M3-FE-INT-R1 前端 13f90f9 起限 vite.config.ts、Backup.tsx 和相应测试，修开发代理及清理提示。M3-FE-R3 前端仅阅读器失败刷新与相关测试和前端交接，两会话文件隔离。

### M3-BE-R4 · 复审通过

独立后端全栈审后修改，以 c32df48 为起点，限 backend/** 和后端交接。c2ac06c 全栈只读复审 P2 慢速下载阻塞普通请求，要求仅快照生成时独占，补暂停发送与读请求并发测试。

### M3-BE-R5 · 复审通过

后端 da4cec4 原范围。dd04887 全栈复审 P2，上限 ZIP 开销超过 2 MiB，补上传余量、错误提示和边界回归。

### V1-FE-PDF-1 · 已完成（用户已验收）

用户指定 Hermes Sonnet 5.6 独立前端会话，dev/frontend 从 0c779ff 快进至派单，限 frontend/src/components/PdfPreviewModal.tsx、对应测试与 docs/handoff/antigravity.md。接口 v1.1。补齐 PDF 阅读区双指缩放，保护翻页、滚动和取消，保留小屏按钮。类型、测试、构建、浏览器验证和全新独立只读复审后等待验收。

2027-01-02 用户确认 PDF 双指缩放通过，授权合入 main 并推送 GitHub。实现 5d68e73，交接 b6dc623，集成 84669ab。独立静态复审通过，前端 109 项通过。
