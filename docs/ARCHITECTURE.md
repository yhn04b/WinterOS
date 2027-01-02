# Winter OS 架构记录

本文档记录已确认的 V1 技术选型、系统边界、数据模型、迁移策略与运行规范。关联决策见 [DECISIONS.md](DECISIONS.md)（D-004、D-005、D-006）。

## 1. 运行环境与技术栈

- **主运行环境**：Ubuntu（当前宿主实测：`Python 3.14.4`、`Node v22.22.1`、`npm 9.2.0`）。
- **后端（`backend/`）**：
  - Python 3 + FastAPI + Uvicorn + Pydantic v2
  - 标准库 `sqlite3`（轻量、无重型 ORM，避免 Python 3.14 兼容风险）
  - pytest + httpx（后端单元与集成测试）
- **前端（`frontend/`）**：
  - React + TypeScript + Vite + Tailwind CSS
  - 轻量 DAG 可视化方案（推荐 React Flow 或纯 SVG/DOM 分层布局视图，以轻量、触控友好、无冗余依赖为准）
  - Vitest + React Testing Library（前端组件与交互测试）
- **原则**：单进程、单 SQLite 文件、零微服务、零外部必选云服务。

## 2. 前后端分离与单源访问（适配 Tailscale Serve）

```text
桌面浏览器 / iPad Chrome
        │  (本机 http://127.0.0.1:8000 或 Tailscale Serve HTTPS)
        ▼
┌───────────────────────────────────────┐
│   FastAPI (单源端口, 默认 127.0.0.1:8000) │
│   ├─ /api/v1/*   → REST API 路由       │
│   └─ /*          → frontend/dist SPA  │
└───────────────┬───────────────────────┘
                ▼
      Ubuntu 本地 data/winter_os.db
```

- **相对路径约定**：前端所有 API 请求统一使用相对路径 `/api/v1/...`，**严禁**硬编码 `localhost`、`127.0.0.1` 或局域网 IP。
- **开发联调态（`--dev`）**：Vite 开发服务器（默认 `5173`）通过 proxy 将 `/api` 转发到 `http://127.0.0.1:8000`。
- **单源运行/Tailscale Serve 态（默认）**：前端构建产物位于 `frontend/dist`，FastAPI 挂载静态资源并将非 `/api` 路径回退至 `frontend/dist/index.html`（SPA history fallback）。暴露单一监听端口（通过环境变量 `WINTER_HOST`、`WINTER_PORT` 配置，默认 `127.0.0.1:8000`），可直接使用 `tailscale serve --bg http://127.0.0.1:8000` 实现零 CORS 私有 HTTPS 访问。

## 3. 数据存储与版本迁移机制（M1 起强制生效）

- **数据目录**：默认为仓库根目录下的 `data/`，支持通过环境变量 `WINTER_DATA_DIR` 覆盖（自动化测试必须使用独立临时目录，不得污染用户数据）。
- **数据库文件**：`<WINTER_DATA_DIR>/winter_os.db`（后续 M2 上传的 PDF 附件统一存于 `<WINTER_DATA_DIR>/uploads/`）。
- **SQLite 运行参数**：每次连接必须启用：
  - `PRAGMA foreign_keys = ON;`
  - `PRAGMA journal_mode = WAL;`
  - `PRAGMA busy_timeout = 5000;`
- **版本化 SQL 迁移**：
  - 迁移脚本目录：`backend/migrations/`，按 4 位数字编号命名，如 `0001_init.sql`、`0002_notes_papers.sql`。
  - 版本跟踪表：`schema_migrations(version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)`。
  - 启动流程：后端启动时自动扫描未应用的迁移脚本，按版本号升序在**事务**内执行并记录版本；幂等可重复运行。
  - **兼容性红线**：**严禁**在启动或迁移中 `DROP TABLE` / 重建已有业务表；M1→M2→M3 升级必须保留全部既有学习记录、任务与知识节点状态。

