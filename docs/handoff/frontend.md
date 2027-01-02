# 前端交付

本文件原名 `antigravity.md`，自 OPS-004（Muse 试运行角色调整）起改为与模型无关的 `frontend.md`。下方历史记录中的旧文件名与旧角色称谓为当时事实，保留不改写；新记录一律追加到本文件。按任务 ID 追加，保留历史。

## 记录模板

- 日期、任务 ID、状态、负责人
- 基线提交与接口版本
- 实现提交、改动摘要、测试命令、结果、未验证项与返修记录
- 阻塞项、下一步及接收人

## 2026-12-31 · M1-FE · 待集成与审查

- **日期 / 任务 ID / 状态 / 负责人**：2026-12-31｜`M1-FE`｜待集成与审查｜Antigravity 前端（`dev/frontend`）
- **基线提交与接口版本**：基线 `279316e`（`279316e88534bb7010be4e0e32aee3cc5cd0e4c7`）｜契约版本 `API v1.0`（见 `docs/API.md`）
- **实现提交**：`a614282`（`a6142827e2921b088a211f2225e89fabbefc0448`）
- **改动范围确认**：严格仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；未修改 `backend/**`、`scripts/**` 或其他共享文档；未执行 `git push`。

### 改动摘要

- 初始化 Vite 6 + React 18 + TypeScript 5 + Tailwind CSS 3 + Vitest 2 工程（`frontend/`），`frontend/vite.config.ts` 仅用于 `--dev` 联调代理 `/api` → `http://127.0.0.1:8000`；`frontend/vitest.config.ts` 独立拆分以避免 `vite@6` 与 `vitest@2` 类型冲突。
- `src/api/types.ts`、`src/api/client.ts`：完整实现 API v1.0 全部 18 个端点封装与统一错误结构 `ApiError`（`error.code` / `error.message` / `error.details`），**严格使用相对路径 `/api/v1`**，源码零硬编码 `localhost` 或 IP。
- `src/components/Layout.tsx`：桌面端（≥1024px）固定侧栏 + 平板/iPad（<1024px）顶部五标签触控导航（核心按钮 ≥`44×44px`），实时展示 `GET /api/v1/health` 服务状态。
- **今日总览（`DashboardPage.tsx`）**：今日任务进度、今日/累计学习时长、活跃学习天数、「核心必学」与「全部知识树」双进度条、按领域进度卡片（点击跳对应领域筛选）、今日任务预览与快捷记时长弹窗。
- **科研知识树（`KnowledgeTreePage.tsx`、`TreeGraphView.tsx`、`TreeListView.tsx`、`NodeDetailDrawer.tsx`、`NodeFormModal.tsx`）**：
  - 筛选栏支持领域、优先级、掌握状态、关键字搜索与空状态清除筛选。
  - 双视图切换：纯 SVG+DOM 分层 DAG 图谱视图（支持拖拽平移、放大/缩小/适应画布/重置、选中高亮前置未掌握虚线/已掌握绿线与后继蓝线）与按领域分组列表视图。
  - 节点详情抽屉完整展示全部 10 个核心教学字段；高亮提示未掌握前置（支持点击跳转），**绝不禁用**任何操作；支持手动切换四档掌握状态（展示后端 `warning`）、新增/编辑/删除节点、一键创建今日任务与记录学习时长。
- **每日任务（`TasksPage.tsx`、`TaskFormModal.tsx`）**：支持按日期切换、全部日期视图、状态与节点筛选、增删改查、前置未掌握温和提醒不阻断；任务标为 `done` 且后端返回 `mastery_reminder: true` 时展示温和提示引导查看掌握标准，**前端严禁自动调用修改节点掌握状态接口**。
- **学习记录（`StudyLogsPage.tsx`、`StudyLogFormModal.tsx`）**：支持日期/节点/任务筛选、累计时长展示、快速预设（15/30/45/60/90 分钟）录入与删除确认。
- **数据管理（`DataManagementPage.tsx`）**：支持知识树 JSON 导出（含/不含进度、在线预览与下载）、JSON 导入（文件上传或粘贴、`merge`/`replace`、`preserve_progress`，完整展示 `CYCLE_DETECTED` 环路径与校验错误）、默认 BCI 模板 `merge`/`replace` 恢复、M1 全量基础数据快照 JSON 下载。

### 测试报告

| 验证项 | 执行命令（于 `frontend/`） | 结果 |
|---|---|---|
| TypeScript 类型检查 | `npm run typecheck`（`tsc --noEmit`） | 通过（0 错误） |
| 关键交互单测 | `npm run test`（`vitest run`） | 通过（`Test Files 5 passed (5)`，`Tests 12 passed (12)`，耗时 982ms） |
| 生产构建 | `npm run build`（`tsc --noEmit && vite build`） | 通过（输出 `dist/index.html`、`dist/assets/index-CvYJ03Ni.css` 30.77 kB、`dist/assets/index-DJN5v_Du.js` 277.19 kB） |
| 硬编码主机扫描 | `grep -rnE "localhost\|127\.0\.0\.1\|0\.0\.0\.0\|http://[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+" src` | 通过（`NO_HARDCODED_HOST`，0 匹配） |

- **测试覆盖文件**：`dashboard.test.tsx`（2）、`dataManagement.test.tsx`（3）、`knowledgeTree.test.tsx`（2）、`studyLogs.test.tsx`（2）、`tasksAndMastery.test.tsx`（3）。
- **未验证项**：
  1. 与 `M1-BE` 真实 FastAPI + SQLite 服务的端到端联调（待 `M1-INT` 集成后实测）；
  2. 真机 iPad Chrome 触控手感、软键盘遮挡及 Tailscale Serve HTTPS 访问验证；
  3. 30+ 节点真实 BCI 初始种子在图谱视图下的视觉密度与排版微调。

### 已知问题与边界限制

1. `npm install` 提示上游依赖树存在 8 条审计告警（多来自开发期工具链 `jsdom`/`vitest` 等），未执行破坏性 `npm audit fix --force`；后续按需统一评估升级。
2. 知识树图谱视图当前采用确定性分层布局 + 指针拖拽平移/按钮缩放，未引入双指捏合缩放手势；iPad 竖屏场景推荐使用「列表视图」快速浏览。
3. 本里程碑不含 Markdown/LaTeX 笔记、PDF 上传预览、周目标、专注计时器、图表趋势与完整恢复（属 M2/M3 范围）。

### 启动与预览方式

- **开发联调模式（需后端运行于 `127.0.0.1:8000`）**：
  ```bash
  cd /home/canjia/Projects/Winter-OS/worktrees/frontend/frontend
  npm install
  npm run dev
  ```
  浏览器访问 `http://127.0.0.1:5173`，Vite 将自动代理 `/api/*` 至后端。
- **构建产物（供 FastAPI 单源托管 `frontend/dist`）**：
  ```bash
  cd /home/canjia/Projects/Winter-OS/worktrees/frontend/frontend
  npm run build
  ```
- **仅预览构建静态资源**：`npm run preview`（无后端代理时 API 请求将返回连接错误）。

### 人工验收清单（待 `M1-INT` 集成后端后逐项核对）

1. **今日总览**：首页正确显示今日任务数、今日/累计时长、活跃天数、「核心必学」与「全部知识树」双进度条；点击任意领域卡片跳转到对应领域筛选后的知识树。
2. **知识树筛选与双视图**：分别按 8 个领域、优先级、掌握状态、关键字筛选并清除筛选；切换「图谱视图」与「列表视图」，图谱支持拖拽平移、放大/缩小/适应画布/重置。
3. **10 个教学字段与前置提醒不锁定**：打开存在未掌握前置的节点详情，确认 10 个字段齐全、前置节点可点击跳转，且「学习中 / 已掌握」「创建今日任务」「记录学习时长」按钮均未禁用；修改掌握状态后能看到后端提醒 `warning`。
4. **每日任务与掌握解耦**：新建关联未掌握节点的任务 → 记录学习时长 → 标为完成；确认弹出温和提示（「未自动修改掌握状态」），回到节点详情确认 `mastery_status` 仍保持原值。
5. **学习记录**：录入与删除学习记录，确认筛选累计时长及关联任务 `actual_minutes` 同步变化。
6. **数据管理**：导出知识树 JSON（含/不含进度）；粘贴非法 JSON 或含环 JSON 导入时能清晰看到错误码/提示及环路径；`merge` 导入正常生效；恢复默认模板与下载 M1 全量 JSON 快照可用。
7. **桌面与 iPad 响应式布局**：分别在桌面宽度（≥1280px）和 iPad 宽度（768px / 1024px）检查无横向溢出，核心按钮触控区域舒适。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话**，等待 `M1-BE` 交付后在 `integration` 工作区执行 `M1-INT` 合入、端到端联调与独立 Codex（`gpt-6.3-astra`）只读审查。

## 2026-12-31 · M1-FE-R1 · 待重新集成与复审

