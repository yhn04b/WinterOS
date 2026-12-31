# 集成与审查

当前记录按任务 ID 追加，保留历史。

## 记录模板

- 日期、任务 ID、状态、负责人
- 基线提交与接口版本
- 两端交付提交、集成提交、测试环境和复现步骤
- 问题级别、文件和行号、影响、修复责任方、复审提交与结论
- 阻塞项、下一步及接收人

## 2026-12-31 · M1-INT · 已集成，待独立 Codex 审查

- **日期 / 任务 ID / 状态 / 集成负责人**：2026-12-31｜`M1-INT`｜已集成，待独立 Codex（`gpt-6.3-astra`）只读审查｜主仓库协调会话
- **基线提交与接口版本**：基线 `279316e`｜接口版本 `API v1.0`（`docs/API.md`）
- **两端交付与集成提交**：
  - `M1-BE`（`dev/backend`）：交接提交 `c25eb81`（实现与测试提交 `6a751d6`）
  - `M1-FE`（`dev/frontend`）：交接提交 `9c3b483`（实现与测试提交 `a614282`）
  - 集成代码合并提交：`8626128`（`--no-ff` 合入，零冲突；`git diff --name-status 279316e..8626128` 确认仅含各自允许路径，未触碰共享契约）
- **审查范围命令**：
  ```bash
  git diff 279316e..8626128
  ```
- **集成环境与验证结果**：Ubuntu｜Python 3.14.4｜Node v22.22.1｜npm 9.2.0
  1. 前端（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`
     - `typecheck`（`tsc --noEmit`）：通过（0 错误）
     - `vitest run`：`Test Files 5 passed (5)`、`Tests 12 passed (12)`（耗时 1.01s）
     - `vite build`：通过（输出 `dist/index.html`、`dist/assets/index-CvYJ03Ni.css` 30.77 kB、`dist/assets/index-DJN5v_Du.js` 277.19 kB）
     - 注：`npm ci` 提示上游依赖树存在 8 条审计告警（3 moderate / 2 high / 3 critical），未执行破坏性升级。
  2. 后端（`worktrees/integration`）：新建 `backend/.venv` 安装 `backend/requirements.txt` 后运行 `backend/.venv/bin/pytest -q backend/tests`
     - 结果：`23 passed, 1 warning in 3.81s`（1 条 Starlette `TestClient`/`httpx` 弃用警告）
  3. 真实单源启动脚本 `./scripts/start.sh` 端到端 HTTP 冒烟（隔离临时 `WINTER_DATA_DIR`、`WINTER_HOST=127.0.0.1`、`WINTER_PORT=18091`）：
     - `CHECK 1`: `GET /` 返回构建后的 Vite `index.html`（HTTP 200，含 `<div id="root">` 与 `/assets/`）
     - `CHECK 2`: `GET /tree` SPA 深层路由回退返回 `index.html`（HTTP 200）
     - `CHECK 3`: `GET /api/v1/health` 返回 `status=ok`, `api_version=1.0`, `db_schema_version=1`, `node_count=32`, `task_count=0`
     - `CHECK 4`: `GET /api/v1/tree` 返回 8 领域、32 节点、47 条无悬空边，`dsp_fft` 含全部 10 个核心教学字段与 2 个未掌握前置
     - `CHECK 5`: `GET /api/v1/progress/overview` 返回 HTTP 200 且含 8 领域统计
     - `CHECK 6`: `POST /api/v1/tasks` 关联 `dsp_fft` 返回 HTTP 201 且 `unmet_prerequisites` 含 2 项（不阻断）
     - `CHECK 7`: `POST /api/v1/study-logs` 关联 `dsp_fft` 与上述任务记 30 分钟，返回 HTTP 201
     - `CHECK 8`: `PATCH /api/v1/tasks/{task_id}` 标为 `done` 返回 HTTP 200、`mastery_reminder=True`、`actual_minutes=30`
     - `CHECK 9`: `GET /api/v1/nodes/dsp_fft` 返回 `mastery_status="not_started"`（未被自动改写）、`logged_minutes=30`
     - `CHECK 10`: `GET /api/v1/export/data` 返回 HTTP 200、`export_version="1.0"` 且含 `domains`、`nodes`、`edges`、`tasks`(1)、`study_logs`(1)
     - 停止验证：`SIGINT` 后 `start.sh` 退出码 `0`，端口 `18091` 已释放，临时数据目录已清理。
- **审查结论**：待独立 Codex（`gpt-6.3-astra`）只读会话审查后补充。
- **未验证项**：
  1. 真机 iPad Chrome 触控操作、软键盘遮挡与视口表现；
  2. Tailscale Serve HTTPS 私有网络实际访问验证；
  3. 32 节点真实 BCI 初始种子在图谱视图下的视觉密度与人工交互体验；
  4. 独立只读代码审查（`git diff 279316e..8626128`）。
- **阻塞项**：无。
- **下一步及接收人**：交由全新只读 Codex（`gpt-6.3-astra`）会话在 `/home/canjia/Projects/Winter-OS/worktrees/integration` 执行独立代码审查；若 Codex 审查不可用，必须先暂停并向用户汇报，未经用户确认不得自动切换备选模型。