### M1 核心数据表（`backend/migrations/0001_init.sql`）

1. **`knowledge_domains`**
   - `id TEXT PRIMARY KEY`
   - `name TEXT NOT NULL`
   - `description TEXT NOT NULL DEFAULT ''`
   - `sort_order INTEGER NOT NULL DEFAULT 0`
   - `created_at TEXT NOT NULL`
   - `updated_at TEXT NOT NULL`

2. **`knowledge_nodes`**
   - `id TEXT PRIMARY KEY`
   - `domain_id TEXT NOT NULL REFERENCES knowledge_domains(id) ON DELETE RESTRICT`
   - `title TEXT NOT NULL`
   - `plain_intro TEXT NOT NULL`
   - `why_learn TEXT NOT NULL`
   - `bci_connection TEXT NOT NULL`
   - `priority TEXT NOT NULL CHECK (priority IN ('core', 'recommended', 'advanced'))`
   - `mastery_status TEXT NOT NULL DEFAULT 'not_started' CHECK (mastery_status IN ('not_started', 'in_progress', 'mastered', 'review_needed'))`
   - `mastery_source TEXT NOT NULL DEFAULT 'manual' CHECK (mastery_source IN ('manual', 'assessment', 'practice'))`
   - `mastery_updated_at TEXT`
   - `estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes > 0)`
   - `learning_topics_json TEXT NOT NULL`（JSON 字符串数组）
   - `recommended_resources_json TEXT NOT NULL`（JSON 对象数组）
   - `mastery_criteria_json TEXT NOT NULL`（JSON 字符串数组）
   - `practice_tasks_json TEXT NOT NULL`（JSON 字符串数组）
   - `sort_order INTEGER NOT NULL DEFAULT 0`
   - `created_at TEXT NOT NULL`
   - `updated_at TEXT NOT NULL`

3. **`knowledge_edges`**
   - `source_id TEXT NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE`
   - `target_id TEXT NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE`
   - `PRIMARY KEY (source_id, target_id)`
   - `CHECK (source_id <> target_id)`

4. **`daily_tasks`**
   - `id TEXT PRIMARY KEY`
   - `title TEXT NOT NULL`
   - `task_date TEXT NOT NULL`（`YYYY-MM-DD`）
   - `status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done'))`
   - `node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL`（保护任务历史）
   - `planned_minutes INTEGER NOT NULL DEFAULT 0 CHECK (planned_minutes >= 0)`
   - `actual_minutes INTEGER NOT NULL DEFAULT 0 CHECK (actual_minutes >= 0)`
   - `note TEXT NOT NULL DEFAULT ''`
   - `completed_at TEXT`
   - `sort_order INTEGER NOT NULL DEFAULT 0`
   - `created_at TEXT NOT NULL`
   - `updated_at TEXT NOT NULL`

5. **`study_logs`**
   - `id TEXT PRIMARY KEY`
   - `study_date TEXT NOT NULL`（`YYYY-MM-DD`）
   - `duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 1 AND duration_minutes <= 1440)`
   - `node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL`（保护学习时长历史）
   - `task_id TEXT REFERENCES daily_tasks(id) ON DELETE SET NULL`
   - `summary TEXT NOT NULL DEFAULT ''`
   - `created_at TEXT NOT NULL`

> **一致性说明**：节点累计学习时长 `logged_minutes` 与关联任务计数由 `study_logs` / `daily_tasks` 动态聚合计算，避免多处冗余字段漂移。`daily_tasks.actual_minutes` 在通过 `POST/DELETE /api/v1/study-logs` 绑定 `task_id` 时同步增减，保持不小于 0；M1 亦允许 `PATCH /api/v1/tasks/{id}` 手动修正 `actual_minutes`。

### 初始种子策略