- **日期 / 任务 ID / 状态 / 负责人**：2026-12-31｜`M1-FE-R1`｜待重新集成与复审｜Antigravity 前端（`dev/frontend`）
- **起点与同步**：原起点 `9c3b48307900c8b3dc89a85aedcbb96dc2052c6d`；通过 `git merge --no-ff 27ec43efa6a28fc7af0a2b179e066dec76baa3cf` 同步 R1 派单与契约澄清（D-007），合并提交 `5e45946250750c848fc69c7f6b327c4fc498de9d`。
- **契约版本**：`API v1.0`（含 D-007 语义澄清；严格使用相对路径 `/api/v1`）。
- **实现提交**：`e63de1829043365385a791032519bbf85cd22d0f`
- **改动边界**：严格仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；未修改 `backend/**`、`scripts/**` 或其他共享文档；未执行 `git push` / `reset` / `rebase`。

### 缺陷修复与改动路径

| 编号 / 事项 | 改动文件 | 修复说明 |
|---|---|---|
| `M1-P1-001`（主责） | `frontend/src/components/NodeFormModal.tsx`、`frontend/src/components/TaskFormModal.tsx`、`frontend/src/__tests__/formPatchDiff.test.tsx` | 编辑态 `PATCH` 仅提交相对初始值实际变更的字段（保留显式清空 `node_id: null`、显式 `0` 值与主动状态变更，未修改任何字段时直接关闭不发空请求）；创建态保持完整 `POST`；补齐表单 `id`/`htmlFor` 绑定并断言真实请求体不含未修改字段。 |
| `M1-P1-002` | `frontend/src/pages/TasksPage.tsx`、`frontend/src/__tests__/tasksAndMastery.test.tsx` | 任务状态变更后按最新筛选条件同步过滤本地状态并重新调用 `loadData()` 刷新列表、计数与空状态，保留 `mastery_reminder` 且严禁自动修改节点掌握状态；筛选下空态区分文案并提供「清除筛选」；PATCH 失败时保持原任务与按钮可用、不弹出 `mastery_reminder`。 |
| `M1-P1-003` | `frontend/src/pages/StudyLogsPage.tsx`、`frontend/src/__tests__/studyLogs.test.tsx` | 明确区分「当前显示 X 条」与「全部筛选结果累计时长」（统计全部匹配记录，不受列表上限影响）；达到 `limit=100` 时显示中性提示「列表最多显示最近 100 条记录……请缩小日期范围或添加筛选条件」，不断言必有更多记录。回归覆盖 `0 / 1 / 99 / 100 / 101 / 200` 条及缩小筛选条件后提示消失。 |
| `M1-P2-001`（主责） | `frontend/vite.config.ts`、`frontend/src/__tests__/viteConfig.test.ts` | Vite `/api` 代理目标改为 `` `http://127.0.0.1:${process.env.WINTER_PORT || '8000'}` ``；业务源码保持相对路径 `/api/v1`。单测验证默认 `8000` 与自定义端口 `8123`。 |
| `M1-P2-002` | `frontend/src/pages/TasksPage.tsx`、`frontend/src/__tests__/tasksAndMastery.test.tsx` | 任务卡片内关联节点、未掌握前置跳转、标为完成/改回待办/开始进行、记时长、编辑、删除及掌握提醒操作按钮统一设置为至少 `44×44` CSS px（`min-h-[44px] min-w-[44px]`）。 |
| `M1-P2-004` | `frontend/src/api/client.ts`、`frontend/src/pages/KnowledgeTreePage.tsx`、`frontend/src/pages/TasksPage.tsx`、`frontend/src/pages/StudyLogsPage.tsx`、`frontend/src/__tests__/{knowledgeTree,tasksAndMastery,studyLogs}.test.tsx` | `api/client.ts` 支持透传 `AbortSignal` 与 `isAbortError`；三页均加入 `AbortController` + 单调请求序号（`KnowledgeTreePage` 对筛选列表请求与完整目录请求分别独立防乱序）；可控延迟逆序成功/失败测试验证旧请求不覆盖新列表、目录、错误或加载状态。 |
| 防连点核查 | `frontend/src/components/StudyLogFormModal.tsx`、`frontend/src/__tests__/studyLogs.test.tsx` | 已有 `disabled={submitting}`，补强 `submittingRef` 同步防抖锁避免极短时间内二次触发表单提交；延迟 Promise 连点测试断言仅发送 1 次 `POST /api/v1/study-logs`。 |

### 验证报告

工作目录：`/home/canjia/Projects/Winter-OS/worktrees/frontend/frontend`

| 验证项 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| TypeScript 检查 | `npm run typecheck` | `0` | 通过（0 错误） |
| Vitest 单元与交互测试 | `npm run test` | `0` | `Test Files 7 passed (7)`｜`Tests 36 passed (36)`｜0 failed｜0 skipped（耗时 1.50s） |
| 生产构建 | `npm run build` | `0` | 通过（`dist/index.html` 0.50 kB、`dist/assets/index-CK975aYX.css` 30.77 kB、`dist/assets/index-B9OGWzdm.js` 283.66 kB） |
| 硬编码主机扫描（运行时源码） | `grep -rnE "localhost\|127\.0\.0\.1\|0\.0\.0\.0\|http://[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+" --exclude-dir=__tests__ src` | `0` | 通过（`NO_HARDCODED_HOST_IN_RUNTIME_SRC`，仅 `src/__tests__/viteConfig.test.ts` 断言代理配置含 `127.0.0.1`） |
| 视口触控热区实测（无头 Chrome） | `python3 <scratch>/measure_touch_targets.py`（基于 `frontend/dist` 与本地 mock `/api/v1/*`） | `0` | 在 `768×1024`、`820×1180`、`1024×768` 三个视口均无横向溢出（`scrollWidth === innerWidth`），任务卡全部按钮实测尺寸：关联节点 `166×44`、未掌握前置 `146×44`、标为完成 `98×44`、开始进行 `74×44`、记时长 `80×44`、编辑 `44×44`、删除 `44×44`（单位：CSS px） |

### 未验证项与风险

1. **真实后端端到端联调待 `M1-INT-R1`**：尚未与 `M1-BE-R1` 真实服务（含 `scripts/start.sh --dev` 自定义 `WINTER_PORT` 联调与双客户端交叉 PATCH 读写）完成联合验证。
2. **真机与私网验证**：768/820/1024px 测量基于桌面无头 Google Chrome，真机 iPad Chrome 触控手感、软键盘遮挡与 Tailscale Serve HTTPS 访问仍需人工验收。
3. **已知契约限制**：按 D-007，同一字段并发写冲突（需乐观锁/版本控制）暂不纳入 v1.0，记为 M1 已知限制；弱网响应丢失导致的重复提交学习记录纳入人工验收核对。
4. **遗留依赖提示**：`npm install` 既有上游开发依赖审计告警未变更（未执行破坏性 `npm audit fix --force`）。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话**，待 `M1-BE-R1` 回执后在 `integration` 工作区执行 `M1-INT-R1` 重新集成、隔离回归验证与独立 Codex（`gpt-6.3-astra`）只读复审。

## M1-FE-R2 · 2026-12-31 · Codex 返修交付，待独立复审

工作区 `/home/canjia/Projects/Winter-OS/worktrees/frontend`，dev/frontend 干净起点 `96afd422d9ca3d7394c826bce8c800a3b677147c`。执行 `git merge --no-ff e650369e3d50afbb1983b419639662f965942d8e --no-edit` 成功，合并提交 `2c09029be23d6d3d854a760eeabb44b0f8fccd57`。实现及测试 `0651c0051498f9dd2ee4db8f4799b08f5c07d055`，维持 API v1.0 相对路径 /api/v1。

- M1-P1-001 · frontend/src/components/NodeFormModal.tsx 和 frontend/src/__tests__/formPatchDiff.test.tsx。保存三个教学文本框的初始快照，只解析改动框并核对数组差异。覆盖混合条目、模拟另一客户端修改、仅改标题、未改保存及主动改学习要点。原有零值、解除关联和状态测试通过。
- M1-P2-004 · frontend/src/pages/{TasksPage,StudyLogsPage,KnowledgeTreePage}.tsx 和 frontend/src/__tests__/{tasksAndMastery,studyLogs}.test.tsx。写后由当前页面 effect 读取最新筛选，保留取消与序号保护。覆盖延迟任务状态修改、日期和节点切换、过期查询失败、任务和学习记录删除。知识树及表单回调同步加固。

### 验证

以下命令均在工作区下 frontend/ 执行。计数顺序为通过 / 失败 / 跳过。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| npm run test -- formPatchDiff tasksAndMastery studyLogs（仅新增测试，未改实现） | 1 | 26 / 7 / 0 |
| npm run test -- formPatchDiff tasksAndMastery studyLogs（修复后） | 0 | 33 / 0 / 0 |
| npm run test | 0 | 43 / 0 / 0，共 7 文件 |
| npm run typecheck | 0 | 无类型错误 |
| npm run build | 0 | 生产构建成功 |

红测证据：仅改标题额外提交三个数组，单条 `["one\ntwo"]` 被拆分，未改保存调用 fetch 一次，单改要点夹带其他字段。状态查询 all → todo → done → todo，期望末次 done。切日期和节点后仍带 task_date=2026-12-31 且丢 node_id=dsp_fft。任务删除期望 4 次查询实际 3 次，学习记录删除只查 limit=100，丢失节点。

运行时扫描（grep 退出 1 表示 0 匹配）：

```sh
grep -rnEi 'localhost|([0-9]{1,3}\.){3}[0-9]{1,3}|\[::1\]|https?://' --exclude-dir=__tests__ --exclude-dir=test src
```

