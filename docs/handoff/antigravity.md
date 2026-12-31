# Antigravity前端交付

当前无业务记录。按任务 ID 追加，保留历史。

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