- 数据库首次初始化且 `knowledge_domains` 与 `knowledge_nodes` 均为空时，自动幂等导入随代码发布的 BCI/EEG 初始知识树 JSON（`backend/app/data/bci_seed_tree.json`）。
- 后续重启若表已有数据，**不得**自动覆盖用户的修改；用户需恢复或补全默认节点时，显式调用 `POST /api/v1/tree/seed/reset`。

## 4. 目录结构与文件归属边界

```text
Winter-OS/
├─ backend/                  # 归属：后端任务会话（Muse 试运行期为 Muse 独立分支；大审架构性/高风险修复由 Codex 在 dev/backend 修改）
│  ├─ app/
│  │  ├─ main.py             # FastAPI 应用入口、异常处理器、SPA 静态托管
│  │  ├─ config.py           # 环境变量读取（WINTER_HOST/PORT/DATA_DIR）
│  │  ├─ db.py               # SQLite 连接与迁移执行器
│  │  ├─ schemas.py          # Pydantic v2 请求/响应模型
│  │  ├─ routers/            # 按领域拆分（health, tree, tasks, study_logs, progress, export）
│  │  ├─ services/           # 业务逻辑（DAG 校验、导入导出、聚合统计）
│  │  └─ data/
│  │     └─ bci_seed_tree.json
│  ├─ migrations/
│  │  └─ 0001_init.sql
│  ├─ tests/
│  └─ requirements.txt
├─ scripts/
│  └─ start.sh               # 归属：后端任务会话一键启动脚本（不在 backend/** 内，仅派单明确授权时可改）；大审架构性/高风险修复时可由 Codex 修改
├─ frontend/                 # 归属：前端任务会话（Muse 试运行期为 Muse 独立分支；交接文件 docs/handoff/frontend.md）
│  ├─ src/
│  │  ├─ api/                # 统一封装 /api/v1 调用与 TS 类型
│  │  ├─ components/         # 通用组件、节点详情弹窗、任务弹窗、提醒条等
│  │  ├─ pages/              # 今日学习总览、科研知识树、每日任务、数据管理
│  │  └─ __tests__/
│  ├─ index.html
│  ├─ package.json
│  ├─ tsconfig.json
│  └─ vite.config.ts
├─ data/                     # 运行时本地数据（已 gitignore，禁止提交）
└─ docs/                     # 归属：主仓库协调会话 (main)
```

## 5. 一键启动脚本契约（`scripts/start.sh`）

- `./scripts/start.sh`（默认单源模式）：
  1. 校验 `python3` 可用；若 `backend/.venv` 不存在则自动创建，并按需安装 `backend/requirements.txt`（仅在缺失或依赖文件更新时执行）。
  2. 若 `frontend/package.json` 存在且 `frontend/dist/index.html` 不存在（或传 `--build`），检查 `npm` 后执行构建。
  3. 确保 `WINTER_DATA_DIR`（默认 `./data`）目录存在。
  4. 启动 Uvicorn 提供 `backend.app.main:app`（监听 `WINTER_HOST:WINTER_PORT`，默认 `127.0.0.1:8000`），打印本机访问地址与 Tailscale Serve 示例命令（`tailscale serve --bg http://127.0.0.1:8000`）。
- `./scripts/start.sh --dev`（开发联调模式）：
  1. 同时启动后端 `--reload` 与 `frontend` 的 `npm run dev`。
  2. 捕获 `SIGINT`/`SIGTERM`，退出时优雅回收两个子进程。
- 所有脚本需 `chmod +x`，支持从仓库根目录或任意路径调用。

## 6. 桌面与 iPad Chrome 适配策略

- **M1 基线要求**：
  - 响应式布局：知识树节点详情在浏览器视口中水平、垂直居中，桌面端约占视口宽高的七成，平板和手机端扩大可用阅读面积，详情正文独立滚动。
  - 可交互按钮与节点卡片的最小触控热区建议 ≥ `44×44px`。
  - 知识树提供 **图谱视图**（支持拖拽平移、按钮缩放、点选节点）与 **列表/阶段分组视图** 自由切换，确保在触控设备上也能流畅浏览全部内容。