### 启动与验收

集成后从仓库根目录运行 `scripts/start.sh --dev`。人工核对多行节点仅改标题时的 PATCH、无修改零请求、另一客户端更新保留。限速后切换任务日期、状态、节点并完成或删除，核对最后 GET 与列表。核对学习记录删除、知识树保存后筛选一致。

本次仅前端模拟请求验证，未跑后端、真机、真实双客户端或独立复审。知识树及表单保存未单独模拟延迟切筛选。导出测试出现 jsdom 不支持导航提示，未验证真实下载。主动编辑多行框仍逐行解析，同字段并发覆盖按 D-007 保留。交协调者集成并安排全新只读会话复审，未推送。

## M1-FE-R2 · M1-P2-004 补修 · 2026-12-31

工作区 `/home/canjia/Projects/Winter-OS/worktrees/frontend`，dev/frontend 干净起点 `bcfaa72c9d81a63123e10f4722825e72d3a4e31b`。执行 `git merge --no-ff 924e6156e2f6afe72a6dc6ddcc675980083a7998 --no-edit` 退出 0，生成 `218dc4c4fe075c7620939e2330ad4fb88b3440c2`。实现与测试提交 `44c21070b705ac83acad8bda1d5745462d342a8b`。

- frontend/src/pages/TasksPage.tsx、frontend/src/pages/StudyLogsPage.tsx 分离 loadError 和 actionError。筛选与重试仅重置列表错误，发起写入和关闭仅清除操作错误。
- frontend/src/components/StatusBadges.tsx 为 ErrorBanner 增加可选操作说明，保留服务端消息、错误码和详情。API v1.0 与 /api/v1 不变。
- frontend/src/__tests__/lateerror.test.tsx 覆盖任务完成、任务删除和学习记录删除。仅新增测试时，列表先失败的 3 项在第 53 行找不到 current-list-error，写入先失败的 2 项在第 54 行找不到 old-write-error。修后同时可见，关闭操作错误仍可重试列表，列表重试成功也保留未关闭的操作错误。

在上述工作区的 frontend/ 下运行，计数为通过 / 失败 / 跳过。

| 命令 | 退出码 | 结果 |
|---|---|---|
| npm run test -- lateerror（修前） | 1 | 0 / 5 / 0 |
| npm run test -- lateerror（修后） | 0 | 5 / 0 / 0 |
| npm run typecheck | 0 | 通过 |
| npm run test | 0 | 48 / 0 / 0，8 文件 |
| npm run build | 0 | 通过 |

运行时扫描退出 1，零匹配。

```sh
grep -rnEi 'localhost|([0-9]{1,3}\.){3}[0-9]{1,3}|\[::1\]|https?://' --exclude-dir=__tests__ --exclude-dir=test src
```

集成后从根目录运行 `scripts/start.sh --dev`。人工验收时分别延迟任务 PATCH 和学习记录 DELETE，切换筛选并模拟 GET 与写入先后失败，核对操作对象、关闭按钮及列表重试。每页仅保留一条操作错误。未验证真实网络、真机、后端及独立复审。导出测试仍有 jsdom 导航未实现提示。未推送，待协调者集成。

## M1-FE-R3 · M1-P2-005 · Codex 返修

- dev/frontend 起点 42325bfbe7282761dc9680abae9014ebe80cc0db，git merge --no-ff bb6be09cd2999b9382786f5db9e64f396c952c7a 成功，合并提交 dcf256ed18b8b12e00eccaca685e681f9249697e。实现与测试 4d0ef7e7778e31f134bdc08bcfb5f785fd286321。
- frontend/src/components/NodeDetailDrawer.tsx 按节点和会话代次隔离写入结果，切换或关闭时清理状态，重试复用可取消加载。frontend/src/pages/KnowledgeTreePage.tsx 仅关闭仍选中被删节点的抽屉。保留成功刷新与删除提示，API v1.0 相对路径 /api/v1 未变。
- frontend/src/__tests__/knowledgeTree.test.tsx 新增 PATCH、DELETE、重试各成功与失败两例。以下命令均在 frontend/ 执行，计数依次为通过/失败/跳过。
- npm run test -- knowledgeTree -t M1-P2-005 原实现退出 1，0/6/3。输出摘要为 6 failed | 3 skipped (9)，新节点按钮禁用或仍显示删除中、旧警告或错误残留、删除后 dialog 消失、重试后找不到 NumPy 标题。修复后同命令退出 0，6/0/3，其余三例因过滤跳过。
- npm run typecheck 退出 0，npm run test 退出 0（8 个文件，54/0/0），npm run build 退出 0。运行时主机扫描如下，rg 退出 1 表示零命中。

```sh
rg -n -i 'https?://|wss?://|localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]' src -g '!**/__tests__/**' -g '!**/test/**'
```

- 验证使用模拟 fetch，未覆盖真实后端、浏览器与 iPad、同一节点关闭重开时的延迟响应。切换不会撤销已发出的写请求。待协调会话执行 M1-INT-R3 集成、代理与单源冒烟及全新只读 Codex 独立复审。

## 2026-12-31 · M2-FE-1 · 待 Step 1 独立快速复审

- **日期 / 任务 ID / 状态 / 负责人**：2026-12-31｜`M2-FE-1`｜待 Step 1 独立只读 agy 快速复审｜Antigravity 前端（`dev/frontend`）
- **基线同步与接口版本**：从 `1b93881914c67e89e3d3cd5a148cbbd3b9c7ff28` 快进合并（`git merge --ff-only fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`）至基线 `fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`｜契约版本 `API v1.1`（Step 1）
- **实现提交**：`a2f0c7ab348a751db947a337303ab0bbbde73b09`
- **改动边界**：严格仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；未修改 `backend/**`、`scripts/**` 或其他共享文档；未执行 `git push` / `reset` / `rebase`；未开发 Step 2 页面。

### 改动摘要

- **依赖与类型配置（`frontend/package.json`、`package-lock.json`、`tsconfig.json`、`src/vite-env.d.ts`）**：新增 `react-markdown`、`remark-math`、`rehype-katex`、`katex`、`pdfjs-dist`（**不含** `rehype-raw`）；补充 `vite/client` 类型声明以支持本地 `?url` Worker 导入。
- **API v1.1 类型与客户端封装（`src/api/types.ts`、`src/api/client.ts`、`src/constants/labels.ts`、`src/components/StatusBadges.tsx`、`src/utils/format.ts`）**：
  - 扩展 `KnowledgeNodeDetail`（`note_md`、`note_updated_at`、`linked_papers`），新增 `ReadingStatus`、`Paper`、`NodeNoteResponse`、文献筛选/CRUD 类型；
  - 封装 `updateNodeNote`、`getPapers`、`getPaper`、`createPaper`、`updatePaper`、`deletePaper`、`getPaperPdfUrl`、`uploadPaperPdf`（`FormData` 字段 `file`，保留 `413`/`422` `ApiError`）、`deletePaperPdf`，全部严格使用相对路径 `/api/v1/...`；
  - 新增 `READING_STATUS_META` / `ReadingStatusBadge`、`MAX_PDF_SIZE_BYTES`（50 MiB）、`formatFileSize`、`isSafeHttpUrl`（基于 `new URL()` 校验协议，零硬编码协议前缀）。
- **安全 Markdown + LaTeX 渲染与本地 PDF.js 加载（`src/components/MarkdownRenderer.tsx`、`src/utils/pdfjs.ts`）**：
  - 使用 `react-markdown` + `remark-math` + `rehype-katex` + `katex/dist/katex.min.css`，**禁用 `rehype-raw`**，通过 `urlTransform` 与自定义 `a` 组件拦截危险协议；将 `MARKDOWN_COMPONENTS` 与插件数组提升至模块作用域，避免状态刷新导致节点重建与闪断；
  - 动态导入 `pdfjs-dist` 与 `pdfjs-dist/build/pdf.worker.min.mjs?url` 走本地 Vite 打包，不依赖外网 CDN。
- **节点详情抽屉笔记与关联文献（`src/components/NodeDetailDrawer.tsx`）**：
  - 新增 Markdown + LaTeX 学习笔记区，支持 `编辑` / `预览` / `分栏`（桌面）切换（非空笔记默认预览、空笔记默认编辑），展示未保存/保存中/已保存（含更新时间）状态；
  - 复用 `activeNodeIdRef` 与 `sessionRef` 保护 `PUT /api/v1/nodes/{id}/note` 会话代次，切节点/重开不串稿，且同节点重载时保留未保存草稿；
  - 增加 `beforeunload` 与内联确认条（`继续编辑` / `放弃修改并离开`），防止关闭抽屉、切节点或跳文献时丢失未保存修改；
  - 展示 `linked_papers` 列表，点击跳转文献库定位对应文献。
