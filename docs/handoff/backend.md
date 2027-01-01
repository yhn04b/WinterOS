# Codex后端交付

当前无业务记录。按任务 ID 追加，保留历史。

## 记录模板

- 日期、任务 ID、状态、负责人
- 基线提交与接口版本
- 实现提交、改动摘要、测试命令、结果、未验证项与返修记录
- 阻塞项、下一步及接收人

## 2026-12-31 · M1-BE · Codex · 已交付，待集成与独立审查

- 分支 `dev/backend`，基线 `279316e`，契约 API v1.0。实现与测试提交 `6a751d626abac624e0e8746339e599d348665f2a`。
- 已实现 18 个端点、SQLite 编号迁移和首次种子、DAG 校验、进度与历史保护、导入及快照导出、SPA 托管和启动脚本。8 个领域各 4 节，核心 18、建议 10、进阶 4。LaBraM 内容参考[原论文](https://arxiv.org/abs/2405.18765)与[作者仓库](https://github.com/935963004/LaBraM)。
- 无后端交付阻塞。请主仓库协调会话在 M1-FE 交付后集成，安排全新 Codex 只读审查，再交用户体验验收。未推送。

### 测试报告

- Ubuntu，Python 3.14.4、Node 22.22.1、npm 9.2.0。工作区根目录执行 `backend/.venv/bin/pytest -q backend/tests`，23 项通过，0 失败，0 跳过，1 条弃用警告。每例隔离临时数据目录。
- API 第 5 节全部 8 类通过。覆盖种子字段与无环、迁移幂等及重启、直接与间接环回滚、跨前置提醒、任务与掌握解耦、删除保护与时长回退、导入导出及替换、空筛选与空库。另验证写入中断和失败迁移回滚、筛选总时长、全量下载、错误格式和 SPA 回退。
- 从其他目录用临时数据和空闲端口启动真实 `scripts/start.sh`，健康检查与未构建提示页均为 200，SIGINT 后退出。pytest 使用临时 npm 示例项目验证含空格路径、`--build` 和 `--dev`，联调模式分别发送 SIGINT、SIGTERM 后两端口均释放。
- `bash -n scripts/start.sh`、`backend/.venv/bin/pip check`、Ruff 检查与格式校验、`git diff --cached --check` 通过。Ruff 为本地辅助工具。
- 测试修正记录：首次替换样例残留悬空前置，已保留拒绝用例并补齐有效替换。临时启动样例改用当前虚拟环境解释器，解决只链接 bin 导致误用系统 Python 的问题。

### 已知问题与未验证项

- Starlette TestClient 提示当前 httpx 适配已弃用。本次版本组合测试通过，后续升级需复测。
- 本分支无真实前端。尚未验证实际 Vite 构建及代理、桌面与 iPad 操作、Tailscale Serve 和独立审查。联调按契约使用后端 8000 端口。
- 请求体上限 8 MiB，单次导入最多 500 个领域、5000 个节点。按 4.5 的 StudyLog 字段返回学习记录，前置提醒从节点或任务读取。仅关联任务时不推断记录的节点，需计入节点时请同时传 node_id。全量快照仅供导出。

### 启动方式

在工作区根目录执行 `./scripts/start.sh`，首次启动需 Python 3、venv 和依赖安装网络。访问 http://127.0.0.1:8000/api/v1/health 和 http://127.0.0.1:8000/ 。默认数据库为 `data/winter_os.db`，可设置 `WINTER_DATA_DIR`、`WINTER_HOST`、`WINTER_PORT`。集成后需 Node 与 npm，使用 `./scripts/start.sh --build` 强制构建，或 `./scripts/start.sh --dev` 访问 http://127.0.0.1:5173/ 。Ctrl+C 停止。

### 人工验收清单

请在集成工作区用独立测试目录操作，执行 `export WINTER_DATA_DIR="$(mktemp -d)"` 后启动，重启沿用同一终端与目录。

- [ ] 确认健康检查版本 1、节点 32。核对 8 个领域、教学内容、筛选和空结果。
- [ ] 在前置未掌握时将 dsp_fft 改为学习中，确认提醒且允许建任务。尝试添加自环和间接环，确认报错后原图保持。
- [ ] 关联同一节点与任务记 30 分钟，完成任务后检查提示、掌握状态不变及总览数字。重启确认保存。
- [ ] 导出含进度的树，编辑并新增节点后合并，检查原进度。导入含环包应失败且无数据变化。
- [ ] 在测试库替换树，验证同 ID 关联保留、移除节点仅解除关联。删除记录检查时长回退，删除任务检查其余记录仍在。
- [ ] 下载全量 JSON 核对五组数据，恢复种子并刷新前端深层链接，最后 Ctrl+C 检查端口释放。

## 2026-12-31 · M1-BE-R1 · Codex · 已返修，待集成复审

工作目录 `/home/canjia/Projects/Winter-OS/worktrees/backend`，分支 `dev/backend`。起点 `c25eb8116f12a194f8a51ed6c5db1b78b328c729`，执行 `git merge --no-ff 27ec43efa6a28fc7af0a2b179e066dec76baa3cf` 成功，合并提交 `45442e9bb1026b3ca5fcf590500b4bec5dee5d38`。API v1.0 / D-007。实现提交 `65295cfd0dbfc1f01d80fd1af8d8b5ae1c910915`。

- M1-P1-001：核查 tree.py 和 activity.py 均读取当前值并按 exclude_unset 合并，无需改路由。在 `backend/tests/test_api.py` 新增双客户端先后写入与回读，验证改标题保留掌握三字段、同值确认刷新 manual 和时间但不告警、实际变化提醒、任务显式 null 和 0。
- M1-P2-001：`scripts/start.sh` 导出 WINTER_PORT，`backend/tests/test_start.py` 检查 npm 子进程实际收到默认及自定义值。
- M1-P2-003：`backend/app/data/bci_seed_tree.json` 仅改 math_linear_algebra 与 eeg_channels 的练习，拆分纸笔必做及可选核对，分别建议 python_numpy、python_plot。test_api.py 验证原前置不变，8 领域、32 节点、47 边、无环，三级时长 1320 / 645 / 285 分钟。新库加载、重启保留自定义练习、显式合并模板保留掌握三字段均通过。

### 测试报告

在上述目录执行 `WINTER_DATA_DIR="$(mktemp -d)" backend/.venv/bin/pytest -v backend/tests --tb=short`，每例另用 tmp_path。最终退出码 0，耗时 4.42 秒。另执行 `backend/.venv/bin/ruff check backend/tests`、`bash -n scripts/start.sh`、`git diff --check` 均退出 0。

| 文件 | 收集 | 通过 | 跳过 | 失败 |
|---|---:|---:|---:|---:|
| test_api.py | 23 | 23 | 0 | 0 |
| test_start.py | 4 | 4 | 0 | 0 |

启动测试均从含空格的临时副本运行。--build 返回构建页，SIGINT 后释放端口。--dev 自定义端口配 SIGTERM、默认参数配 SIGINT，均检查后端健康、npm 端口值及退出后端口释放。首轮 25 通过、1 跳过、1 失败，8000 不可绑定，冲突退出码预期 1 实测 3。调整夹具先断言 Uvicorn 参数为 8000 再改用空闲端口监听。另用独立套接字制造冲突，确认报 Address already in use、脚本退出 3、原监听保留、临时前端端口未占用。

### 风险、启动及人工验收

- 一条 Starlette/httpx 弃用警告。未实际绑定 8000，使用临时 npm 项目，真实 Vite 代理待集成验证。同字段并发覆盖仍属 v1.0 限制。旧库重启不会自动替换练习，显式合并会覆盖同 ID 教学内容。
- 集成后选空闲端口运行 `WINTER_DATA_DIR="$(mktemp -d)" WINTER_PORT=18080 ./scripts/start.sh --dev`。默认单源启动沿用上节方法。
- [ ] 在 Vite 页面核对 /api/v1/health 通过代理访问指定后端，退出后检查端口释放。
- [ ] 双窗口分别更新掌握状态与标题、记录时长与改任务备注，刷新核对各项保留，再清空关联并归零。
- [ ] 在新测试库查看两节点的必做与可选练习，核对图谱前置，标记掌握后合并模板并回读进度。

请协调会话集成后安排独立工程复审与教学复核，再交用户验收。未推送。

## 2026-12-31 · M2-BE-1 · Antigravity 后端 · 已交付，待独立快速复审

- 工作目录 `/home/canjia/Projects/Winter-OS/worktrees/backend`，分支 `dev/backend`。
- 启动同步：原 `HEAD` 为 `0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`，执行 `git merge --ff-only fa4b18f70e61c483292abcfd3484a3f28c4c8ac0` 快进至最新 `main` 派发基线 `fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`（API v1.1 / Step 1，D-010、D-011）。
- 实现与测试提交：`64ad2b08fda9406a646a6852cc82657cb01e6061`。
- 严格遵守 Step 1 边界：未添加 Step 2 的 `weekly-goals` / `focus-sessions` / `reflections` / `analytics` 空桩路由，`/api/v1/export/data` 仍保持 `export_version: "1.0"`。未推送远程仓库。

### 改动摘要与文件清单

1. **纯增量迁移 `backend/migrations/0002_m2_learning_features.sql`**：新增 `node_notes`、`papers`、`weekly_goals`、`focus_sessions`、`reflections` 共 5 张表及对应索引（含 `focus_single_running` 唯一部分索引），未 `DROP TABLE` 或重建任何 M1 表；升级后 `db_schema_version == 2`。
2. **内置种子升级 `backend/app/data/bci_seed_tree.json`**：与 `docs/seeds/bci_freshman_gpt_v2.json` 逐字节同步（`diff -u` 无差异；8 领域 / 32 节点 / 47 边 / `core=18, recommended=10, advanced=4` / 1320+645+285 分钟 / 全部 32 节点附 `GPT 提问卡`）。保留 `db.py` 不覆盖策略：仅空库初始化或显式调用 `POST /api/v1/tree/seed/reset` 时写入；M1 已有数据升级到 schema v2 绝不被覆盖。
3. **依赖更新 `backend/requirements.txt`**：新增 `python-multipart==0.0.37`（并已安装至本地 `backend/.venv`）。
4. **模型与校验 `backend/app/schemas.py`**：新增 `MarkdownInput`（无全局 16k 限制，支持 Markdown 字段最高 200,000 字符）、`NodeNote`、`Paper`、`PaperPatch`（`partial(model, base=Input)` 支持显式 `node_id: null` / `year: null` 与省略字段保留原值）。
5. **文献与 PDF 服务/路由 `backend/app/services/papers.py`、`backend/app/routers/papers.py`**：
   - 实现 `GET/POST /api/v1/papers`、`GET/PATCH/DELETE /api/v1/papers/{paper_id}`（筛选 `reading_status` / `node_id` / `tag` / `q`，跨前置不阻断并返回 `unmet_prerequisites`，不暴露 `pdf_storage_key` 或磁盘路径，严禁修改 `mastery_status`）。
   - 实现 `POST/GET/DELETE /api/v1/papers/{paper_id}/pdf`：文件落盘 `<WINTER_DATA_DIR>/uploads/pdfs/<uuid>.pdf`；通过 `anyio.to_thread.run_sync` 与 `ExitStack` 流式写入临时文件并原子 `os.replace`；限制 ≤ 50 MiB（`52_428_800` 字节，超限返回 `413 PAYLOAD_TOO_LARGE` 且无残留）；校验 `%PDF-` 魔数（空文件或非法文件返回 `422 VALIDATION_ERROR` 且不覆盖旧文件）；`GET` 固定返回 `Content-Type: application/pdf`、`Content-Disposition: inline; filename="..."`（中文文件名含 `filename*=UTF-8''...`）与 `X-Content-Type-Options: nosniff`；替换/删除 PDF 或删除文献同步清理磁盘旧文件。
6. **既有路由与中间件 `backend/app/routers/overview.py`、`backend/app/routers/tree.py`、`backend/app/main.py`**：
   - `GET /api/v1/health` 更新为 `app_version: "0.2.0"`、`api_version: "1.1"`、`db_schema_version: 2`。
   - `GET /api/v1/nodes/{node_id}` 扩展返回 `note_md`、`note_updated_at`、`linked_papers`（按 `updated_at DESC` 排序）。
   - 新增 `PUT /api/v1/nodes/{node_id}/note`（upsert，严禁修改 `mastery_status`）。
   - `main.py` 注册 `papers` 路由并扩展 `BodyLimit`：覆盖 `PUT`（8 MiB）；对 `POST /api/v1/papers/{paper_id}/pdf` 放宽至 52 MiB 原始请求体上限（给 multipart 边界预留空间，超限直接返回 `413 PAYLOAD_TOO_LARGE`）。
   - 核对 `backend/app/services/tree.py`：`replace` 导入通过 `ON CONFLICT(id) DO UPDATE` 原位更新保留节点、仅删除导入包中不存在的节点，保留节点 `node_notes` 不被级联删除，被删节点的 `papers` / `weekly_goals` / `focus_sessions` 外键自动置为 `null`。
7. **测试 `backend/tests/test_api.py`、`backend/tests/test_m2_step1.py`**：同步 M1 既有断言至 schema v2 / v2 种子格式，并新增 7 项 M2 Step 1 测试用例。

### 测试报告

- 环境：Ubuntu，Python 3.14.4，pytest 9.2.0，ruff 0.17.8，python-multipart 0.0.37。工作目录 `/home/canjia/Projects/Winter-OS/worktrees/backend`。
- 执行命令与退出码：
  - `WINTER_DATA_DIR="$(mktemp -d)" backend/.venv/bin/pytest -v backend/tests --tb=short` → 退出码 `0`（34 passed, 1 warning in 5.10s；每例独立 `tmp_path`）
  - `backend/.venv/bin/ruff check backend/app backend/tests` → 退出码 `0`（`All checks passed!`）
  - `backend/.venv/bin/pip check` → 退出码 `0`（`No broken requirements found.`）
  - `git diff --check` → 退出码 `0`
- 首轮修正记录：初跑 `test_m2_step1.py` 存在 2 处测试夹具 SQL 占位符个数笔误（`daily_tasks` 12 列 / `weekly_goals` 10 列），`ruff` 检出 3 处规范问题（`B008` `File(...)` 改为 `Annotated[UploadFile, File()]`，`ASYNC230`/`SIM115` 改为 `ExitStack` + `anyio.to_thread.run_sync`）；修复后全量通过。

| 文件 | 收集 | 通过 | 失败 | 跳过 |
|---|---:|---:|---:|---:|
| `backend/tests/test_api.py` | 23 | 23 | 0 | 0 |
| `backend/tests/test_m2_step1.py` | 7 | 7 | 0 | 0 |
| `backend/tests/test_start.py` | 4 | 4 | 0 | 0 |
| **合计** | **34** | **34** | **0** | **0** |

### 已知问题、未验证项与风险

- 存在 1 条既有 `StarletteDeprecationWarning`（httpx 与 `starlette.testclient` 适配弃用提示）。
- `BodyLimit` 对 PDF 上传的原始 multipart 请求体上限设为 `52 MiB`，服务层对实际文件字节数执行精确 `50 MiB (52,428,800 B)` 上限；极端情况下若 multipart 额外表单头超过 `2 MiB` 会由中间件提前返回 `413`。
- 尚未与 `M2-FE-1` 真实前端联调，未验证 `pdfjs-dist` 浏览端渲染、iPad Chrome 触控缩放/新标签打开 PDF 及 Tailscale Serve 代理下的响应行为。
- Step 2 接口（`weekly-goals`、`focus-sessions`、`reflections`、`analytics/learning`）及 `export/data` v1.1 扩展留待 `M2-BE-2` 实现。

### 启动方式与人工验收建议

在工作区根目录使用独立临时目录启动：

```bash
WINTER_DATA_DIR="$(mktemp -d)" ./scripts/start.sh
```

- [ ] `GET /api/v1/health` 返回 `app_version: "0.2.0"`、`api_version: "1.1"`、`db_schema_version: 2`、`node_count: 32`。
- [ ] 使用旧 M1 数据库副本启动确认数据与进度完整保留、不被新种子覆盖且自动升至 schema v2。
- [ ] 读写节点 Markdown/LaTeX 笔记并核对 `mastery_status` 不变；执行 `replace` 导入确认保留节点笔记未丢失。
- [ ] 创建文献并关联未掌握前置节点，上传合法 PDF 后检查响应头、替换旧文件、删除 PDF/文献后检查 `<WINTER_DATA_DIR>/uploads/pdfs/` 无残余文件。

请协调会话安排全新独立 Antigravity（agy）只读会话对 Step 1（`M2-BE-1` / `M2-FE-1`）执行快速复审。

## 2026-12-31 · M2-BE-2 · Antigravity 后端 · 已交付，待独立快速复审

- 工作目录 `/home/canjia/Projects/Winter-OS/worktrees/backend`，分支 `dev/backend`。
- 启动同步：原 `HEAD` 为 `de927347c32316facfb64bb894c9e9b526273379`，执行 `git merge --no-ff 05e370106da6a4debbb03fc2731be996b622bbd3` 同步 M2 Step 2 派发基线，合并提交 `f527574d870ec06c7d721ffa714c6d0cd0bc54b8`（API v1.1，D-010 / D-011）。
- 实现与测试提交：`41d15cf27fe32732161a30cc796e465e5367fe33`。
- 严格遵守文件归属边界（仅修改 `backend/**` 与 `docs/handoff/backend.md`）。未推送远程仓库。

### 改动摘要与文件清单

1. **收口 `M2-S1-P2-3`（`backend/app/services/papers.py`、`backend/tests/test_m2_step1.py`）**：
   - `content_disposition` 在非纯安全 ASCII 分支先剥离 `.pdf` 后缀再清洗 stem 并 `.strip("._ ")`，纯中文文件名 ASCII 兜底回退为 `<paper_id>.pdf`（同时保留 `filename*=UTF-8''...`）。
   - `save_paper_pdf` 在流式读取循环中一旦 `len(head) >= len(PDF_MAGIC)` 立即校验 `%PDF-` 魔数，不合法提前返回 `422 VALIDATION_ERROR` 且不留临时文件；相应更新 `test_m2_step1.py` 中 `oversized_raw` 断言为 `422 VALIDATION_ERROR`（`oversized_pdf` 继续验证 `413 PAYLOAD_TOO_LARGE`）。
2. **Pydantic 模型扩展（`backend/app/schemas.py`）**：新增 `GoalStatus`、`FocusMode`、`FocusStatus`、`ReflectionPeriod`、`WeeklyGoal`、`WeeklyGoalPatch`、`FocusStart`（`pomodoro` 校验 `planned_minutes` `1..180`）、`FocusFinish`、`ReflectionInput`（`content_md` 最高 200,000 字符）。
3. **业务服务与路由（`backend/app/services/learning.py`、`backend/app/routers/learning.py`、`backend/app/main.py`）**：
   - 4.10 每周目标：`GET/POST /api/v1/weekly-goals`、`PATCH/DELETE /api/v1/weekly-goals/{goal_id}`；`actual_minutes` 按 `[week_start, week_start + 6天]` 动态聚合 `study_logs`（绑定 `node_id` 仅统计该节点，否则全站该周）；支持显式 `node_id: null` 与省略字段保留原值；绝不修改 `mastery_status`。
   - 4.11 专注计时：`GET /api/v1/focus-sessions`、`POST /start`、`POST /{id}/finish`、`POST /{id}/cancel`；单运行会话约束（已有 `running` 再 `start` 返回 `409 CONFLICT`）；`finish` 仅允许 `running` 状态（否则 `409`），单事务内写入 `study_logs`、累加 `daily_tasks.actual_minutes`、置会话 `completed` 并关联 `study_log_id`，严禁修改节点 `mastery_status`；`cancel` 仅允许 `running` 状态（否则 `409`），不生成 `study_logs`。
   - 4.12 每日/每周复盘：`GET /api/v1/reflections`、`PUT/DELETE /api/v1/reflections/{period_type}/{period_key}`，校验 `period_type` 与合法 `YYYY-MM-DD`。
   - 4.13 学习统计：`GET /api/v1/analytics/learning?days=14&end_date=...`，严格按 API v1.1 口径返回 `days`（`1..90`）升序补 `0` 的 `daily_minutes`、`tasks_completed`（`task_date == date` 且 `status == 'done'`）、`current_streak_days`（当天 > 0 从当天起算，否则从前一天起算）、`by_domain` 与 `papers_summary`。
4. **全量导出 v1.1（`backend/app/routers/overview.py`）**：`GET /api/v1/export/data` 升级为 `export_version: "1.1"`、`db_schema_version: 2`，补齐 `node_notes`、`papers`（不含 `pdf_storage_key` 或绝对路径）、`weekly_goals`、`focus_sessions`（不截断）、`reflections`（不截断）。
5. **测试（`backend/tests/test_m2_step2.py`）**：新增 7 项 M2 Step 2 综合测试。

### 测试报告

- 环境：Ubuntu，Python 3.14.4，pytest 9.2.0，ruff 0.17.8。工作目录 `/home/canjia/Projects/Winter-OS/worktrees/backend`。
- 命令与退出码：
  - `WINTER_DATA_DIR="$(mktemp -d)" backend/.venv/bin/pytest -v backend/tests --tb=short` → 退出码 `0`（41 passed, 1 warning in 5.27s；每例独立 `tmp_path`）
  - `backend/.venv/bin/ruff check backend/app backend/tests` → 退出码 `0`（`All checks passed!`）
  - `backend/.venv/bin/pip check` → 退出码 `0`（`No broken requirements found.`）
  - `git diff --check` → 退出码 `0`
- 首轮修正记录：初跑 `finish_focus_session` 与 `cancel_focus_session` 传给 `fail(...)` 的关键字参数 `status=` 与形参冲突，已改为 `current_status=`；清理 `ruff` 报告的 2 处 `FURB162`（移除 `.replace("Z", "+00:00")`）与 2 处 `SIM117`（合并嵌套 `with`）；复跑全量通过。

| 文件 | 收集 | 通过 | 失败 | 跳过 |
|---|---:|---:|---:|---:|
| `backend/tests/test_api.py` | 23 | 23 | 0 | 0 |
| `backend/tests/test_m2_step1.py` | 7 | 7 | 0 | 0 |
| `backend/tests/test_m2_step2.py` | 7 | 7 | 0 | 0 |
| `backend/tests/test_start.py` | 4 | 4 | 0 | 0 |
| **合计** | **41** | **41** | **0** | **0** |

### 已知问题、未验证项与风险

- 保留 1 条既有 `StarletteDeprecationWarning`（httpx 与 `starlette.testclient` 适配弃用提示）。
- `POST /api/v1/papers/{paper_id}/pdf` 经过 FastAPI multipart 解析后才进入 `save_paper_pdf` 流式魔数早退，因此超大非 PDF 仍会在中间件层面受 `52 MiB` 原始体上限保护；在服务层首块 ≥ 5 字节即提前返回 `422` 且不落盘。
- 尚未与 `M2-FE-2` 真实前端联调，未验证浏览器端专注计时跨刷新恢复、SVG 统计图交互及 iPad Chrome / Tailscale Serve 实机表现。
- 并发双请求同时调用 `POST /api/v1/focus-sessions/start` 由 SQLite 事务与 `focus_single_running` 唯一部分索引兜底返回 `409 CONFLICT`；当前单进程 SQLite `BEGIN IMMEDIATE` 已覆盖常规并发，未做多进程压测。

### 启动方式与人工验收建议

```bash
WINTER_DATA_DIR="$(mktemp -d)" ./scripts/start.sh
```

- [ ] 上传纯中文 PDF 文件名（如 `脑电论文.pdf`），检查 `GET /api/v1/papers/{id}/pdf` 响应头包含 `filename="<paper_id>.pdf"` 与 `filename*=UTF-8''...`。
- [ ] 创建节点绑定与全站每周目标，录入本周与跨周学习记录核对 `actual_minutes` 动态聚合。
- [ ] 开启专注会话后二次开启确认返回 `409`；结束后确认写入 `study_logs`、累加任务时长且节点 `mastery_status` 不变；取消会话确认不写入 `study_logs`。
- [ ] 验证每日/每周复盘读写与删除；查看 `/api/v1/analytics/learning` 当天无打卡时连续天数保留；下载 `/api/v1/export/data` 确认 `export_version: "1.1"` 且无 `pdf_storage_key` 或路径泄露。

请协调会话在 `M2-FE-2` 交付后集成并安排全新独立 Antigravity（agy）只读会话对 Step 2 执行快速复审，再进入 `M2-INT` 全量 Codex 工程复审。

## M2-BE-R1 后端返修交付

- dev/backend 从 1737ed118a43e76e1f904cfaaeaed70574138132 合入 main 派发 a68d2c201b9e57ed043e011b2aa38e654366b0c4，合并提交 01f97363fbce9a64641cb3017eec55f16cbbc7ca。
- 实现与测试 `d6bbc3b442639fa488bf8ab65ce09d4dab7ede61`。
- M2-INT-P1-001 / P2-001：短读预检后在事务外流式校验和落盘，短写事务重读文献、更新并组装响应。失败清新文件，替换及两种删除提交后再清旧文件，清理异常记警告。
- M2-INT-P2-003 / P2-004：目标查询、创建及修改校验周一和完整周范围，周复盘写删校验周一。统计拒绝下溢，连续天数到最小日期终止。

### 开发自测

仓库根目录使用 backend/.venv/bin 优先的 PATH、PYTHONPATH 指向仓库根目录，独立临时 WINTER_DATA_DIR，前台执行。

- 修复前 `pytest -v backend/tests/test_m2_step2.py -k r1 --tb=short` 退出 1，收集 26，选中 19，通过 0，失败 19，跳过 0，未选 7。原件不可下载 4，清理异常 3，并发保存超时 1，目标和周复盘校验 8，统计溢出 3。将慢盘阻塞点细化至 write 后在合并基线临时副本复跑同样 19 失败。
- 修复后 `pytest -v backend/tests --tb=short` 退出 0，收集 60，通过 60，失败 0，跳过 0，含 test_start.py 4 项，5.46 秒。既有 Starlette TestClient/httpx 弃用警告 1 条。
- `ruff check backend/app backend/tests` 修正导入排序后通过，与 `pip check`、`git diff --check` 均退出 0。

### 风险和验收

清理失败或进程崩溃可能遗留孤立文件。用 SQLite 授权回调拒绝 COMMIT、模拟写入阻塞与权限失败，未做真实断电、磁盘故障、多进程压测或前端联调。由协调会话集成后安排全新只读 Codex 复审。

交接时 shell 误执行启动脚本，产生被忽略的 frontend/node_modules 和 frontend/dist，未改动受跟踪的前端文件。8000 端口被占用，启动退出。后端可在空闲端口运行 `WINTER_DATA_DIR="$(mktemp -d)" backend/.venv/bin/python -m uvicorn backend.app.main:app --port 8011`。人工核验替换与删除后下载结果、上传期间保存每日复盘、周二拒绝与周一通过，以及最小日期统计 1 天成功和 14 天拒绝。

## M2-BE-R2 · 2026-12-31

从干净的 dev/backend `b35390b6f76a26c832008dc8bb6dd00ec0e13b4b` 以 --no-ff 合入 `0e6a6be253219506209967eb0c769d341d062a8c`，合并基线 `723df87fa34330b342cac6fa6a35aebb33f129ea`。实现与测试 `033870c97236a11bb103f429ab70c0749e7ba290`。

- M2-INT-P1-001 在提交前取消时清理临时及新文件。进入 AnyIO 屏蔽区后由 _commit_pdf 独占清理责任，回滚删新件，成功后尽力删旧件。ASGI 请求分别在改名后、事务写入后（线程屏障）、提交返回后取消，核对 SQLite 键、磁盘文件集合及内容和 GET 下载。
- M2-INT-P2-003 保留 Day 校验与 PUT 周一限制。精确匹配旧周二记录后允许删除，重复删除返回 422，同周周一内容保持不变。

### 前台验证

使用 backend/.venv、PYTHONPATH 指向工作区，WINTER_DATA_DIR 为独立临时目录。以下为开发自测。

- 修复前 `pytest -v backend/tests/test_m2_step2.py -k r2_ --tb=short` 退出 1，收集 30，选中 4，通过 0，失败 4，跳过 0，未选 26。提交前多出文件，提交中及提交后文件集合与数据库不符，旧记录首次删除实得 422。调整 AnyIO 导入后用最终测试在合并基线临时副本再次确认 4 项失败。
- 修复后 `pytest -v backend/tests --tb=short` 退出 0，收集 64，通过 64，失败 0，跳过 0，含 test_start.py 4 项，5.72 秒。既有 Starlette TestClient/httpx 弃用警告 1 条。
- `ruff check backend/app backend/tests`、`pip check`、`git diff --check` 均退出 0。

### 风险与验收

未测真实网络断连、断电、磁盘故障与前端联调。进程崩溃或清理权限不足可能遗留孤立文件。待协调者集成并安排全新只读 Codex 复审。

启动可用 `WINTER_DATA_DIR="$(mktemp -d)" backend/.venv/bin/python -m uvicorn backend.app.main:app --port 8011`。人工验收时在隔离数据中替换附件并取消，核对下载与存储键，再用含旧周二和同周周一记录的测试库核验只读、精准删除、重复删除及周一记录保留。

## M3-BE 46f4397
隔离 test_backup.py 1 passed，覆盖下载校验恢复和跨站拒绝。启动 uvicorn backend.app.main:app。人工检查带附件往返、before-*.zip、异常中断。限制 Linux flock，展开 1 GiB，仅 STORE，旧 PDF 保留。业务字段语义校验、复杂恶意 SQLite、并发断电及性能回归仍待验证完善。

## M3-BE-R1 b2471ba
后端全套 67 passed (5.77s)，两个 1 MiB PDF 下载加校验样本 33ms。第二次链接 ENOSPC、并发下载恢复、无关文件保留及旧引用回收通过。启动 uvicorn backend.app.main:app，人工验收中断后重启核对附件与 before 包。真实掉电、极限大包未实测。上传解析后持独占锁，Linux 本地文件系统。启动按恢复日志与 SQLite 有效引用清理。

## M3-BE-R2 e224627
旧库临时副本 122→121，修前恢复 200 仍 121，修后恢复 122。自动留存快照覆盖了输入库，已隔离目录。新增任务及换 PDF 后断言恢复任务数和原附件字节，全测 67 passed 5.94s。启动同上，人工重复旧库往返。

## M3-BE-R3 e1eb9ef
基线 e33c948。导出和导入均拒绝共享 PDF 键、无时区专注起止时间及状态矛盾。恢复已提交后清理失败返回 200 和 cleanup_pending=true，附件清理日志留待启动重试。后端全测 69 passed 6.12s，一条 TestClient 弃用提示，变更文件 Ruff 通过。回归包含重算摘要的异常包、模拟旧附件删除失败及重启清理。隔离启动同上，人工确认恢复后清理提示、解除权限故障再启动及附件可读性。未实测真实断电或持续磁盘故障。

## M3-BE-R4 294e3d9
基线 c32df48。下载仅在生成独立 ZIP 时独占，请求结束或异常退出清理临时目录。暂停 ASGI 响应体发送时 health 在一秒内返回 200，注入断连后确认目录移除。后端全测 70 passed 5.92s，TestClient 弃用提示一条，变更文件 Ruff 通过。启动同上，人工限速下载期间检查健康接口和取消后的临时目录。真实网络限速与进程强杀未测。

## M3-BE-R5 a756d14
基线 da4cec4。导出与恢复共用 1 GiB 数据量及 10000 附件上限，上传请求体另留 4 MiB，超限提示 1028 MiB。复用 1 MiB 分块验证 validate 和 restore 中间件接受上限数据加 ZIP 开销及表单、接受 1028 MiB、超一字节报 422。全测 71 passed 5.86s，TestClient 弃用提示一条，变更文件 Ruff 通过。隔离启动同上，人工验收建议用大包往返，未实际创建或上传 GiB 文件。