- **M2/M3 增强**：PDF.js 触控翻页缩放、手势优化与 Tailscale 实机验证。

## 7. 扩展预留与安全边界

- **扩展方式**：后续 EEG 实验室与 AI Agent 集成采用新增 `backend/app/routers/<domain>.py`、`services/<domain>.py` 与新迁移 `0002_*.sql` 接入；M1 不写无用的空桩接口。
- **隐私与安全**：单用户本地/Tailscale 私有网使用，默认仅绑定 `127.0.0.1`（避免误暴露公网）；所有 SQL 一律参数化防注入；导入 JSON 严格做类型、长度与体积限制。

## 8. M2 增量架构与数据模型（`0002_m2_learning_features.sql`）

M2 在完整保留 M1 五张业务表及数据的前提下，通过纯增量迁移脚本 `backend/migrations/0002_m2_learning_features.sql` 将数据库版本升至 `2`（关联决策 [DECISIONS.md](DECISIONS.md) D-010）。**严禁**在迁移中 `DROP TABLE` 或重建任何 M1 表。

### 新增数据表

1. **`node_notes`**（节点 Markdown 学习笔记，一节点一份）
   - `node_id TEXT PRIMARY KEY REFERENCES knowledge_nodes(id) ON DELETE CASCADE`
   - `content_md TEXT NOT NULL DEFAULT ''`
   - `updated_at TEXT NOT NULL`
   - > 注：`POST /api/v1/tree/import`（`replace` 模式）必须按 ID 原位更新保留节点、仅删除本次导入包中不存在的节点，确保已保留节点 ID 的笔记不会因先删后插而被级联清除。

2. **`papers`**（科研文献库与可选 PDF 附件元信息）
   - `id TEXT PRIMARY KEY`
   - `title TEXT NOT NULL`
   - `authors TEXT NOT NULL DEFAULT ''`
   - `year INTEGER`（可选，允许 `NULL`；非空时范围 `1900..2100`）
   - `venue TEXT NOT NULL DEFAULT ''`
   - `source_url TEXT NOT NULL DEFAULT ''`（仅允许 `http://`、`https://` 或 `""`）
   - `reading_status TEXT NOT NULL DEFAULT 'unread' CHECK (reading_status IN ('unread', 'reading', 'read'))`
   - `node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL`（删除节点时保留文献记录）
   - `summary_md TEXT NOT NULL DEFAULT ''`
   - `tags_json TEXT NOT NULL DEFAULT '[]'`（JSON 字符串数组）
   - `pdf_filename TEXT`（用户原始安全展示文件名，无附件为 `NULL`）
   - `pdf_storage_key TEXT`（磁盘相对 UUID 文件名 `<uuid>.pdf`，无附件为 `NULL`）
   - `pdf_size_bytes INTEGER`（无附件为 `NULL`）
   - `pdf_uploaded_at TEXT`（无附件为 `NULL`）
   - `created_at TEXT NOT NULL`
   - `updated_at TEXT NOT NULL`
   - 索引：`CREATE INDEX papers_node ON papers(node_id);`、`CREATE INDEX papers_status ON papers(reading_status);`

3. **`weekly_goals`**（每周目标）
   - `id TEXT PRIMARY KEY`
   - `week_start TEXT NOT NULL`（周一日期 `YYYY-MM-DD`）
   - `title TEXT NOT NULL`
   - `target_minutes INTEGER NOT NULL DEFAULT 0 CHECK (target_minutes >= 0)`
   - `node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL`
   - `status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived'))`
   - `note TEXT NOT NULL DEFAULT ''`
   - `sort_order INTEGER NOT NULL DEFAULT 0`
   - `created_at TEXT NOT NULL`
   - `updated_at TEXT NOT NULL`
   - 索引：`CREATE INDEX weekly_goals_week ON weekly_goals(week_start, status);`