- **科研文献库与导航接入（`src/components/Layout.tsx`、`src/App.tsx`、`src/pages/KnowledgeTreePage.tsx`、`src/pages/PapersPage.tsx`、`src/components/PaperFormModal.tsx`、`src/components/PdfPreviewModal.tsx`）**：
  - 新增 `/papers` 路由与侧栏/移动端顶部导航项（`min-h-[44px]`），支持 `?paper=` 定位高亮与 `?node=` 筛选；
  - `PapersPage` 支持 `reading_status`、`node_id`、`tag`（含点击卡片标签筛选）、`q` 筛选，保留 `AbortController` + 请求序号防乱序与 `loadError`/`actionError` 分离；空数据态区分「无匹配文献」与「文献库暂无文献」；
  - `PaperFormModal` 实现最小差量 `PATCH`（支持显式清空 `node_id: null` / `year: null`、无修改零请求）、`submittingRef` 防连点、摘要 Markdown+LaTeX 预览与未掌握前置温和提示（不阻断保存）；阅读状态切换严禁调用节点 `PATCH`；
  - PDF 管理提示 50 MiB 与 `.pdf` 限制，前端预拦超 50 MiB 文件并完整展示后端 `413`/`422` `error.message`；支持上传、替换、删除 PDF；
  - `PdfPreviewModal` 使用 `pdfjs-dist` Canvas 渲染（适配 `devicePixelRatio`），翻页/缩放/重置按钮热区 `min-h-[44px] min-w-[44px]`，正确销毁与取消任务，并在顶栏与错误降级界面始终提供相对路径「新标签页打开原始 PDF」兜底入口。
- **回归测试与新测试（`src/__tests__/fixtures.ts`、`knowledgeTree.test.tsx`、`nodeNotes.test.tsx`、`papers.test.tsx`）**：
  - 补齐 M1 R3 两项非阻断抽屉回归测试：同一节点关闭重开后旧 `PATCH` 成功/失败与 `DELETE` 失败不污染新会话；跨节点切换且新节点写请求挂起时旧请求返回不提前解除新节点按钮禁用态；
  - 覆盖笔记编辑/保存/KaTeX 渲染、XSS（`<script>` / `<img onerror>`）拦截、未保存离开提醒与切节点不串笔记、`linked_papers` 跳转；
  - 覆盖文献筛选/CRUD/显式清空 `null`/未掌握前置提醒/空数据态/摘要 XSS、PDF 上传 `413`/`422` 与超限提示/替换/删除、PDF.js 预览翻页缩放/失败降级与兜底入口。

### 验证报告

工作目录：`/home/canjia/Projects/Winter-OS/worktrees/frontend/frontend`