4. **`focus_sessions`**（专注计时：番茄钟 / 正计时）
   - `id TEXT PRIMARY KEY`
   - `mode TEXT NOT NULL CHECK (mode IN ('pomodoro', 'stopwatch'))`
   - `planned_minutes INTEGER`（番茄钟必填 `1..180`，正计时可为 `NULL`）
   - `started_at TEXT NOT NULL`（UTC ISO-8601）
   - `ended_at TEXT`
   - `duration_minutes INTEGER`（结束写入，整数 `1..1440`）
   - `status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'cancelled'))`
   - `node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL`
   - `task_id TEXT REFERENCES daily_tasks(id) ON DELETE SET NULL`
   - `study_log_id TEXT REFERENCES study_logs(id) ON DELETE SET NULL`
   - `note TEXT NOT NULL DEFAULT ''`
   - `created_at TEXT NOT NULL`
   - 索引：`CREATE UNIQUE INDEX focus_single_running ON focus_sessions(status) WHERE status = 'running';`（数据库层保证同一时刻最多 1 个进行中专注会话）、`CREATE INDEX focus_started ON focus_sessions(started_at);`

5. **`reflections`**（每日 / 每周复盘，按周期键唯一）
   - `period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly'))`
   - `period_key TEXT NOT NULL`（`daily`: `YYYY-MM-DD`；`weekly`: 周一日期 `YYYY-MM-DD`）
   - `content_md TEXT NOT NULL DEFAULT ''`
   - `mood TEXT NOT NULL DEFAULT ''`
   - `updated_at TEXT NOT NULL`
   - `PRIMARY KEY (period_type, period_key)`

### PDF 文件存储与安全边界

- **存储路径**：`<WINTER_DATA_DIR>/uploads/pdfs/<uuid>.pdf`，严禁使用用户原始文件名作为磁盘路径，杜绝路径穿越。
- **校验与依赖**：后端 `backend/requirements.txt` 新增轻量依赖 `python-multipart`；上传流式限制最大 **50 MiB（`52428800` 字节）**，超限立即返回 `413 PAYLOAD_TOO_LARGE` 且不保留半截文件；校验文件头魔数必须以 `b"%PDF-"` 开头，不合法返回 `422 VALIDATION_ERROR`。
- **响应头安全**：`GET /api/v1/papers/{paper_id}/pdf` 固定返回 `Content-Type: application/pdf`、`Content-Disposition: inline`（仅使用安全净化后的 filename 或 `<paper_id>.pdf`）、`X-Content-Type-Options: nosniff`。
- **文件生命周期**：替换 PDF、调用 `DELETE /api/v1/papers/{paper_id}/pdf` 或 `DELETE /api/v1/papers/{paper_id}` 时，同步删除磁盘旧文件（仅操作 `uploads/pdfs/` 内校验过的 `<uuid>.pdf`）。

### 前端 M2 组件与安全选型

- **Markdown + LaTeX 数学公式**：使用 `react-markdown` + `remark-math` + `rehype-katex` + `katex`，**严禁启用 `rehype-raw`**，确保用户输入 `<script>` / `onerror` 等原生 HTML 不会被执行。
- **PDF 预览**：使用 `pdfjs-dist` 在 Canvas 中渲染（适配 iPad Chrome 触控与翻页缩放，Worker 走本地 Vite 静态打包不依赖公网 CDN），同时提供「新标签页打开原始 PDF」兜底入口。
- **统计可视化**：M2 每日学习柱状图、按领域时长分布等采用纯轻量 SVG/CSS，不引入重量级图表库。

### 内置知识树种子升级策略

- M2 将 `docs/seeds/bci_freshman_gpt_v2.json` 同步为 `backend/app/data/bci_seed_tree.json`。
- 仍严格遵守第 3 节原则：仅首次空库初始化或用户显式调用 `POST /api/v1/tree/seed/reset` 时写入；已有业务数据的数据库启动升级至 schema v2 时**绝不**自动覆盖已有节点与学习进度。