| 验证项 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| TypeScript 检查 | `npm run typecheck` | `0` | 通过（0 错误） |
| Vitest 单元与交互测试 | `npm run test` | `0` | `Test Files 10 passed (10)`｜`Tests 67 passed (67)`｜0 failed｜0 skipped（耗时 2.82s） |
| 生产构建 | `npm run build` | `0` | 通过（输出含本地 `dist/assets/pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB、`dist/assets/pdf-AVAxhmeW.js` 501.34 kB、`dist/assets/index-BOvyzAS3.js` 735.49 kB 及全套 KaTeX 字体） |
| 运行时源码硬编码主机扫描 | `grep -rnEi 'localhost\|([0-9]{1,3}\.){3}[0-9]{1,3}\|\[::1\]\|https?://\|wss?://' --exclude-dir=__tests__ --exclude-dir=test src` | `1`（零匹配） | 通过（0 匹配） |
| `rehype-raw` 禁用检查 | `grep -rn "rehype-raw" package.json src` | `1`（零匹配） | 通过（0 匹配） |

### 未验证项与风险

1. **真实后端端到端联调待集成验证**：当前全部 Vitest 验证均基于 mock `fetch` 与 mock `loadPdfJs`，尚未与 `M2-BE-1` 真实 FastAPI + SQLite + PDF 磁盘存储完成联合测试。
2. **真机 iPad Chrome 与真实 PDF 渲染**：Canvas 清晰度、大体积 PDF（接近 50 MiB）内存占用、软键盘遮挡、移动端 6 项导航（`grid-cols-3 sm:grid-cols-6`）及 Tailscale Serve HTTPS 访问待真机人工验收。
3. **构建分包提示**：`vite build` 提示 `index`（735 kB）与 `pdf`（501 kB）主包超过 500 kB 建议阈值（KaTeX 与 Markdown 解析器体积导致，不影响功能与本地部署；后续 Step 2/M3 可按需配置 `manualChunks`）。
4. **上游依赖审计提示**：`npm install` 报告 12 条上游依赖树审计告警（未执行破坏性 `npm audit fix --force`），待里程碑收官阶段统一评估。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话**，待 `M2-BE-1` 回执后按 D-009 / D-011 新开**全新独立只读 Antigravity（agy）会话**执行 Step 1 快速复审。

## 2026-12-31 · M2-FE-2 · 待 Step 2 独立快速复审

- **日期 / 任务 ID / 状态 / 负责人**：2026-12-31｜`M2-FE-2`｜待 Step 2 独立只读 agy 快速复审｜Antigravity 前端（`dev/frontend`）
- **基线同步与接口版本**：从 `e4670f459fae6bbf94a2e38f38653f7c159b4a0f` 执行 `git merge --no-ff 05e370106da6a4debbb03fc2731be996b622bbd3 --no-edit` 生成合并提交 `ff1f35686e7bad300627d31af4cf462def8c6067`｜契约版本 `API v1.1`（全量）
- **实现提交**：`8dee515163be3287bdad9271712a81ce3cdfa260`
- **改动边界**：严格仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；未修改 `backend/**`、`scripts/**` 或其他共享文档；未执行 `git push` / `reset` / `rebase`；所有 API 请求严格使用相对路径 `/api/v1/...`。

### 改动摘要

- **Step 1 非阻断问题收口（`M2-S1-P2-1` / `M2-S1-P2-2`）**：
  - `src/components/MarkdownRenderer.tsx`：`safeUrlTransform` 收紧为 `(trimmed.startsWith('/') && !trimmed.startsWith('//'))`，拦截协议相对链接 `//...`；`nodeNotes.test.tsx` 增补断言。
  - `src/utils/pdfjs.ts`：`loadPdfJs()` 在 `.catch` 中清空 `cachedPdfJs = null`，避免瞬时导入失败永久卡死预览；新增 `pdfjsLoader.test.ts` 验证同一模块实例失败后重试恢复。
- **API v1.1 类型、常量、工具与客户端封装（`src/api/types.ts`、`src/api/client.ts`、`src/constants/labels.ts`、`src/components/StatusBadges.tsx`、`src/utils/format.ts`）**：
  - 补齐 `WeeklyGoal`、`FocusSession`、`Reflection`、`LearningAnalyticsResponse` 全部枚举/请求/响应类型与 `FullExportData` v1.1 可选字段；
  - 封装每周目标 CRUD、专注计时列表/启动/结束/取消、每日/每周复盘查询/保存/删除与学习统计分析（全部支持 `AbortSignal`）；
  - 新增本地日期周次工具 `getWeekStartDateString`、`shiftWeekStartString`、`formatWeekRange`、`formatTimerClock` 以及状态徽章 `GoalStatusBadge`、`FocusStatusBadge`。
- **8 项对称导航与路由（`src/components/Layout.tsx`、`src/App.tsx`）**：
  - 接入 `/focus`（专注计时）与 `/plan`（计划与复盘），总计 8 项；移动端顶部导航改为 `grid-cols-4` 对称 2×4，全部导航项热区 `min-h-[44px]`。
- **专注计时页（`src/pages/FocusPage.tsx`）**：
  - 支持番茄钟（预设 25/45/60 及自定义 1–180 分钟）与正计时模式；可选关联知识节点与任务；
  - 启动/刷新自动恢复 `active_session`，基于 `started_at` 实时计算流逝/倒计时/超时时间；
  - 结束弹窗可微调实际分钟（1–1440）、日期与总结，调用 `/finish` 后明确提示「已写入学习记录，未自动修改知识掌握状态」（严禁调用节点 `PATCH`）；
  - 取消会话不记日志；遇 `409 CONFLICT` 展示错误码并自动刷新恢复当前运行中会话；读写错误分离（`loadError` / `actionError`）；底部展示近期专注记录。
- **计划与复盘页（`src/pages/PlanReviewPage.tsx`、`src/components/WeeklyGoalFormModal.tsx`）**：
  - 上半区「每周目标」：按周切换、状态筛选、新增/编辑（最小差量 `PATCH`，支持显式清空 `node_id: null` 与 `target_minutes: 0`）/删除、`actual_minutes / target_minutes` 进度条与空状态；
  - 下半区「每日 / 每周复盘」：切换每日/每周与日期/周次，复用 `MarkdownRenderer`（禁用 `rehype-raw`）支持编辑/预览/分栏、心情标记、保存/删除、会话代次防串稿、`beforeunload` 与内联未保存提醒、历史复盘快速跳转。
- **今日总览升级（`src/pages/DashboardPage.tsx`）**：
  - 接入 `GET /api/v1/analytics/learning`（默认 `14天`，支持 `7天 / 14天 / 30天` 切换，独立 `AbortController` 与请求序号保护）；
  - 使用纯轻量 SVG 渲染每日学习分钟柱状图（含 `0` 分钟空态与 `<title>` 提示），纯 CSS 渲染按领域时长横向分布条（点击跳对应领域知识树），新增连续学习天数（`current_streak_days`）与文献阅读状态卡片；
  - 存在 `active_session` 时顶部展示运行中专注会话快捷入口（跳转 `/focus`）。
- **数据管理升级（`src/pages/DataManagementPage.tsx`）**：
  - 更新全量基础数据导出说明为 `export_version: "1.1"`，列明已含笔记、文献元信息、每周目标、专注记录与复盘，并明确**不含 PDF 二进制本体**。
- **测试补齐（`src/__tests__/fixtures.ts`、`nodeNotes.test.tsx`、`pdfjsLoader.test.ts`、`focusPage.test.tsx`、`planReview.test.tsx`、`dashboard.test.tsx`、`dataManagement.test.tsx`）**：
  - 覆盖 `M2-S1-P2-1`（`//...` 拦截）、`M2-S1-P2-2`（失败清空缓存后重试恢复）；
  - 覆盖专注计时启动/恢复/结束不改掌握/取消/409、每周目标 CRUD 与最小差量 `PATCH`、复盘编辑/预览/KaTeX/XSS/未保存提醒/删除、总览 SVG 统计图与 `7/14/30天` 切换/活跃专注入口/0 分钟空态、导出 v1.1 文案断言。

### 验证报告

工作目录：`/home/canjia/Projects/Winter-OS/worktrees/frontend/frontend`

| 验证项 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| TypeScript 检查 | `npm run typecheck` | `0` | 通过（0 错误） |
| Vitest 单元与交互测试 | `npm run test` | `0` | `Test Files 13 passed (13)`｜`Tests 74 passed (74)`｜0 failed｜0 skipped（耗时 3.01s） |
| 生产构建 | `npm run build` | `0` | 通过（`dist/assets/index-aZQ6G4Cg.js` 789.95 kB、`dist/assets/pdf-AVAxhmeW.js` 501.34 kB、`dist/assets/pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB 及全套 KaTeX 字体） |
| 运行时源码硬编码主机/CDN 扫描 | `grep -rnEi 'localhost\|([0-9]{1,3}\.){3}[0-9]{1,3}\|\[::1\]\|https?://\|wss?://\|cdn\.' --exclude-dir=__tests__ --exclude-dir=test src` | `1`（零匹配） | 通过（0 匹配） |
| `rehype-raw` 禁用检查 | `grep -rn "rehype-raw" package.json src` | `1`（零匹配） | 通过（0 匹配） |

### 调试过程说明

- 首跑 `vitest` 有 2 处测试语法失败：`pdfjsLoader.test.ts` 的 `vi.mock` 工厂引用了顶层变量（改用 `vi.hoisted` + getter 在同一模块实例上验证失败后重试恢复）；`planReview.test.tsx` 中 `userEvent.type` 将 `[坏链接]` 误解析为按键描述符（改用 `fireEvent.change` 注入）。修正后重跑 `74/74` 全通过。

### 未验证项与风险

1. **真实后端端到端联调待集成验证**：当前全部 Vitest 验证均基于 mock `fetch`，尚未与 `M2-BE-2` 真实 FastAPI + SQLite 服务联合实测（包括专注完成事务累加任务时长、跨时区日期边界、导出 v1.1 实际 JSON 字段核查）。
2. **真机 iPad Chrome 与多设备实测**：移动端 2×4 对称导航（`grid-cols-4`）、SVG 柱状图与 30 天标签密度、专注计时后台切屏恢复及软键盘遮挡待真机人工验收。
3. **构建分包提示**：`vite build` 提示 `index`（789.95 kB）与 `pdf`（501.34 kB）超过 500 kB 建议阈值（不影响本地部署与运行，可在 M3 视需要配置 `manualChunks`）。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话**，待 `M2-BE-2` 回执并集成至 `worktrees/integration` 后，按 D-009 / D-011 新开全新独立只读 Antigravity（agy）会话执行 Step 2 快速复审，通过后进入 `M2-INT`。

## 2026-12-31 · M2-FE-2-R1 · Step 2 前端小范围返修，待复审

- **日期 / 任务 ID / 状态 / 负责人**：2026-12-31｜`M2-FE-2-R1`｜待 Step 2 独立只读 agy 快速复审｜Antigravity 前端（`dev/frontend`）
- **起点与基线同步**：从 `9dbcd25a0cabaec37b1a1079c194c604fe53bb65` 执行 `git merge --no-ff e627d4fb083ea547468dfeee1614ea4e73dfc55b --no-edit`，合并提交 `0995486ceea7ccf27255eee3da94327e2ca8fa54`｜契约版本 `API v1.1`
- **实现与测试提交**：`9b4f0733f62fc3b9f8e50b61e64af5c3ebcdca41`
- **改动边界**：严格仅修改 `frontend/src/pages/PlanReviewPage.tsx`、`frontend/src/pages/DashboardPage.tsx`、`frontend/src/__tests__/planReview.test.tsx`、`frontend/src/__tests__/dashboard.test.tsx` 与 `docs/handoff/antigravity.md`；未执行 `git push` / `reset` / `rebase`。

### 缺陷修复摘要

| 缺陷编号 | 级别 | 修复文件 | 修复内容 |
|---|---|---|---|
| `M2-S2-P1-1` | P1 | `frontend/src/pages/PlanReviewPage.tsx`、`src/__tests__/planReview.test.tsx` | `useLayoutEffect([periodType, periodKey])` 同步清空 `contentDraft`/`savedContent`/`moodDraft`/`savedMood`/`reflUpdatedAt`；新增 `useLayoutEffect([periodType])` 清空 `reflectionsList`；`reflLoading \|\| Boolean(reflLoadError)` 时禁用保存/删除/心情选择并在入口守卫拦截，`reflLoadError` 时隐藏编辑与预览区、仅保留错误与重试入口。 |
| `M2-S2-P2-1` | P2 | `frontend/src/pages/PlanReviewPage.tsx`、`src/__tests__/planReview.test.tsx` | `loadReflections` 使用 `Promise.all` 并行发送近期列表查询（`limit: 30`）与精确查询（`key_from=periodKey&key_to=periodKey&limit=1`），优先采用精确命中项填充编辑区，保留 `seq` + `capturedSession` + `activePeriodRef` + `AbortController` 保护。 |
| `M2-S2-P2-2` | P2 | `frontend/src/pages/DashboardPage.tsx`、`src/__tests__/dashboard.test.tsx` | 移除 `domainAnalytics.slice(0, 6)`，改为完整渲染全部 8 个领域，确保 `transformer_pretrain` 与 `labram_repro` 始终可见并可点击跳转。 |

### 先红后绿证据与验证报告

工作目录：`/home/canjia/Projects/Winter-OS/worktrees/frontend/frontend`

| 验证项 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| 红测（仅新增测试，未改实现） | `npm run test -- planReview dashboard` | `1` | `Test Files 2 failed (2)`｜`Tests 4 failed \| 5 passed (9)`｜0 skipped（4 项新增回归全部按预期失败） |
| 绿测（修复后定向复跑） | `npm run test -- planReview dashboard` | `0` | `Test Files 2 passed (2)`｜`Tests 9 passed (9)`｜0 failed｜0 skipped |
| TypeScript 检查 | `npm run typecheck` | `0` | 通过（0 错误） |
| Vitest 全量测试 | `npm run test` | `0` | `Test Files 13 passed (13)`｜`Tests 78 passed (78)`｜0 failed｜0 skipped（耗时 3.02s） |
| 生产构建 | `npm run build` | `0` | 通过（`index-hUg_3W-b.js` 790.25 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB） |
| 运行时源码硬编码主机/CDN 扫描 | `grep -rnEi 'localhost\|([0-9]{1,3}\.){3}[0-9]{1,3}\|\[::1\]\|https?://\|wss?://\|cdn\.' --exclude-dir=__tests__ --exclude-dir=test src` | `1`（零匹配） | 通过（0 匹配） |
| `rehype-raw` 禁用检查 | `grep -rn "rehype-raw" package.json src` | `1`（零匹配） | 通过（0 匹配） |

- **红测失败摘要**：
  1. `DashboardPage > M2-S2-P2-2`: `Unable to find an element with the text: Transformer 与自监督预训练`（因 `slice(0, 6)` 截断）；
  2. `PlanReviewPage > M2-S2-P1-1 (slow weekly)`: `expect(element).toBeDisabled()` 失败，「保存复盘」按钮在挂起期间仍可点击；
  3. `PlanReviewPage > M2-S2-P1-1 (load failure)`: `expected <textarea> to be null`，失败后仍显示旧编辑区；
  4. `PlanReviewPage > M2-S2-P2-1`: `Expected the element to have value: 超过30天的历史复盘内容 / Received: ""`。
- **绿测说明**：首次绿测中 `weeklyPromise` 因并行两次 `fetch` 共用同一 `Response` 流导致第二次 `.json()` 无法读取（mock 测试代码修正为 `weeklyPromise.then((r) => r.clone())` 后全量 78/78 通过）。

### 未验证项与风险

1. 本次验证仍基于 mock `fetch`，真实后端联调与复盘精确查询接口响应待集成环境复核。
2. 真机 iPad Chrome 触控、2×4 顶部导航与 8 个领域横向分布条视觉排版待人工验收。
3. 生产构建 `index`/`pdf` chunk 体积提醒沿用上轮说明，不影响运行。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话** 集成至 `worktrees/integration`，安排全新独立只读 Antigravity（agy）会话复审 `M2-FE-2-R1`，通过后进入 `M2-INT` Codex 全栈工程复审。

## M2-FE-R1 · Codex 前端返修交付，待独立复审

- dev/frontend 干净起点 `8204dab224857edb9ec539b60e2881b779d64380`，执行 `git merge --no-ff a68d2c201b9e57ed043e011b2aa38e654366b0c4` 成功，合并提交 `91d9fce01060d6590b2eef910d9243a0b4bc01bf`。
- 实现与测试 `097d75ab49be1968e37eafd067085c8eb362a97c`。002 为四项基础请求共享取消信号并按序号保护成功、失败和加载状态，卸载取消。003 输入自动转所属周一，限制最后完整周和翻页，日期运算保留四位年份。005 文献和目标各自按 ID 计数，在 finally 释放对应记录。
- 在 frontend/ 执行 `npm run test -- m2FrontendR1`。修复前退出 1（通过 0、失败 5、跳过 0），刷新和保存后晚到旧响应均覆盖 371 分钟，POST 实发 2026-12-29 而非 2026-12-28，文献及目标均在 B 结束后提前启用 A。修复后退出 0（通过 5、失败 0、跳过 0），日期用例另覆盖最后完整周。
- `npm run typecheck`、`npm run test`、`npm run build` 均退出 0。14 个测试文件，83 通过、0 失败、0 跳过。导出测试有 jsdom 不支持导航的 stderr，构建有 791 kB 主包超过 500 kB 提示。
- 以下两次 rg 各退出 1（零匹配）。
~~~sh
rg -in 'https?://|localhost|127\.0\.0\.1|0\.0\.0\.0|cdn\.|jsdelivr|unpkg|cdnjs|//[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/' src -g '!**/__tests__/**' index.html
rg -in 'rehype-raw' src -g '!**/__tests__/**' index.html
~~~
- 仅模拟请求，未验证真实后端、桌面与 iPad。可在 frontend/ 执行 `npm run dev`，接入测试后端后检查慢网刷新和保存、周二创建及编辑、两条文献或目标交错写入时的禁用状态。并发回归使用删除失败保留两行。未推送，未承担独立审查，待协调方集成并安排全新只读 Codex 复审。

## M2-FE-R2 · 2026-12-31 · M2-INT-P2-003

实现与测试 `bdc28e82a383983ec7266aa26276687ecc1202ed`，同步合并 `3b68ab058c44eee19da7db665df71609957cd343`。

按 D-012 隔离旧版非周一记录，复用 MarkdownRenderer 只读预览。所属周一仅导航，确认删除按旧键请求并单独刷新历史，保留周一草稿。两端禁用越界导航，末周显示截至 9999-12-31。

在 frontend/ 验证，以下计数依次为通过、失败、跳过。

- 修复前 `npm run test -- planReview.test.tsx -t M2-FE-R2` 退出 1，0/3/5。点击旧周二使精确查询参数计数从 4 变 6，首尾两个禁用断言均失败。修复后同命令退出 0，3/0/5，5 项由名称过滤。
- `npm run typecheck`、`npm run test`、`npm run build` 均退出 0。全量 14 文件，86/0/0。Vite 提示部分分块超过 500 kB。
- `rg -ni 'https?://|localhost|127\.0\.0\.1|0\.0\.0\.0|cdn|unpkg|jsdelivr|rehype-raw|//[a-z0-9.-]+\.[a-z]{2,}/' src index.html -g '!**/__tests__/**'` 退出 1，零命中。`git diff --check` 退出 0。

仅前端模拟请求验证。待协调者集成 M2-BE-R2 后用测试数据人工核对同周两条记录的预览、导航、删除及边界，安排全新只读会话复审。未做真实后端联调、浏览器或 iPad 人工验收，未推送。

## 2026-12-31 · M2-FE-R4 · 前端收官返修交付，待集成与复审

- **日期 / 任务 ID / 状态 / 负责人**：2026-12-31｜`M2-FE-R4`｜前端收官返修交付，待集成与独立复审｜Antigravity 前端（`worktrees/frontend` / `dev/frontend`）
- **起点与同步**：起点提交 `5da5b3085480cd0a8d5f46818d44aa65e46610fb`；执行 `git merge --no-ff 7ef84ad4b8249cd8211caba905ace35351a63465 --no-edit` 同步 `main` 派发基线，合并提交 `297c27bbcd8791101c038b49a16f8094901b37e0`｜契约版本 `API v1.1`
- **实现与测试提交**：`e5d9de5aab85f0071d82bb9d460e8a371a0367bf`（仅 `frontend/src/pages/PlanReviewPage.tsx` 与 `frontend/src/__tests__/planReview.test.tsx`，2 文件 `+258/-12`）
- **改动边界**：严格仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；未修改 `backend/**`、`scripts/**` 或其他共享文档；未执行 `reset`/`rebase`/`git push`。

### 返修摘要

- 新增 `activePeriodTypeRef` 并在 `useLayoutEffect([periodType])` 中同步更新、递增 `historySeqRef.current` 并清空 `reflectionsList`。
- `loadReflections` 写 `reflectionsList` 时校验 `historySeq === historySeqRef.current && activePeriodTypeRef.current === periodType`。
- `handleSaveReflection`（`M2-INT-P2-009`）：保留 `isCurrent()` 仅保护编辑器状态；只要 `activePeriodTypeRef.current === saved.period_type`，无论是否切周均递增 `historySeqRef.current++` 并按 `period_key` 倒序同步写入/更新 `reflectionsList`（避免污染另一复盘类型）。
- `handleDeleteReflection`（`M2-INT-P2-008`）：先捕获 `(targetType, targetKey)`，保留 `isCurrent()` 仅保护编辑器重置（并清理 `pendingSwitchAction`）；只要 `activePeriodTypeRef.current === targetType`，无论是否切周均递增 `historySeqRef.current++`、立即移除对应条目并按最新 `historySeq` + `activePeriodTypeRef.current === targetType` 刷新同类型历史列表。
- `handleDeleteLegacy`：兼容切周场景，按 `activePeriodTypeRef.current === 'weekly'` 与最新 `historySeq === historySeqRef.current` 保护历史列表移除与刷新。
- 清理因删除 `handleDeleteReflection` 中旧 `refreshReflections()` 调用而产生的未使用状态（`reflRefreshKey` / `refreshReflections`）。

### 先红后绿证据与验证报告

工作目录：`/home/canjia/Projects/Winter-OS/worktrees/frontend/frontend`（计数：通过 / 失败 / 跳过）

| 验证项 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| 红测（新增 2 项回归，未改实现） | `npm run test -- planReview.test.tsx -t M2-FE-R4` | `1` | `Test Files 1 failed (1)`｜`Tests 0 passed \| 2 failed \| 9 skipped (11)` |
| 绿测（修复后定向复跑） | `npm run test -- planReview.test.tsx -t M2-FE-R4` | `0` | `Test Files 1 passed (1)`｜`Tests 2 passed \| 0 failed \| 9 skipped (11)` |
| TypeScript 检查 | `npm run typecheck` | `0` | 通过（0 错误） |
| Vitest 全量测试 | `npm run test` | `0` | `Test Files 14 passed (14)`｜`Tests 89 passed \| 0 failed \| 0 skipped (89)` |
| 生产构建 | `npm run build` | `0` | 通过（`index-k-fIDNSt.js` 793.18 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB） |
| 硬编码主机/CDN 扫描 | `grep -rnEi 'https?://\|wss?://\|localhost\|127\.0\.0\.1\|0\.0\.0\.0\|\[::1\]\|cdn\.\|jsdelivr\|unpkg\|cdnjs\|//[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/' --exclude-dir=__tests__ --exclude-dir=test src index.html` | `1`（零匹配） | 通过（0 匹配；注：环境无 `rg`，改用等价 `grep -rnEi`） |
| `rehype-raw` 扫描 | `grep -rnEi 'rehype-raw' package.json src index.html` | `1`（零匹配） | 通过（0 匹配） |
| 补丁空白检查 | `git diff --check` | `0` | 通过 |

- **红测失败摘要**：
  1. `M2-INT-P2-008`：`AssertionError: expected <button type="button" …(1)></button> to be null`（删除后切周仍残留 `2026-12-28`）；
  2. `M2-INT-P2-009`：`TestingLibraryElementError: Unable to find role="button" and name "2026-12-21"`（保存后切周新记录缺失）。
- **绿测说明**：首轮绿测 `M2-INT-P2-009` 因周区间文本 `2026-12-28 ~ 2027-01-03` 同时出现在每周目标区与复盘区，改为限定在 `每日与每周复盘` 区域断言；`typecheck` 提示未使用 `refreshReflections` 后已清理并重跑全量校验通过。

### 未验证项与风险

1. 本次验证仅基于 mock `fetch`，尚未在真实后端、桌面浏览器或真机 iPad Chrome 上执行端到端验收。
2. 生产构建仍存在 Vite >500 kB chunk 体积提醒（`index`/`pdf`，沿用既有提示，不影响运行）。
3. 本机环境未安装 `rg`，已用等价 `grep -rnEi` 完成运行时源码扫描。
4. 尚未执行 `M2-INT-R4` 集成及独立审查。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话**，集成至 `worktrees/integration` 后交**全新只读 Antigravity Claude Opus 5.5 会话**执行 `M2-INT-R4` 正式复审（严禁复用开发或协调会话）。未推送。

## 2027-01-01 · M2-FE-UX1 · 前端「学习路线图」可视化体验优化交付，待集成与快速复审

- **日期 / 任务 ID / 状态 / 负责人**：2027-01-01｜`M2-FE-UX1`｜交付待集成与独立快速复审｜Antigravity 前端（`worktrees/frontend` / `dev/frontend`）
- **起点与同步**：起点提交 `1a7f5dfef5e4dc129ab89d6aad73cc38a3fbf6f4`；执行 `git merge --no-ff ebce74d1c32ad537939213b0804a8c144fe40b36 --no-edit` 同步 `main` 派发基线，合并提交 `4918bd49bb12439bc7ec9654f3be4edea3645b01`｜契约版本 `API v1.1`（零后端/接口改动，继续使用相对路径 `/api/v1/...`，未引入新第三方图表库）
- **实现与测试提交**：`514560e1cee1610b34bb4e3f47a2adee5682c001`（仅 `frontend/src/components/TreeGraphView.tsx`、`frontend/src/pages/KnowledgeTreePage.tsx`、`frontend/src/__tests__/knowledgeTree.test.tsx`，3 文件 `+915/-427`）
- **改动边界**：严格仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；未修改 `backend/**`、`scripts/**` 或其他共享文档；未执行 `reset`/`rebase`/`git push`。

### 实现摘要

1. **分阶段「学习路线图」布局（零缩放拖拽、自上而下自然滚动）**：
   - 重写 `frontend/src/components/TreeGraphView.tsx`，移除原自由拖拽缩放画布与满屏交叉贝塞尔曲线，改为闯关式阶段地图，阶段间以向下箭头连接。
   - 内置 8 个 BCI 领域映射为 4 个通俗阶段（阶段 1 `打好工具与数学直觉`、阶段 2 `看懂脑电波与信号`、阶段 3 `机器学习与 PyTorch 动手练`、阶段 4 `读懂 Transformer 与 LaBraM 复现`），各阶段展示域名标签、已掌握进度条（`已掌握 X / Y`）与预计总时长。
   - 通用降级：非内置自定义导入领域按 `sort_order`（及名称）自动每 2 个一组生成后续阶段，缺失领域信息的孤立节点归入「其他领域」阶段，不丢弃任何节点。
2. **「现在可学」与「寒假主线」引导**：
   - 顶部工具条新增「只看寒假主线（核心必学）」一键开关（与 `KnowledgeTreePage` 的 `priorityFilter === 'core'` 双向同步）及图例（已掌握 / 学习中 / 现在可开始 / 有未掌握前置）。
   - 对 `not_started` / `review_needed` 且 `unmet_prerequisites.length === 0` 的节点展示绿色「可开始」徽章；存在未掌握前置时展示温和「建议先看 N 项」提示，绝不禁用点击。
3. **「按需看关系」告别蜘蛛网**：
   - 卡片主体 `<button>` 与同级底部「查关系」/「取消聚焦」`<button>` 分离（避免嵌套按钮及可访问性名称冲突）。
   - 聚焦节点时仅高亮直接前置（「↑ 前置」，已掌握绿框 / 未掌握琥珀虚线框）与直接后续（「↓ 解锁」，蓝框），淡化无关卡片（`opacity-40`）。
   - 吸顶关系条（`role="region"`、`aria-label="当前节点上下游关系"`）列出可点击跳转的前置与解锁后续按钮，并提供「打开详情」与「取消聚焦」。
4. **默认视图与触控热区**：
   - `frontend/src/pages/KnowledgeTreePage.tsx` 默认 `viewMode` 切换为路线图（`'graph'`），切换按钮文案由「图谱视图」更新为「路线图」，保留「列表视图」切换。
   - 视图切换、「清除筛选」、「只看寒假主线（核心必学）」、「查关系」及吸顶关系条所有按钮均满足 `min-h-[44px]` 触控规范。

### 验证报告

工作目录：`/home/canjia/Projects/Winter-OS/worktrees/frontend/frontend`（计数：通过 / 失败 / 跳过）

| 验证项 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| TypeScript 检查 | `npm run typecheck` | `0` | 通过（0 错误） |
| Vitest 全量测试 | `npm run test` | `0` | `Test Files 14 passed (14)`｜`Tests 94 passed \| 0 failed \| 0 skipped (94)`（含 `knowledgeTree.test.tsx` 20/20，新增 5 项 `M2-FE-UX1` 回归） |
| 生产构建 | `npm run build` | `0` | 通过（`index-DskwPO_d.js` 799.34 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB，`✓ built in 2.17s`） |
| 硬编码主机/CDN 扫描 | `grep -rnEi 'https?://\|wss?://\|localhost\|127\.0\.0\.1\|0\.0\.0\.0\|\[::1\]\|cdn\.\|jsdelivr\|unpkg\|cdnjs\|//[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/' --exclude-dir=__tests__ --exclude-dir=test src index.html` | `1`（零匹配） | 通过（0 匹配） |
| `rehype-raw` 扫描 | `grep -rnEi 'rehype-raw' package.json src index.html` | `1`（零匹配） | 通过（0 匹配） |
| 补丁空白检查 | `git -C /home/canjia/Projects/Winter-OS/worktrees/frontend diff --check` | `0` | 通过 |

### 未验证项与风险

1. 本次测试仅基于 mock `fetch` 与 jsdom，尚未在真实后端、桌面浏览器及真机 iPad Chrome 上验证视觉层次、吸顶关系条滚动表现、触控手势与横向溢出情况。
2. 生产构建仍保留 Vite >500 kB chunk 体积提醒（`index`、`pdf`），属既有构建提示，不影响功能。
3. 尚未执行独立只读 Antigravity（agy）快速复审与集成验证。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话**，集成至 `worktrees/integration` 后安排**全新独立只读 Antigravity（agy）会话**快速复审 `M2-FE-UX1`，通过后继续 M2 用户最终验收与合入 `main`。未推送。

## 2027-01-01 · M2-FE-UX1-R1 · 路线图 3 项小 P2 极小范围收口交付，待集成与复审

- **日期 / 任务 ID / 状态 / 负责人**：2027-01-01｜`M2-FE-UX1-R1`｜交付待集成与独立复审｜Antigravity 前端（`worktrees/frontend` / `dev/frontend`）
- **起点与同步**：起点提交 `6d3d328f162a89bc21283e6da9042f534576b92d`；执行 `git merge --no-ff 31f7831bdfe89742acc6faeb222ff092a5452709 --no-edit` 同步 `main` 派发基线，合并提交 `adc595711fb053fd6f0784c9da56bc6bb2e57c81`｜契约版本 `API v1.1`（零后端/接口改动）
- **实现与测试提交**：`4409ae8005a38b2542709bf5d256581c76e05d36`（仅 `frontend/src/components/TreeGraphView.tsx`、`frontend/src/components/Layout.tsx`、`frontend/src/__tests__/knowledgeTree.test.tsx`，3 文件 `+161/-7`）
- **改动边界**：严格仅修改 `frontend/**` 与 `docs/handoff/antigravity.md`；未修改 `backend/**`、`scripts/**` 或其他共享文档；未执行 `reset`/`rebase`/`git push`。

### 返修摘要（3 项 P2）

1. **`M2-UX1-P2-1`（聚焦态防幽灵复活，`frontend/src/components/TreeGraphView.tsx`）**：新增 `useEffect`，当 `focusedNodeId && !nodeMap.has(focusedNodeId)` 时自动执行 `setFocusedNodeId(null)`（同时保留现有 `activeFocusId` 渲染守卫防止单帧残留），确保筛选隐藏或删除已聚焦节点后，清除筛选不再让旧关系条「幽灵复活」。
2. **`M2-UX1-P2-2`（吸顶关系条仅桌面端生效且防 iPad 竖屏顶栏遮挡，`frontend/src/components/Layout.tsx` + `TreeGraphView.tsx`）**：`Layout.tsx:61` 外层容器将 `overflow-x-hidden` 改为 `overflow-x-clip`；`TreeGraphView.tsx` 关系条由 `sticky top-2 z-20` 改为 `lg:sticky lg:top-2 z-20`，在 `<lg` 视口保持正常文档流，避免被移动端 `sticky top-0 z-30` 顶栏遮挡。
3. **`M2-UX1-P2-3`（双列 Grid `min-w-0` 与极短标题 `min-w-[44px]`，`frontend/src/components/TreeGraphView.tsx`）**：关系条双列 Grid 的前置/解锁两个子容器补 `min-w-0` 防止超长标题撑宽列宽；前置与解锁跳转按钮补 `min-w-[44px]`（与 `min-h-[44px]` 共同兜底触控热区）。

### 先红后绿证据与验证报告

工作目录：`/home/canjia/Projects/Winter-OS/worktrees/frontend/frontend`（计数：通过 / 失败 / 跳过）

| 验证项 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| 红测（新增 2 项回归，未改实现） | `npm run test -- knowledgeTree.test.tsx -t M2-FE-UX1-R1` | `1` | `Test Files 1 failed (1)`｜`Tests 0 passed \| 2 failed \| 20 skipped (22)` |
| 绿测（修复后定向复跑） | `npm run test -- knowledgeTree.test.tsx -t M2-FE-UX1-R1` | `0` | `Test Files 1 passed (1)`｜`Tests 2 passed \| 0 failed \| 20 skipped (22)` |
| TypeScript 检查 | `npm run typecheck` | `0` | 通过（0 错误） |
| Vitest 全量测试 | `npm run test` | `0` | `Test Files 14 passed (14)`｜`Tests 96 passed \| 0 failed \| 0 skipped (96)` |
| 生产构建 | `npm run build` | `0` | 通过（`index-COxf3kYK.js` 799.44 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB、`index-v9-A0JSu.css` 67.92 kB，`✓ built in 2.24s`） |
| 硬编码主机/CDN 扫描 | `grep -rnEi 'https?://\|wss?://\|localhost\|127\.0\.0\.1\|0\.0\.0\.0\|\[::1\]\|cdn\.\|jsdelivr\|unpkg\|cdnjs\|//[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/' --exclude-dir=__tests__ --exclude-dir=test src index.html` | `1`（零匹配） | 通过（0 匹配） |
| `rehype-raw` 扫描 | `grep -rnEi 'rehype-raw' package.json src index.html` | `1`（零匹配） | 通过（0 匹配） |
| 补丁空白检查 | `git -C /home/canjia/Projects/Winter-OS/worktrees/frontend diff --check` | `0` | 通过 |

- **红测失败摘要**：
  1. `M2-UX1-P2-1`：`expect(screen.queryByRole('region', { name: '当前节点上下游关系' })).not.toBeInTheDocument()` 失败——关闭「只看寒假主线」后旧聚焦关系条「进阶非核心节点」幽灵复活；
  2. `M2-UX1-P2-2 & M2-UX1-P2-3`：`expect(container.firstElementChild).toHaveClass('overflow-x-clip')` 失败，实际为 `overflow-x-hidden`。

### 未验证项与风险

1. 本次验证基于 jsdom 与 mock `fetch`，尚未在真实后端、桌面浏览器或真机 iPad Chrome 上验证 `overflow-x-clip`、`lg:sticky` 滚动吸顶及双列超长标题裁切视觉效果。
2. 生产构建仍保留既有 Vite >500 kB chunk 体积提醒（`index`、`pdf`），不影响功能运行。
3. 尚未执行集成与独立只读复审。

### 阻塞项、下一步及接收人

- **阻塞项**：无。
- **下一步及接收人**：交回 **主仓库协调会话**，集成至 `worktrees/integration` 并安排独立只读复审，通过后继续 M2 最终验收。未推送。

## M2-FE-UX1-R2 · M2-UX1-R1-P2-1

实现 a5ebf610288081aca978925555d199098af80e38。html、body 横向裁切改用 clip，避免创建干扰吸顶的滚动容器。API v1.1。

在 frontend/ 执行，括号内为退出码。

- npm run test -- knowledgeTree.test.tsx -t M2-UX1-R1-P2-1 修复前（1）读取到 hidden，期望 clip，0 通过、1 失败、22 跳过。修复后（0）1 通过、0 失败、22 跳过。
- npm run typecheck（0）、npm run test（0，14 文件，97 通过、0 失败、0 跳过）、npm run build（0，大于 500 kB 的分块警告）。
- rg -o 'html,body\{[^}]*overflow-x:clip' dist/assets/*.css（0），匹配 index-rbZRF9oU.css。
- rg -in 'https?://|localhost|([0-9]{1,3}\.){3}[0-9]{1,3}|\[::1\]|cdn|unpkg|jsdelivr|rehype-raw' src -g '!__tests__/**' -g '!**/__tests__/**' -g '!**/test/**'（1，零命中）。
- git diff --check（0）。

交回协调会话集成。未验证真实 Chrome / Safari 及 iPad，需滚动检查桌面关系条、小屏顶栏吸顶和横向裁切，旧浏览器对 clip 的支持存在差异。待独立只读复审。

## M2-FE-UX1-R3
合并 c24b828，API v1.1。使用 node:url 按测试模块定位 CSS。根目录 --root frontend 和 frontend 内 vitest run knowledgeTree.test.tsx 均 23/23，typecheck 与 git diff --check 通过。未跑全量和真机。

## M2-FE-UX2
实现 ebb5283。节点详情桌面居中 68vw × 72dvh，平板 92vw × 88dvh，小屏留边。类型检查、构建、97 项测试及 diff 检查通过，构建提示大包。浏览器待验证滚动、关闭和嵌套操作。

## M2-FE-UX2-R1
b237aad 固定遮罩用 !m-0 覆盖父层 space-y-5。类型检查、构建、97 项测试及 diff 检查通过，待 Chrome 四尺寸复测居中。

## M2-FE-UX3
合并 6e8c06a，API v1.1。节点详情教学卡片和任务、记录在 md 起双列，小屏单列，缩小内边距。npm run build 含类型检查通过，npm test 97 项通过。前端 npm run dev 打开知识树节点，待浏览器检查滚动、长文本和笔记操作。

## M2-FE-UX4
合并 7707954，概念与依赖跨整行，保留笔记和文献整行及其余四组配对，小屏单列。构建含类型检查通过，97 项测试通过，浏览器阅读体验待验。

## M2-FE-UX5
合并 e39d222。五个表单及专注结束弹窗清除外边距、限制高度并支持滚动。节点动机与科研联系、自测与实践、记录关联项、文献链接和关联节点配对，小屏单列。PDF 全屏预览。npm run build 含类型检查通过，97 项测试通过，浏览器验收待协调。

## M3-FE 待集成
实现 cf39122b8d95bf7c2c73dffd1d2a4fef8d1ef4e5。frontend 下 npm run typecheck、npm run test（98 通过）及 npm run build 通过，构建有大块警告。npm run dev 启动。人工检查 ZIP 校验换包、活动计时拦截与确认恢复、记录跳任务置顶再带入专注、跨周保存历史、iPad PDF 左右滑动。真机、真实恢复、跨页草稿和性能指标待验，草稿靠确认提示，任务联动尚缺专项测试。

## M3-FE-R1 待独立复审
基线 0c01ce0。修复 PDF 斜滑、多指与取消，按需加载阅读器（独立块 8.21 kB），加强恢复摘要校验、触控下载，新增滑动测试并扩展周日周与专注预选断言。frontend 下 npm run typecheck、npm run test（99 通过）、npm run build、git diff --check 通过。仍有大块警告，npm run dev 人工检查 iPad 取消、多指、备份异常及真实恢复，真机未验证。

## M3-FE-R2 待复审
首次阅读器失败局部关闭，重开重新创建 lazy，粗指针按钮、链接和选项标签最小 44px，超 600ms 长按不翻页，双指清空起点。frontend 下 npm run typecheck、npm run test（100 通过）、npm run build、git diff --check 通过，仍有大块告警。npm run dev 检查断网开 PDF、恢复网络重试、iPad 长按双指，真机和浏览器模块缓存失败未实测，测试模拟子组件异常。

## M3-FE-R3
阅读器错误可关闭或刷新，明确恢复网络后刷新再打开，确认未保存输入。npm run typecheck、npm run test 100 项通过。待 Chrome 真断网复测。

## V1-FE-PDF-1 待独立只读复审（Hermes Sonnet 5.6 独立前端会话）

起点 f297ad817f1738499f0ea5a388b28e4fe5671f2c，实现 5d68e73c847fb89729bdefc0718bbabe242c96a9。API v1.1，未改接口和依赖。

- PDF 阅读区支持双指缩放，范围 50%–250%。手势中用 CSS 变换预览，松手后渲染一次，并用滚动保持手指下方位置。touchcancel 或第三指落下则还原。双指抬起不翻页，单指滚动、滑动翻页与按钮保留。用原生非 passive 监听、touch-action: pan-x pan-y 及 gesture 事件阻止整页缩放。
- 同时修复：canvas 原 max-w-full 配固定高度，页宽超过容器时画面压扁且放大不变宽。现在 100% 表示适应宽度（页宽小于容器时仍为原尺寸），超过后可横向滚动，窗口宽度变化时重新渲染。

验证（frontend/ 下，括号内为退出码）：
- 先红：npx vitest run pdfPinch，旧逻辑（仅加测试用 ref 和 testid）4 失败、3 通过；通过项为取消和误翻页保护。
- npx vitest run pdfPinch swipe（0，8 通过）；npm run typecheck（0）；npm run test（0，18 文件，109 通过、0 失败、0 跳过）；npm run build（0，仍有大于 500 kB 分块警告，产物 CSS 含 touch-action:pan-x pan-y）；git diff --check（0）。

未验证与风险：浏览器与 iPad 真机未验证，由用户验证；jsdom 不覆盖原生滚动与手势冲突。第一指已开始滚动后再放第二指时，浏览器可能不允许取消该滚动。横向可滚动（放大后）时单指滑动不翻页，用按钮翻页。

浏览器清单：iPad 双指放大缩小是否跟手、整页不缩放；到 50% 和 250% 停住；放大后单指四向平移能到达页面左边缘；双指抬起不翻页；100% 时单指左右滑动翻页、上下滚动不翻页；横竖屏切换后不变形；小屏按钮可点。
