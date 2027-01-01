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

## 2026-12-31 · M1-INT-R1 · 已重新集成，待独立工程复审

- **日期 / 任务 ID / 状态 / 集成负责人**：2026-12-31｜`M1-INT-R1`｜已重新集成，待独立 Codex（`gpt-6.3-astra`）只读工程复审｜主仓库协调会话
- **R0 首审结果（保留历史，不混用证据）**：
  - 首审目标 R0：`1216ddd708403157798037d1af64ed93d92f9948`（原集成代码 `8626128b50b7eea7909c0e477a7180d809e70fe5`，首审基线 `279316e88534bb7010be4e0e32aee3cc5cd0e4c7`）
  - 首审结论：**FAIL**（P0=0，P1=3，P2=4）；首审隔离运行后端 `test_api.py` 20 项、前端 Vitest 12 项与生产构建（含类型检查）通过，未运行 `test_start.py` 3 项，未完成真实浏览器 E2E、iPad 真机及私网部署验证；首审报告未自行确认精确模型标识，复审时由调用方核实并记录。协调者此前冒烟记录单独保留，勿混作独立审查证据。
- **R1 集成提交信息**：
  - R1 派发提交（`main`）：`27ec43efa6a28fc7af0a2b179e066dec76baa3cf`（API v1.0，D-007 语义澄清）
  - `M1-BE-R1`（`dev/backend`）：交接 `0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`（实现 `65295cfd0dbfc1f01d80fd1af8d8b5ae1c910915`）
  - `M1-FE-R1`（`dev/frontend`）：交接 `96afd422d9ca3d7394c826bce8c800a3b677147c`（实现 `e63de1829043365385a791032519bbf85cd22d0f`）
  - R1 代码合并提交：`a3b10ce9e769b64caab3e799de619936ef7744cd`（`--no-ff` 零冲突合入，确认 `R0` 为其祖先）
- **复审差异范围命令**：
  ```bash
  git diff 1216ddd708403157798037d1af64ed93d92f9948..HEAD
  ```
- **教学内容复核结论（主仓库协调会话执行）**：**PASS**
  - 已核查 `backend/app/data/bci_seed_tree.json` 在 `M1-P2-003` 的修订差异：`math_linear_algebra` 与 `eeg_channels` 均保留原前置集合（`[]` 与 `["dsp_sample"]`），练习已清晰拆分为「纸笔必做练习」与「可选编程/绘图核对（分别标明建议前置 `python_numpy`、`python_plot`）」，维持 8 领域 / 32 节点 / 47 边与 `1320/645/285` 分钟（核心 18 / 建议 10 / 进阶 4）不变。
- **协调者隔离集成验证报告**（注：**以下为协调者集成验证，不得替代独立工程复审证据**）：
  - 环境：Ubuntu｜Python 3.14.4｜Node v22.22.1｜npm 9.2.0
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）
     - `typecheck`：通过（0 错误）
     - `vitest run`：`Test Files 7 passed (7)`｜`Tests 36 passed (36)`｜0 failed｜0 skipped（耗时 1.50s）
     - `vite build`：通过（`dist/index.html` 0.50 kB、`dist/assets/index-CK975aYX.css` 30.77 kB、`dist/assets/index-B9OGWzdm.js` 283.66 kB）
     - 备注：`npm ci` 仍报告上游依赖树 8 条既有审计告警（3 moderate / 2 high / 3 critical），未执行破坏性升级。
  2. **后端完整测试**（`worktrees/integration`，隔离临时 `WINTER_DATA_DIR`）：`backend/.venv/bin/pytest -v backend/tests --tb=short`（退出码 `0`，耗时 4.31s，1 条 Starlette `TestClient`/`httpx` 弃用警告）
     - `backend/tests/test_api.py`：收集 23 / 通过 23 / 跳过 0 / 失败 0
     - `backend/tests/test_start.py`：收集 4 / 通过 4 / 跳过 0 / 失败 0（含 `--build-2-custom`、`--dev-15-custom`、`--dev-2-default`、`--dev-15-conflict`，空格路径、重启/环境变量传递、冲突与 `SIGINT`/`SIGTERM`）
  3. **真实单源与 `--dev` 隔离联调**（均使用独立 `mktemp -d` 临时数据目录，测完清理）：
     - 组 A（`./scripts/start.sh`，`WINTER_PORT=18092`）：`A1` 健康检查（v1/32节点）；`A2` `/` 与 `/tree` 返回构建 Vite `index.html`；`A3` 种子 8/32/47、18/10/4、`1320/645/285` 分钟及 `M1-P2-003` 练习拆分；`A4` `M1-P1-001` 节点局部 PATCH 保留 `mastery_status` 与 `mastery_updated_at`；`A5` 任务双客户端交叉 PATCH、`dsp_power` 未掌握前置不阻断、同内容二次 `study-logs` 返 201、任务 `done` 返回 `mastery_reminder=True` 且节点状态不变、显式 `node_id: null` 与 `actual_minutes: 0` 生效；`A6` 自环/间接环与含环 `replace` 导入均返回 `422 CYCLE_DETECTED` 且数据未损坏、`merge` 保留 `mastered` 进度；`A7` 删日志与删任务保留剩余学习记录；`A8` `M1-P1-003` 共 105 条日志下 `limit=100` 返回 100 条且 `total_minutes=1055`，`export/data` 返回全部 105 条；`A9a`/`A9b` `SIGINT` 退出码 `0` 释放端口 `18092`、同目录重启数据全部持久化。
     - 组 B（真实 `--dev`，`WINTER_PORT=18093`）：`B1` Vite 代理（`http://127.0.0.1:5173/api/v1/health` 与 `/api/v1/tasks`）转发至自定义后端 `18093` 均返回 HTTP 200 且 `node_count=32`；`B2` `SIGINT` 后退出码 `130`，端口 `18093` 与 `5173` 均已释放。
- **未验证项**：
  1. 独立只读 Codex（`gpt-6.3-astra`）工程复审（本提交即复审目标 R1）；
  2. 真实浏览器端到端人工交互操作（无头 Chrome 仅由前端在 mock 下测了 768/820/1024px 热区，待人工体验）；
  3. 真机 iPad Chrome 触控手感、软键盘遮挡与图谱操作体验；
  4. Tailscale Serve HTTPS 私有网络实机访问；
  5. 弱网响应丢失导致的重复提交人工观察与同字段并发冲突（按 D-007 记为 M1 已知限制）。
- **阻塞项**：无。
- **下一步及接收人**：交由全新只读 Codex（`gpt-6.3-astra`）会话执行 M1 独立工程复审（调用方核实并记录精确模型标识）。若 Codex 审查不可用，必须暂停并向用户汇报，未经用户确认不得自动切换备选模型。即使复审 PASS，仍须停在 M1 等待用户人工体验和验收授权后再合入 `main`，**暂停 M2**。

## 2026-12-31 · M1-INT-R2 · 已重新集成，待全新只读 Codex 正式复审

- **日期 / 任务 ID / 状态 / 集成负责人**：2026-12-31｜`M1-INT-R2`｜已重新集成，待全新只读 Codex（`gpt-6.3-astra`）大环节正式复审｜主仓库协调会话
- **前置审查链（保留历史，不混用证据）**：
  - R0 首审目标：`1216ddd708403157798037d1af64ed93d92f9948`（结论 FAIL：P0=0, P1=3, P2=4）
  - R1 复审目标：`ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`（结论 **FAIL**：5 项已解决：`M1-P1-002`、`M1-P1-003`、`M1-P2-001`、`M1-P2-002`、`M1-P2-003`；2 项部分解决：`M1-P1-001`、`M1-P2-004`；无新增独立编号，无后端业务返修）
  - `dev/frontend` 预审（`bcfaa72c9d81a63123e10f4722825e72d3a4e31b`）：前端预审 `CONDITIONAL PASS`（`M1-P1-001` 已解决；补测发现 `M1-P2-004` 晚到写入错误覆盖新查询错误），正式集成复审 `BLOCKED`（尚未集成 R2）
- **R2 集成提交信息**：
  - `dev/backend`（无改动）：`0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`（实现 `65295cfd0dbfc1f01d80fd1af8d8b5ae1c910915`）
  - `M1-FE-R2`（`dev/frontend`）：最终交接 `42325bfbe7282761dc9680abae9014ebe80cc0db`（含首轮实现 `0651c0051498f9dd2ee4db8f4799b08f5c07d055` / 交接 `bcfaa72c9d81a63123e10f4722825e72d3a4e31b`，以及 P2 补修实现 `44c21070b705ac83acad8bda1d5745462d342a8b`）
  - R2 代码合并提交：`020d2b0f256186db5bea10bb63974b5ac729237e`（`--no-ff` 零冲突合入，确认 R1 为其祖先）
- **复审差异范围命令**：
  ```bash
  git diff ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09..HEAD
  ```
- **协调者隔离集成验证报告**（注：**以下为协调者集成验证，不得替代独立正式复审证据**）：
  - 环境：Ubuntu｜Python 3.14.4｜Node v22.22.1｜npm 9.2.0
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）
     - `typecheck`：通过（0 错误）
     - `vitest run`：`Test Files 8 passed (8)`｜`Tests 48 passed (48)`｜0 failed｜0 skipped（耗时 1.59s；含新增 `lateerror.test.tsx` 5 项、`formPatchDiff.test.tsx` 10 项、`tasksAndMastery.test.tsx` 11 项、`studyLogs.test.tsx` 12 项）
     - `vite build`：通过（`dist/index.html` 0.50 kB、`dist/assets/index-CK975aYX.css` 30.77 kB、`dist/assets/index-CgXi_aiD.js` 284.55 kB）
     - 备注：`npm ci` 仍报告上游依赖树 8 条既有审计告警（3 moderate / 2 high / 3 critical），未执行破坏性升级。
  2. **后端完整前台隔离测试**（`worktrees/integration`，隔离临时 `WINTER_DATA_DIR`）：`backend/.venv/bin/pytest -v backend/tests --tb=short`（退出码 `0`，耗时 4.39s，1 条 Starlette `TestClient`/`httpx` 弃用警告）
     - `backend/tests/test_api.py`：收集 23 / 通过 23 / 跳过 0 / 失败 0
     - `backend/tests/test_start.py`：收集 4 / 通过 4 / 跳过 0 / 失败 0
  3. **真实单源与 `--dev` 隔离冒烟**（均使用独立 `mktemp -d` 临时数据目录，测完清理）：
     - 组 A（`./scripts/start.sh`，`WINTER_PORT=18094`）：`A1` 健康检查（v1/32 节点）；`A2` `/` 与 `/tree` 返回构建 Vite 页；`A3` 树 8/32/47；`A4` 含内部换行 `learning_topics: ["one\ntwo", "three"]` 在仅 PATCH `title` 后读回保持原样；`A5` `SIGINT` 退出码 `0` 且端口 `18094` 释放。
     - 组 B（真实 `--dev`，`WINTER_PORT=18095`）：`B1` Vite 代理（`http://127.0.0.1:5173/api/v1/health` 与 `/api/v1/tasks`）转发至自定义后端 `18095` 均返回 HTTP 200；`B2` `SIGINT` 后退出码 `130`，端口 `18095` 与 `5173` 均释放。
- **未验证项与风险**：
  1. 全新只读 Codex（`gpt-6.3-astra`）大环节正式复审（本提交即复审目标 R2）；
  2. 真实浏览器人工交互 E2E、真机 iPad Chrome 触控/软键盘与 Tailscale Serve HTTPS 私网访问；
  3. 弱网响应丢失导致的重复提交人工观察与同字段并发冲突（按 D-007 记为 M1 已知限制）；
  4. R1 独立复审后台并行时 `test_start.py` 默认端口 `--dev` SIGINT 退出等待超时曾出现一次偶发（前台重跑均通过，原因未完全确定，继续观察）。
- **阻塞项**：无。
- **下一步及接收人**：交由**全新只读 Codex（`gpt-6.3-astra`）会话**执行 M1 大环节正式复审（严禁复用 `M1-FE-R2` 或其他开发/返修会话；调用方核实并记录精确模型标识）。若 Codex 审查不可用，必须暂停并向用户汇报，未经用户确认不得切换模型。即使复审 PASS，仍须停在 M1 等待用户人工体验与授权后再合入 `main`，**暂停 M2**。

## 2026-12-31 · M1-INT-R3 · 已重新集成，待全新只读 Codex 正式复审

- **日期 / 任务 ID / 状态 / 集成负责人**：2026-12-31｜`M1-INT-R3`｜已重新集成，待全新只读 Codex（`gpt-6.3-astra`）正式复审｜主仓库协调会话
- **前置审查链（保留历史，不混用证据）**：
  - R0 首审目标：`1216ddd708403157798037d1af64ed93d92f9948`（FAIL：P0=0, P1=3, P2=4）
  - R1 复审目标：`ca06b22dcf5c9dfac57c3e5f00181e1943cb3e09`（FAIL：5 项已解决，2 项部分解决）
  - R2 复审目标：`1be71bf5850ebc04d17e3074f4764e501b9524ae`（**`CONDITIONAL PASS`**：原有 7 项缺陷全部关闭，P0=0, P1=0，新增 1 项前端 P2 `M1-P2-005` 详情抽屉跨节点异步竞态）
- **R3 集成提交信息**：
  - `dev/backend`（无改动）：`0a487c5b45ddad43b715c48e3ee1f6a7269e54b2`
  - `M1-FE-R3`（`dev/frontend`）：派单合并 `dcf256ed18b8b12e00eccaca685e681f9249697e`、实现与测试 `4d0ef7e7778e31f134bdc08bcfb5f785fd286321`、交接 `1b93881914c67e89e3d3cd5a148cbbd3b9c7ff28`
  - R3 代码合并提交：`c342371dc60a894cbd888cdf3ed0a7c22758f058`（`--no-ff` 零冲突合入，确认 R2 为其祖先）
- **复审差异范围命令**：
  ```bash
  git diff 1be71bf5850ebc04d17e3074f4764e501b9524ae..HEAD
  ```
- **协调者隔离集成验证报告**（注：**以下为协调者集成验证，不得替代独立正式复审证据**）：
  - 环境：Ubuntu｜Python 3.14.4｜Node v22.22.1｜npm 9.2.0
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）
     - `typecheck`：通过（0 错误）
     - `vitest run`：`Test Files 8 passed (8)`｜`Tests 54 passed (54)`｜0 failed｜0 skipped（耗时 1.73s；含 `knowledgeTree.test.tsx` 新增 6 项 `M1-P2-005` 回归）
     - `vite build`：通过（`dist/index.html` 0.50 kB、`dist/assets/index-CK975aYX.css` 30.77 kB、`dist/assets/index-BfIN7UFA.js` 284.79 kB）
     - 备注：`npm ci` 仍报告上游依赖树 8 条既有审计告警，未执行破坏性升级。
  2. **后端完整前台隔离测试**（`worktrees/integration`，隔离临时 `WINTER_DATA_DIR`）：`backend/.venv/bin/pytest -v backend/tests --tb=short`（退出码 `0`，耗时 4.34s，1 条 Starlette `TestClient`/`httpx` 弃用警告）
     - `backend/tests/test_api.py`：收集 23 / 通过 23 / 跳过 0 / 失败 0
     - `backend/tests/test_start.py`：收集 4 / 通过 4 / 跳过 0 / 失败 0
  3. **真实单源与 `--dev` 隔离冒烟**（均使用独立 `mktemp -d` 临时数据目录，测完清理）：
     - 组 A（`./scripts/start.sh`，`WINTER_PORT=18096`）：`A1` 健康检查（v1/32 节点）；`A2` `/` 与 `/tree` 返回构建 Vite 页；`A3` 树 8/32/47；`A4` `PATCH dsp_fft -> in_progress` 在 `GET` 持久化；`A5` `SIGINT` 退出码 `0` 且端口 `18096` 释放。
     - 组 B（真实 `--dev`，`WINTER_PORT=18097`）：`B1` Vite 代理（`http://127.0.0.1:5173/api/v1/health` 与 `/api/v1/tasks`）转发至自定义后端 `18097` 均返回 HTTP 200；`B2` `SIGINT` 后退出码 `130`，端口 `18097` 与 `5173` 均释放。
- **未验证项与风险**：
  1. 全新只读 Codex（`gpt-6.3-astra`）正式复审（本提交即复审目标 R3）；
  2. 同一节点关闭后重开的延迟响应已有代次保护，尚未单独编写回归用例；
  3. 真实浏览器人工交互 E2E、真机 iPad Chrome 触控/软键盘与 Tailscale Serve HTTPS 私网访问；
  4. 弱网响应丢失导致的重复提交人工观察与同字段并发冲突（按 D-007 记为 M1 已知限制）。
- **阻塞项**：无。
- **下一步及接收人**：交由**全新只读 Codex（`gpt-6.3-astra`）会话**执行 M1-R3 正式复审（严禁复用 `M1-FE-R3` 或其他开发/返修会话；调用方核实并记录精确模型标识）。若 Codex 审查不可用，必须暂停并向用户汇报，未经用户确认不得切换模型。复审 PASS 后出具 M1 四件套等待用户人工体验与授权后再合入 `main`，**暂停 M2**。

## 2026-12-31 · M1-INT-R3 独立工程复审最终结论 · PASS

- **日期 / 任务 ID / 正式裁定**：2026-12-31｜`M1-INT-R3`｜**`PASS`（通过：P0=0，P1=0，P2=0）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标 `R3`：`e715999f8e4cc0af5fc36b36ffb52632fa1ba525`｜R2 基线：`1be71bf5850ebc04d17e3074f4764e501b9524ae`（祖先关系通过）
  - 审查前后工作区均干净；仅变更 2 个前端组件与 1 个测试文件（后端、数据库、启动脚本、API v1.0 契约均未变）。精确模型标识由调用方核实。
- **缺陷总闭环**：
  - 原 7 项缺陷（`M1-P1-001`、`M1-P1-002`、`M1-P1-003`、`M1-P2-001`、`M1-P2-002`、`M1-P2-003`、`M1-P2-004`）：均维持已解决，无回归。
  - 新增 `M1-P2-005`（节点详情抽屉跨会话异步竞态）：**已解决（本轮关闭）**，无新增缺陷。
- **独立动态验证证据**（与协调者集成验证严格分离，均在临时隔离副本与临时数据库执行）：
  - R2 旧实现运行 R3 新增 6 项测试：`6/6` 预期失败；
  - R3 前端完整 Vitest：`54/54` 通过；`tsc --noEmit` 通过；Vite 生产构建通过；
  - 后端 `pytest`：`27/27` 通过（1 条 Starlette `TestClient`/`httpx` 弃用警告）；
  - 独立补测：同一节点关闭重开 `6/6` 通过；跨节点且新写入仍挂起 `6/6` 通过；
  - 反向验证（移除会话代次校验仅保留节点 ID 判断）：同节点重开测试 `3` 项失败（PATCH 成功、PATCH 失败、DELETE 失败），确认会话代次保护真实生效。
- **非阻断性测试建议**：后续 M2 将「同一节点关闭重开」及「新写入挂起期间按钮保护」补充入正式回归集，防止未来误删会话代次校验。
- **证据边界**：静态代码审查、隔离前后端自动化测试、独立竞态补测及反向验证均已完成；真实浏览器 E2E、iPad 真机触控及真实数据库未在本次独立复审中验证；测试期间 jsdom 导航未实现提示与 Starlette 弃用警告均未造成失败。
- **放行意见**：`M1` 工程复审 **PASS**（教学内容复核亦已 **PASS**），进入 **M1 人工体验与验收阶段**。**仍须等待用户验收及明确授权后方可合入 `main` 和进入 M2；禁止未授权推送远程。**

## 2026-12-31 · M2 Step 1 集成记录（`M2-BE-1` + `M2-FE-1`，待独立只读 agy 快速复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-Step1-Review` **待独立只读 Antigravity（agy）快速复审**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - `main` 派发基线（`D-011`）：`fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`
  - `M2-BE-1`（`dev/backend`）：交接 `de927347c32316facfb64bb894c9e9b526273379`（实现 `64ad2b08fda9406a646a6852cc82657cb01e6061`）
  - `M2-FE-1`（`dev/frontend`）：交接 `e4670f459fae6bbf94a2e38f38653f7c159b4a0f`（实现 `a2f0c7ab348a751db947a337303ab0bbbde73b09`）
  - `integration` 代码合并提交：`a9946eacfd0b3e1fbae053532dd46537f667a773`（先 `--ff-only` 同步基线，再依次 `--no-ff` 无冲突合入前后端；`diff --name-status` 确认仅改 `backend/**`、`frontend/**`、`docs/handoff/backend.md`、`docs/handoff/antigravity.md`，零越界）
- **复审差异范围命令**：
  ```bash
  git diff fa4b18f70e61c483292abcfd3484a3f28c4c8ac0..HEAD
  ```
- **教学内容复核（协调会话执行）**：**`PASS`** — `backend/app/data/bci_seed_tree.json` 与 `main:docs/seeds/bci_freshman_gpt_v2.json` 逐字节一致（`diff -u` 空输出；8 领域 / 32 节点 / 47 边 / 每节点附定制 `GPT 提问卡`）。
- **协调者隔离集成验证报告**（注：**以下为协调者集成验证，不得替代独立快速复审证据**）：
  - 环境：Ubuntu｜Python 3.14.4｜Node v22.22.1｜npm 9.2.0
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）
     - `typecheck`：通过（0 错误）
     - `vitest run`：`Test Files 10 passed (10)`｜`Tests 67 passed (67)`｜0 failed｜0 skipped（耗时 2.82s）
     - `vite build`：通过（含本地 `dist/assets/pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB、`dist/assets/pdf-AVAxhmeW.js` 501.34 kB、`dist/assets/index-BOvyzAS3.js` 735.49 kB 及 KaTeX 字体；注：`index`/`pdf` 超过 500 kB 建议阈值，`npm ci` 报告 12 条上游依赖树审计告警，未执行破坏性升级）
  2. **后端隔离测试**（`worktrees/integration`，`pip install -q -r backend/requirements.txt` 后用独立临时 `WINTER_DATA_DIR` 运行 `pytest -v backend/tests --tb=short`）：退出码 `0`，**34 passed, 1 warning in 5.12s**（`test_api.py` 23/23、`test_m2_step1.py` 7/7、`test_start.py` 4/4；1 条既有 `StarletteDeprecationWarning`）。
  3. **真实单源 `./scripts/start.sh` 端到端冒烟**（临时 `WINTER_DATA_DIR`，端口 `18098`，测完清理）：10 项全通
     - `PASS 1` `/api/v1/health` → `200`，`app_version: "0.2.0"`、`api_version: "1.1"`、`db_schema_version: 2`、`node_count: 32`；
     - `PASS 2` `/` 与 `/papers` SPA 回退均 `200`；
     - `PASS 3` `/api/v1/tree` → 8/32/47 且首节点首条资源含 `GPT 提问卡`；
     - `PASS 4` `PUT/GET` 节点 `dsp_fft` Markdown+LaTeX 笔记持久化且 `mastery_status` 保持 `not_started`；
     - `PASS 5` `POST /api/v1/papers` 关联 `dsp_fft` → `201` 且返回非空 `unmet_prerequisites`（不阻断）；
     - `PASS 6` 非 PDF 上传 → `422`；
     - `PASS 7` 合法最小 `%PDF-1.4` 上传 → `200`（`has_pdf: true`，未暴露 `pdf_storage_key`）；
     - `PASS 8` `GET /api/v1/papers/{id}/pdf` → `200`，响应头含 `Content-Type: application/pdf`、`Content-Disposition: inline`、`X-Content-Type-Options: nosniff`，磁盘 `<WINTER_DATA_DIR>/uploads/pdfs/` 存在 1 个文件；
     - `PASS 9` `DELETE /api/v1/papers/{id}` → `200`，磁盘 PDF 目录已清空无残余；
     - `PASS 10` `SIGINT` 优雅退出码 `0` 且端口 `18098` 已释放。
  4. 冒烟后 `git -C worktrees/integration status -sb` 干净。
- **未验证项与风险**：
  1. 真实浏览器端到端渲染（Markdown/KaTeX 视觉效果、`pdfjs-dist` Canvas 真实 PDF 翻页缩放与接近 50 MiB 文件内存占用）；
  2. 真机 iPad Chrome 触控热区、软键盘遮挡、移动端 6 项导航与 Tailscale Serve HTTPS 访问；
  3. 上游 npm 12 条依赖树审计告警、Vite chunk > 500 kB 提示、既有 Starlette/httpx 弃用警告；
  4. 独立只读 Antigravity（agy）快速复审尚未执行（本提交即复审目标）。
- **阻塞项**：无。
- **下一步及接收人**：按 D-009 / D-011 交由**全新独立只读 Antigravity（agy）会话**快速复审 `git diff fa4b18f70e61c483292abcfd3484a3f28c4c8ac0..HEAD`（严禁复用前端开发、后端开发或协调会话）。通过后再派发 M2 Step 2（`M2-BE-2` / `M2-FE-2`）。

## 2026-12-31 · M2 Step 1 独立只读 agy 快速复审结论 · PASS

- **日期 / 任务 ID / 裁定**：2026-12-31｜`M2-Step1-Review`｜**`PASS`（P0=0，P1=0，P2=3 非阻断加固项并入 Step 2 收口）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标：`dc80409b45876ca0e2da250360a07d2a6241f22b`｜基线：`fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`（祖先关系通过）
  - 严格只读执行：所有动态测试/构建均在 `git archive` 导出的临时隔离目录（`/tmp/winter-os-rev.kzUj3z`）及临时 `WINTER_DATA_DIR` 内完成并在结束后清理；审查前后原工作区保持干净。
- **非阻断 P2 清单（统一归入 Step 2 顺带收口）**：
  1. **`M2-S1-P2-1`（前端）**：`MarkdownRenderer.tsx:7-12,73-88` 未拦截协议相对 URL（`//host/...`），`trimmed.startsWith('/')` 应排除 `//` 前缀并补断言。
  2. **`M2-S1-P2-2`（前端）**：`pdfjs.ts:5-17` `loadPdfJs()` 永久缓存失败的动态导入 Promise，需在 `.catch` 中置 `cachedPdfJs = null` 并补测试。
  3. **`M2-S1-P2-3`（后端）**：`services/papers.py:55-66,201-219` 纯中文文件名 ASCII 兜底名退化为 `pdf.pdf`（应先剥离 `.pdf` 后缀再清洗 stem）；`save_paper_pdf` 流式魔数校验未在首块 `len(head) >= len(PDF_MAGIC)` 时尽早 `422` 失败。
- **独立验证证据摘要**（与协调者集成验证严格分离）：
  - `diff -u` 确认 `bci_seed_tree.json` 与 `docs/seeds/bci_freshman_gpt_v2.json` 逐字节一致；零 Step 2 空桩路由；运行时源码与构建产物零硬编码主机/IP/CDN。
  - 隔离副本后端 `pytest`：`test_api.py` + `test_m2_step1.py` `30 passed`、`test_start.py` `4 passed`（合计 `34/34`）；独立边界/安全探针验证精确 50 MiB PDF `200`、53 MiB `413` 无残留、特殊文件名无头注入、`PUT /note` 保留 `mastery_source`、删节点级联删笔记并保留文献与 PDF。
  - 隔离副本前端：`typecheck` 通过、Vitest `10 files / 67 tests passed`、`vite build` 通过并产出本地 `pdf.worker.min-*.mjs`；FastAPI 托管 `.mjs` 返回 `200` + `Content-Type: text/javascript; charset=utf-8`。
  - 独立 Vitest 探针 `2 passed`：验证 `MarkdownRenderer` 拦截 `javascript:`/`JAVASCRIPT:`/`data:`/`vbscript:`/`<script>`/`<img onerror>`/KaTeX `\href{javascript:...}`（并复现 `M2-S1-P2-1`），验证 `PapersPage` 筛选防乱序与错误分离。
- **证据边界**：未在真实浏览器 / iPad Chrome / Tailscale Serve 环境下执行视觉渲染、Canvas 触控缩放、接近 50 MiB 文件实际网络上传与 `beforeunload` 原生弹窗实测。
- **放行意见**：允许协调会话正式派发 **M2 Step 2（`M2-BE-2` / `M2-FE-2`）**，并将上述 3 项非阻断 P2 顺带收口。**暂不合入 `main`，禁止 `git push`。**

## 2026-12-31 · M2 Step 2 集成记录（`M2-BE-2` + `M2-FE-2`，待独立只读 agy 快速复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-Step2-Review` **待独立只读 Antigravity（agy）快速复审**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - Step 1 复审结论基线（`integration`）：`51d2f467c2c1264f20466c5a41af612c9ad1b799`
  - Step 2 派发基线（`main`）：`05e370106da6a4debbb03fc2731be996b622bbd3`
  - `M2-BE-2`（`dev/backend`）：交接 `1737ed118a43e76e1f904cfaaeaed70574138132`（实现 `41d15cf27fe32732161a30cc796e465e5367fe33`）
  - `M2-FE-2`（`dev/frontend`）：交接 `9dbcd25a0cabaec37b1a1079c194c604fe53bb65`（实现 `8dee515163be3287bdad9271712a81ce3cdfa260`）
  - `integration` 代码合并提交：`cb0dca63a28cef75c0f773f98b7f5b530de2450b`（无冲突、零越界；`51d2f46` 与 `05e3701` 均为祖先）
- **复审差异范围命令**：
  ```bash
  git diff 51d2f467c2c1264f20466c5a41af612c9ad1b799..HEAD
  ```
- **协调者隔离集成验证报告**（注：**以下为协调者集成验证，不得替代独立快速复审证据**）：
  - 环境：Ubuntu｜Python 3.14.4｜Node v22.22.1｜npm 9.2.0
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）
     - `typecheck`：通过（0 错误）
     - `vitest run`：`Test Files 13 passed (13)`｜`Tests 74 passed (74)`｜0 failed｜0 skipped（耗时 3.05s）
     - `vite build`：通过（`dist/assets/index-aZQ6G4Cg.js` 789.95 kB、`dist/assets/pdf-AVAxhmeW.js` 501.34 kB、`dist/assets/pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB 及 KaTeX 字体；`index`/`pdf` 超 500 kB 建议阈值，`npm ci` 报 12 条上游依赖树审计告警）
  2. **后端隔离测试**（`worktrees/integration`，独立临时 `WINTER_DATA_DIR`）：`pytest -v backend/tests --tb=short`（退出码 `0`，**41 passed, 1 warning in 5.51s**：`test_api.py` 23/23、`test_m2_step1.py` 7/7、`test_m2_step2.py` 7/7、`test_start.py` 4/4；1 条既有 `StarletteDeprecationWarning`）。
  3. **真实单源 `./scripts/start.sh` 端到端冒烟**（临时 `WINTER_DATA_DIR`，端口 `18099`，测完清理）：9 项全通
     - `PASS 1` `/api/v1/health` → `200`（`0.2.0` / `1.1` / schema `2` / 32 节点）；
     - `PASS 2` SPA 回退 `/`、`/focus`、`/plan`、`/papers` 均 `200`；
     - `PASS 3` `M2-S1-P2-3` 实测：非法首字节 `422`；纯中文文件名 `脑电测试.pdf` 响应头含 `filename="<paper_id>.pdf"` 与 `filename*=UTF-8''%E8%84%91%E7%94%B5%E6%B5%8B%E8%AF%95.pdf`；
     - `PASS 4` 创建绑定 `dsp_fft` 每周目标，初始 `actual_minutes == 0`；
     - `PASS 5` 专注计时 `start` → 二次 `start` `409` → `finish` 写入 `study_log` 且任务与每周目标 `actual_minutes == 25`、节点 `mastery_status` 仍为 `not_started` → `cancel` 不增 `study_logs`；
     - `PASS 6` 每日复盘 `PUT/GET/DELETE` 全通；
     - `PASS 7` `/api/v1/analytics/learning?days=14&end_date=2026-12-31` → `200`（14 天序列、`total_minutes_in_range: 25`、`current_streak_days: 1`、`papers_summary: {total:1, unread:1, reading:0, read:0}`）；
     - `PASS 8` `/api/v1/export/data` → `200`（`export_version: "1.1"`、`db_schema_version: 2`、10 集合齐全、不含 `pdf_storage_key`）；
     - `PASS 9` `SIGINT` 退出码 `0` 并释放端口 `18099`，`integration` 工作区干净。
- **未验证项与风险**：
  1. 真实浏览器端到端渲染、iPad Chrome 2×4 导航与 SVG 柱状图/30 天标签密度、专注计时后台切屏恢复与软键盘遮挡、Tailscale Serve HTTPS 访问；
  2. 上游 npm 12 条依赖树审计告警、Vite chunk > 500 kB 提示、既有 Starlette/httpx 弃用警告；
  3. 独立只读 agy Step 2 快速复审与后续 `M2-INT` 全新只读 Codex（`gpt-6.3-astra`）全栈里程碑正式复审均尚未执行。
- **阻塞项**：无。
- **下一步及接收人**：按 D-009 / D-011 交由**全新独立只读 Antigravity（agy）会话**快速复审 `git diff 51d2f467c2c1264f20466c5a41af612c9ad1b799..HEAD`（严禁复用前端开发、后端开发或协调会话）。通过后进入 `M2-INT` 全新只读 Codex（`gpt-6.3-astra`）大环节全栈正式复审。

## 2026-12-31 · M2 Step 2 独立只读 agy 快速复审结论 · FAIL

- **日期 / 任务 ID / 裁定**：2026-12-31｜`M2-Step2-Review`｜**`FAIL`（P0=0，P1=1，P2=2；后端 0 缺陷，Step 1 三项 P2 全部彻底收口）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标：`de8c30e2415b61af5dfb1ab8919c6634c0ea3716`｜差异基准：`51d2f467c2c1264f20466c5a41af612c9ad1b799`（祖先关系通过）
  - 严格只读：所有动态测试与构建均在隔离临时副本与临时 `WINTER_DATA_DIR` 内完成并在结束后清理；审查前后工作区保持干净。
- **缺陷清单（全部位于前端，后端无需返修）**：
  1. **`M2-S2-P1-1`（P1 · 前端）**：`PlanReviewPage.tsx:177-234,857-977` — 切换日期/周期未重置 `contentDraft`、`savedContent`、`moodDraft`、`savedMood`、`reflUpdatedAt`（切 `periodType` 未清空 `reflectionsList`），且保存/删除按钮未在 `reflLoading || Boolean(reflLoadError)` 时禁用；慢请求或失败请求导致跨日期串稿及误写/误删风险。
  2. **`M2-S2-P2-1`（P2 · 前端）**：`PlanReviewPage.tsx:197-219` — `loadReflections` 仅请求 `limit: 30` 再在列表内 `find`，翻看超 30 条历史时显示空白并有 `PUT` 静默覆盖风险。
  3. **`M2-S2-P2-2`（P2 · 前端）**：`DashboardPage.tsx:477-509` — 「按领域时长分布」固定 `.slice(0, 6)` 且未按 `minutes` 排序，固定丢弃第 7、8 领域（`transformer_pretrain`、`labram_repro`）。
- **独立验证证据摘要**（与协调者集成验证严格分离）：
  - `M2-S1-P2-1`、`M2-S1-P2-2`、`M2-S1-P2-3` 均已验证彻底收口；
  - 隔离副本后端 `pytest`：`41 passed, 1 warning in 5.44s`（`test_api` 23、`test_m2_step1` 7、`test_m2_step2` 7、`test_start` 4）；
  - 隔离副本前端：`npm run typecheck` 通过、`vitest run` `13 files / 74 tests passed`、`npm run build` 通过（含本地 `pdf.worker.min-*.mjs`）；
  - 运行时源码安全扫描：`frontend/src` 零硬编码主机/IP/CDN、零 `rehype-raw`/`dangerouslySetInnerHTML`；`backend/app` 未向 `format_paper` 或导出响应泄露 `pdf_storage_key`。
- **证据边界**：未启动真实浏览器或 iPad Chrome / Tailscale Serve 实机端到端触控与视觉回归。
- **停止条件**：派发前端小范围返修 **`M2-FE-2-R1`**（强制先红后绿），修复重新集成并经全新只读 agy 复审 `PASS` 后，方可进入 **`M2-INT`**（全新只读 Codex `gpt-6.3-astra` 全栈正式复审）。**暂不合入 `main`，禁止 `git push`。**

## 2026-12-31 · M2 Step 2 R1 集成记录（`M2-FE-2-R1`，待独立只读 agy 快速复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-Step2-Review` R1 **待全新独立只读 Antigravity（agy）快速复审**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - Step 2 首审结论基准（`integration`）：`714270a23a2bf556ebec5ec53464186f80a5e587`
  - `M2-FE-2-R1` 派发基线（`main`）：`e627d4fb083ea547468dfeee1614ea4e73dfc55b`
  - `M2-FE-2-R1`（`dev/frontend`）：交接 `8204dab224857edb9ec539b60e2881b779d64380`（实现 `9b4f0733f62fc3b9f8e50b61e64af5c3ebcdca41`，派发合并 `0995486ceea7ccf27255eee3da94327e2ca8fa54`）
  - `integration` 代码合并提交：`cd9c615f60daf67b10bffe5871b2a61d231d2795`（无冲突、零后端改动；业务改动仅 `PlanReviewPage.tsx`、`DashboardPage.tsx`、`planReview.test.tsx`、`dashboard.test.tsx`）
- **复审差异范围命令**：
  ```bash
  git diff 714270a23a2bf556ebec5ec53464186f80a5e587..HEAD
  ```
- **协调者隔离集成验证报告**（注：**不得替代独立复审证据**）：
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）— `tsc --noEmit` 0 错误、Vitest **13 files / 78 tests passed**（0 失败 / 0 跳过）、构建成功（`index-hUg_3W-b.js` 790.25 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB）。
  2. **后端回归测试**（临时 `WINTER_DATA_DIR`）：`pytest -v backend/tests --tb=short`（退出码 `0`，**41 passed, 1 warning**）。
  3. **真实单源 `./scripts/start.sh` 靶向冒烟**（端口 `18100`，临时目录）：4/4 通过 — `health` v1.1/schema 2 与 SPA `/` `/plan` `/focus` `/papers` 均 `200`；31 条每日复盘下 `limit=30` 不含 `2026-11-01` 而精确查询 `key_from=2026-11-01&key_to=2026-11-01&limit=1` 命中返回；`labram_repro` 30 分钟在 `analytics` 全部 8 领域中完整返回；`SIGINT` 退出 `0` 释放端口 `18100`。
- **未验证项与证据边界**：真机 iPad Chrome 触控与 2×4 导航、8 领域分布条真实视觉排版、真实浏览器端到端操作与 Tailscale Serve HTTPS；独立只读 agy R1 复审与后续 `M2-INT` 全新只读 Codex（`gpt-6.3-astra`）正式复审尚未执行。
- **下一步及接收人**：交由**全新独立只读 Antigravity（agy）会话**复审 `M2-FE-2-R1`（重点核验 `M2-S2-P1-1`、`M2-S2-P2-1`、`M2-S2-P2-2` 彻底关闭与无回归），`PASS` 后即进入 **`M2-INT`** 全新只读 Codex（`gpt-6.3-astra`）大环节全栈正式复审。

## 2026-12-31 · M2 Step 2 R1 独立只读 agy 快速复审结论 · PASS 与 `M2-INT` 全栈收官复审准备

- **日期 / 任务 ID / 裁定**：2026-12-31｜`M2-Step2-Review`（R1）｜**`PASS`（P0=0，P1=0，P2=0）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标：`52af98943ac8e8995059450ec06d51bad2859558`｜差异基准：`714270a23a2bf556ebec5ec53464186f80a5e587`（祖先关系通过）
  - 改动边界：`9b4f073` 仅改 `PlanReviewPage.tsx`、`DashboardPage.tsx`、`planReview.test.tsx`、`dashboard.test.tsx`；`8204dab` 仅改 `docs/handoff/antigravity.md`；零后端或契约改动；审查前后工作区保持干净。
- **原缺陷关闭确认**：
  - `M2-S2-P1-1`：**已关闭**（切换周期/日期同步清空草稿与状态，加载中/失败禁用心情/保存/删除并隐藏旧编辑区；非阻断观察：加载中/失败左下角文案仍回退显示 `尚未保存 {periodKey} 的复盘`，不影响数据安全）。
  - `M2-S2-P2-1`：**已关闭**（`Promise.all` 并行 `limit: 30` 列表 + `key_from/key_to/limit: 1` 精确查询，双请求共享 `AbortController` 且受序号/会话代次/活动周期多重保护）。
  - `M2-S2-P2-2`：**已关闭**（移除 `.slice(0, 6)`，完整渲染全部 8 个领域含 `transformer_pretrain` 与 `labram_repro`）。
- **独立验证证据摘要**（与协调者验证严格分离，均在 `/tmp` `git archive` 隔离副本执行）：
  - 前端：`tsc --noEmit` 0 错误、Vitest `13 files / 78 tests passed`、Vite 构建通过（2.23s）；
  - 新测试红测反验（覆盖到旧基线 `714270a`）：4 条新增回归 `4/4` 失败、5 条旧用例全通过；
  - 独立边界探针 `3/3` 通过（部分失败 `list 200 + exact 500`、快速连续切日中止双请求与防乱序、卸载中止在途双请求）；
  - 安全扫描：零 `rehype-raw` / `dangerouslySetInnerHTML` / 硬编码主机或 CDN；
  - 后端：`pytest` `41 passed, 1 warning in 6.07s`（既有 `StarletteDeprecationWarning`）。
- **M2 教学内容复核（协调会话执行）**：**`PASS`** — `integration:backend/app/data/bci_seed_tree.json` 与 `main:docs/seeds/bci_freshman_gpt_v2.json` 逐字节一致（8 领域 / 32 节点 / 47 边 / 每节点定制 `GPT 提问卡` / 已验证合法 URL 白名单）。
- **`M2-INT` 大环节收官全栈工程正式复审范围（依 D-009 / D-011）**：
  - M2 全量业务代码差异基线：`fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`（已确认 M1 合入提交 `9b5791fc6c4121a4a74ac246a4dbb5f526dc96c0` 与 `fa4b18f` 均为 `HEAD` 祖先）。
  - 复审主体：**全新只读 Codex（`gpt-6.3-astra`）会话**（调用方核实并记录精确模型标识；若 Codex 额度不足或不可用，必须先暂停并向用户汇报，未经确认不得自动切换备选模型）。
  - 返修规则：若发现问题，由 Codex 在对应工作区（`worktrees/backend` 或 `worktrees/frontend`）修改至全新只读 Codex 复审 `PASS`（修改会话与复审会话严禁复用）。
- **未验证项与证据边界**：真实浏览器端到端渲染、真机 iPad Chrome 触控/2×4 导航/8 领域排版/软键盘及 Tailscale Serve HTTPS 私网访问尚未实测，留待里程碑人工验收阶段核验。
- **下一步及接收人**：由用户启动**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT` 全栈工程正式复审。**暂不合入 `main`，禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT 独立只读 Codex 全栈工程正式复审结论 · FAIL

- **日期 / 任务 ID / 正式裁定**：2026-12-31｜`M2-INT`｜**`FAIL`（P0=0，P1=1，P2=5；M1 原 8 项缺陷零回归）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标：`0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`｜M2 起始基线：`fa4b18f70e61c483292abcfd3484a3f28c4c8ac0`｜M1 合入祖先：`9b5791fc6c4121a4a74ac246a4dbb5f526dc96c0`
  - 指定模型 `gpt-6.3-astra`：**需由调用方核实**（审查会话无法自证精确模型标识）；审查前后工作区保持干净，临时副本及数据库已清理。
- **缺陷清单**：
  1. **`M2-INT-P1-001`（P1 · 后端 · 已复现）**：`services/papers.py:176-181,228-248,265-283`、`db.py:28-35` — PDF 替换/删除在 SQLite 提交前删除旧附件，异常回滚导致 `has_pdf: true` 但下载 `404`、磁盘文件 `0`（旧附件永久丢失）。
  2. **`M2-INT-P2-001`（P2 · 后端 · 已复现）**：`db.py:25-35`、`routers/papers.py:44-46`、`services/papers.py:189-239` — PDF 文件复制与落盘期间持续持有 SQLite `BEGIN IMMEDIATE` 写锁，导致并发复盘保存等待 5.01s 后 `500`。
  3. **`M2-INT-P2-002`（P2 · 前端 · 已复现）**：`DashboardPage.tsx:96-122,188-192,762-766` — 基础 `loadData()` 缺少请求序号与 abort 保护，晚到旧响应覆盖新结果。
  4. **`M2-INT-P2-003`（P2 · 全栈+文档 · 已复现）**：`schemas.py:174`、`routers/learning.py:20-36`、`services/learning.py:245-268`、`WeeklyGoalFormModal.tsx:101-126,228-235` — 周目标与每周复盘缺少周一约束，周二 `2026-12-29` 可创建/写入成功。
  5. **`M2-INT-P2-004`（P2 · 后端 · 已复现）**：`services/learning.py:28-30,286-289,327-331` — 极端合法日期（`end_date=0001-01-01`、`week_start=9999-12-27`）引发 Python `date` 溢出 `500`。
  6. **`M2-INT-P2-005`（P2 · 前端 · 静态确认）**：`PapersPage.tsx:80,196-313,533`、`PlanReviewPage.tsx:81,290-322,551` — 单值 `busyPaperId`/`busyGoalId` 导致 A/B 跨记录并发操作提前解除按钮禁用。
- **已验证通过项**：M1 五张表整行无损升级至 v2、种子逐字节一致（8/32/47，`1320/645/285`）、核心不变量、专注 6 并发 start/finish（1 成功 5×409）与 finish 三写原子回滚、超限量导出 v1.1（222/221/221 无截断无敏感键）、Markdown/KaTeX 安全拦截、本地 `.mjs` worker MIME（`text/javascript; charset=utf-8`）、M1 原 8 项无回归。
- **独立动态验证摘要**：前端 `typecheck` 通过、Vitest `13 files / 78 tests passed`、`vite build` 通过；后端前台重跑 `pytest` `41/41` 通过（首轮后台并行 `--dev-2-default` 出现一次 SIGINT 超时保留为环境观察项）；附加故障/并发/乱序探针复现上述缺陷。
- **证据边界**：未做真实桌面浏览器端到端抓包、真机 iPad Chrome、Tailscale Serve HTTPS、大型复杂 PDF 压力测试与原用户库原地升级。
- **停止条件**：依 D-009 / D-011 派发 Codex 在对应工作区执行 `M2-BE-R1` 与 `M2-FE-R1` 返修，完成后集成并由**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R1` 复审。**暂不合入 `main`，禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT-R1 重新集成记录（`M2-BE-R1` + `M2-FE-R1`，待全新只读 Codex 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-INT-R1` **待全新只读 Codex（`gpt-6.3-astra`）正式复审**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - 首审目标 `M2-INT`（`integration`）：`0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`（结论提交 `bb16d63230ca1f67c63911717b372c7212555f5f`）
  - R1 派发基线（`main`）：`a68d2c201b9e57ed043e011b2aa38e654366b0c4`
  - `M2-BE-R1`（`dev/backend`）：交接 `b35390b6f76a26c832008dc8bb6dd00ec0e13b4b`（实现 `d6bbc3b442639fa488bf8ab65ce09d4dab7ede61`，派发合并 `01f97363fbce9a64641cb3017eec55f16cbbc7ca`）
  - `M2-FE-R1`（`dev/frontend`）：交接 `514d9732f03840b7bf29de4c563980cdc918dc49`（实现 `097d75ab49be1968e37eafd067085c8eb362a97c`，派发合并 `91d9fce01060d6590b2eef910d9243a0b4bc01bf`）
  - `integration` 代码合并提交：`99d402365233ef52e496a6413430ffaa985b90ca`（无冲突、零越界；`0fbd428`、`bb16d63`、`a68d2c2` 均为祖先）
- **复审差异范围命令**：
  ```bash
  git diff 0fbd428ad4e12ce439cf3b95c2ae861d81b037ff..HEAD
  ```
- **协调者隔离集成验证报告**（注：**不得替代独立正式复审证据**）：
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）— `tsc --noEmit` 0 错误、Vitest **14 files / 83 tests passed**（0 失败 / 0 跳过）、构建成功（`index-DsfUmJCv.js` 791.00 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB）。
  2. **后端前台隔离测试**（临时 `WINTER_DATA_DIR`）：`pytest -v backend/tests --tb=short`（退出码 `0`，**60 passed, 1 warning in 5.77s**，含 `test_start.py` 4/4 与新增 R1 19 项回归）。
  3. **真实单源 `./scripts/start.sh` 靶向冒烟**（端口 `18101`，临时目录）：5/5 通过 — `health` v1.1/schema 2 与 SPA `/` `/plan` `/focus` `/papers` 均 `200`；周二 `2026-12-29` 创建周目标与写/删周复盘均 `422` 而周一 `2026-12-28` 均 `201`/`200`；`end_date=0001-01-01&days=1` → `200`、`days=14` → `422`、`week_start=9999-12-27` → `422`；PDF 上传 → 替换 → 下载核对新字节 → 删除文献清理磁盘目录；`SIGINT` 退出 `0` 释放端口 `18101`。
- **未验证项与证据边界**：真机 iPad Chrome 触控/缩放/2×4 导航、真实浏览器端到端操作与网络抓包、Tailscale Serve HTTPS 私网访问、真实断电/磁盘故障与原用户库原地升级；`M2-INT-R1` 全新只读 Codex（`gpt-6.3-astra`）正式复审尚未执行。
- **下一步及接收人**：交由**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R1` 正式复审（严禁复用 `M2-BE-R1`、`M2-FE-R1` 或首审会话；若 Codex 不可用，暂停并汇报，不自动切换备选模型）。`PASS` 后出具 M2 四件套待用户人工验收与授权后再合入 `main`。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT-R1 独立只读 Codex 正式复审结论 · FAIL

- **日期 / 任务 ID / 正式裁定**：2026-12-31｜`M2-INT-R1`｜**`FAIL`（P0=0，P1=1，P2=1；原 6 项关闭 4 项、剩余 2 项部分解决）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标：`be18bd547f22d5865aa40d97bbb8dafe9ac89823`｜首审目标：`0fbd428ad4e12ce439cf3b95c2ae861d81b037ff`（祖先关系通过）
  - 指定模型 `gpt-6.3-astra`：**需由调用方核实**；审查前后工作区保持干净，临时副本及数据库已清理。
- **原六项缺陷逐项裁定**：
  - `M2-INT-P2-001`（P2）：**已解决**（慢盘写/重命名期间并发保存复盘 200 / 5.7ms）。
  - `M2-INT-P2-002`（P2）：**已解决**（Dashboard 四项请求完整 cancel/序号保护，晚到成功与失败均通过）。
  - `M2-INT-P2-004`（P2）：**已解决**（极端日期与最小日期 streak 边界全过）。
  - `M2-INT-P2-005`（P2）：**已解决**（文献/周目标 A/B 正反交叉完成均通过）。
  - **`M2-INT-P1-001`（P1 · 后端 · 部分解决）**：`services/papers.py:260-275` — 常规回滚与清理异常均已修复；但 ASGI 请求协程在 `_commit_pdf` 工作线程执行期间被显式 `Task.cancel()` 时，外层 `except BaseException` 误删已被数据库引用的新文件，导致 `has_pdf = True` 且 `GET /pdf` 返回 `404`。
  - **`M2-INT-P2-003`（P2 · 前端为主 + 旧数据兼容策略 · 部分解决）**：`PlanReviewPage.tsx:729-735,763-769,987-999`、`format.ts:104-106` — 后端 5 接口与新建表单已通过；但历史列表点击旧版非周一复盘直接 `setWeeklyKey(item.period_key)`，导致后续前/后周切换持续沿周二漂移并触发 `PUT`/`DELETE` `422`；另需保护最小/最大周一切换边界。
- **独立动态验证摘要**：正式回归 `143/143` 通过（前端 `typecheck` + Vitest 83/83 + 构建；后端前台 `pytest` 60/60 含 `test_start.py` 4/4）；首审基线 `0fbd428` 反测 24/24 全失败；同文献并发双替换 10/10 轮通过；额外探针 `9/11` 通过、`2/11` 精准复现上述两项。
- **已知非阻断观察**：清理失败（`PermissionError`）会留下孤立文件并记录警告（不破坏已提交 `200`）；后续可按需提供安全回收机制。Starlette/httpx 弃用警告与 Vite >500 kB chunk 提示不变。
- **停止条件**：协调会话确立旧版非周一历史记录兼容策略（`D-012`）并派发 **`M2-BE-R2`** 与 **`M2-FE-R2`**，完成后重新集成并由**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R2`。**暂不合入 `main`，禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT-R2 重新集成记录（`M2-BE-R2` + `M2-FE-R2`，待全新只读 Codex 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-INT-R2` **待全新只读 Codex（`gpt-6.3-astra`）正式复审**｜主仓库协调会话
- **已核实分支与完整哈希**：
  - R1 目标 `M2-INT-R1`（`integration`）：`be18bd547f22d5865aa40d97bbb8dafe9ac89823`（结论提交 `daf8e131781f2cea30423c2f34b2b9a2efadb453`）
  - R2 派发基线（`main`，含 `D-012`）：`0e6a6be253219506209967eb0c769d341d062a8c`
  - `M2-BE-R2`（`dev/backend`）：交接 `c6589e7a5fa480a9c4c959e357ade6ae4b60283b`（实现 `033870c97236a11bb103f429ab70c0749e7ba290`，派发合并 `723df87fa34330b342cac6fa6a35aebb33f129ea`）
  - `M2-FE-R2`（`dev/frontend`）：交接 `0f184bedce47421ca4eb2a3d4f9dfdd5c26c4205`（实现 `bdc28e82a383983ec7266aa26276687ecc1202ed`，派发合并 `3b68ab058c44eee19da7db665df71609957cd343`）
  - `integration` 代码合并提交：`a742bae46de0e962f1ff7b288239682bedf21d35`（无冲突、零越界；`be18bd5`、`daf8e13`、`0e6a6be` 均为祖先）
- **复审差异范围命令**：
  ```bash
  git diff be18bd547f22d5865aa40d97bbb8dafe9ac89823..HEAD
  ```
- **协调者隔离集成验证报告**（注：**不得替代独立正式复审证据**）：
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）— `tsc --noEmit` 0 错误、Vitest **14 files / 86 tests passed**（0 失败 / 0 跳过）、构建成功（`index-B-boc8d3.js` 792.73 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB）。
  2. **后端前台隔离测试**（临时 `WINTER_DATA_DIR`）：`pytest -v backend/tests --tb=short`（退出码 `0`，**64 passed, 1 warning in 5.71s**，含 `test_start.py` 4/4 与新增 R2 4 项）。
  3. **真实单源 `./scripts/start.sh` D-012 靶向冒烟**（端口 `18102`，临时目录）：5/5 通过 — `GET` 同时返回周一 `2026-12-28` 与旧版周二 `2026-12-29`；`PUT` 周二返回 `422`；`DELETE` 已存在周二返回 `200`、重复 `DELETE` 返回 `422`；周一 `2026-12-28` 内容完好；`SIGINT` 退出 `0` 释放端口 `18102`。
- **未验证项与证据边界**：真机 iPad Chrome 触控/缩放/2×4 导航、真实浏览器端到端操作与网络抓包、Tailscale Serve HTTPS、真实断电/磁盘故障与原用户库原地升级；`M2-INT-R2` 全新只读 Codex（`gpt-6.3-astra`）正式复审尚未执行。
- **下一步及接收人**：交由**全新只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R2` 正式复审（严禁复用返修或历史审查会话；若 Codex 不可用，暂停并汇报，不自动切换备选模型）。`PASS` 后出具 M2 四件套待用户人工验收与授权后再合入 `main`。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT-R2 两项 P2 补充修复与 `M2-INT-R3` 集成记录（待全新只读 Codex 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-INT-R3` **待全新只读 Codex（`gpt-6.3-astra`）正式复审**｜主仓库协调会话
- **背景**：Codex 在 `worktrees/backend` 与 `worktrees/frontend` 补充修复了两项 P2（`M2-INT-P2-006` PDF 排队取消遗留孤立文件、`M2-INT-P2-007` 旧周复盘删除后过期历史列表快照回流），仅改动 4 个文件并自测通过（未自签正式 PASS）。协调会话按分支归属原样提交并集成至 `integration`，**未修改任何一行业务代码**。
- **已核实分支与完整哈希**：
  - R2 目标 `M2-INT-R2`（`integration`）：`dbdcbfcecdb8d5fd4f667b76811a2203c34c70f4`
  - `M2-BE-R3`（`dev/backend`）：`add5175aa6ebbdd5b841fcb853fe4d9bfc43072d`（`backend/app/services/papers.py`、`backend/tests/test_m2_step2.py`）
  - `M2-FE-R3`（`dev/frontend`）：`5da5b3085480cd0a8d5f46818d44aa65e46610fb`（`frontend/src/pages/PlanReviewPage.tsx`、`frontend/src/__tests__/planReview.test.tsx`）
  - `integration` 代码合并提交：`4e48159c4db2bc9da84861a43d434c98bdd25308`（无冲突、精确 4 文件、`dbdcbfc` 为祖先）
- **复审差异范围命令**：
  ```bash
  git diff dbdcbfcecdb8d5fd4f667b76811a2203c34c70f4..HEAD
  ```
- **协调者隔离集成验证报告**（注：**不得替代独立正式复审证据**）：
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）— `tsc --noEmit` 0 错误、Vitest **14 files / 87 tests passed**（0 失败 / 0 跳过）、构建成功（`index-B6KTqIMn.js` 792.82 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB）。
  2. **后端前台隔离测试**（临时 `WINTER_DATA_DIR`）：`pytest -v backend/tests --tb=short`（退出码 `0`，**65 passed, 1 warning in 5.87s**，含 `test_start.py` 4/4 与新增 `test_r2_cancel_pdf[queued]`）。
  3. **Lint 说明**：`worktrees/integration` 与 `worktrees/backend` venv 及 PATH 未找到 `ruff`，协调者本轮未重跑 `ruff`（由 Codex 回执自述通过，正式复审可按需检查）。
- **未验证项与证据边界**：真机 iPad Chrome 触控/缩放/2×4 导航、真实浏览器端到端操作与网络抓包、Tailscale Serve HTTPS、真实断电/磁盘故障与原用户库原地升级；`M2-INT-R3` 全新只读 Codex（`gpt-6.3-astra`）正式复审尚未执行。
- **下一步及接收人**：交由**全新独立只读 Codex（`gpt-6.3-astra`）会话**执行 `M2-INT-R3` 正式复审（严禁复用刚才执行修复的 Codex 会话或任何历史会话；若 Codex 不可用，暂停并汇报，不自动切换备选模型）。`PASS` 后出具 M2 四件套待用户人工验收与授权后再合入 `main`。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT-R3 独立只读 Codex 正式复审结论 · `CONDITIONAL PASS`（用户授权启用备选收官路径）

- **日期 / 任务 ID / 正式裁定**：2026-12-31｜`M2-INT-R3`｜**`CONDITIONAL PASS`（P0=0，P1=0，P2=2；后端全部清零通过，原 8 项缺陷全闭环）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标：`174a943fc30991b8ef8006702069e76f2fd621e8`｜R2 基线：`dbdcbfcecdb8d5fd4f667b76811a2203c34c70f4`（祖先关系通过）
  - 指定模型 `gpt-6.3-astra`：**需由调用方核实**；审查前后工作区保持干净，临时副本及数据库已清理。
- **指定返修项闭环确认**：
  - `M2-INT-P1-001` & `M2-INT-P2-006`（后端 PDF 4 阶段取消）：**已解决**（`before`/`queued`/`during`/`after` 4/4 一致，R2 反测 `queued` 失败；后端 `65/65` 全绿，零后端剩余缺陷）。
  - `M2-INT-P2-003` & `M2-INT-P2-007`（旧版非周一复盘兼容与删除快照保护）：指定返修场景**已解决**（R2 反测失败）。
  - 原 `M2-INT-P2-001`、`P2-002`、`P2-004`、`P2-005` 及 M1 原 8 项缺陷：均无回归。
- **新增 2 项纯前端 P2（无数据库损坏风险，仅影响切周瞬间历史列表同步）**：
  1. **`M2-INT-P2-008`（P2 · 前端 · 已复现）**：`PlanReviewPage.tsx:417-448` — 删除普通周一复盘期间切周，原 `isCurrent()` 阻断导致已删除记录仍留在历史列表。
  2. **`M2-INT-P2-009`（P2 · 前端 · 已复现）**：`PlanReviewPage.tsx:337-387` — 新建并保存普通周复盘期间切周，原 `isCurrent()` 阻断导致新保存记录缺失。
- **独立动态验证摘要**：前端 `typecheck` 通过、Vitest `14 files / 87 tests passed`、`vite build` 通过；后端前台 `pytest` `65/65` 通过（含 `test_start.py` 4/4）；R2 基线反测 2/2 预期失败；扩展反例 2/2 复现 `P2-008`/`P2-009`。
- **用户明确授权启用备选收官路径**：因 Codex 额度已耗尽，经向用户暂停汇报并获得明确确认：派发 **`M2-FE-R4`** 由 Antigravity（agy）前端会话修复上述 2 项前端 P2；集成后启用备选审查模型——**全新只读 Antigravity Claude Opus 5.5 会话**执行 `M2-INT-R4` 复审（严禁复用开发或协调会话）。**暂不合入 `main`，禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT-R4 重新集成记录（`M2-FE-R4`，待全新只读 Antigravity Claude Opus 5.5 正式复审）

- **日期 / 状态 / 负责方**：2026-12-31｜`M2-INT-R4` **待全新只读 Antigravity Claude Opus 5.5 正式复审**（用户明确授权备选审查模型）｜主仓库协调会话
- **已核实分支与完整哈希**：
  - R3 目标 `M2-INT-R3`（`integration`）：`174a943fc30991b8ef8006702069e76f2fd621e8`（结论提交 `433c0871d1e86ae57376425a44ac45746bc724ec`）
  - `M2-FE-R4`（`dev/frontend`）：交接 `1a7f5dfef5e4dc129ab89d6aad73cc38a3fbf6f4`（实现 `e5d9de5aab85f0071d82bb9d460e8a371a0367bf`，派发合并 `297c27bbcd8791101c038b49a16f8094901b37e0`）
  - `integration` 代码合并提交：`0c9495433093b16631757f234398c50dda75feae`（无冲突、零后端改动；业务改动仅 `PlanReviewPage.tsx` 与 `planReview.test.tsx`）
- **复审差异范围命令**：
  ```bash
  git diff 174a943fc30991b8ef8006702069e76f2fd621e8..HEAD
  ```
- **协调者隔离集成验证报告**（注：**不得替代独立正式复审证据**）：
  1. **前端验证**（`worktrees/integration/frontend`）：`npm ci && npm run typecheck && npm run test && npm run build`（退出码 `0`）— `tsc --noEmit` 0 错误、Vitest **14 files / 89 tests passed**（0 失败 / 0 跳过）、构建成功（`index-k-fIDNSt.js` 793.18 kB、`pdf-AVAxhmeW.js` 501.34 kB、`pdf.worker.min-CIqJB0yW.mjs` 1,271.92 kB）。
  2. **后端前台回归测试**（临时 `WINTER_DATA_DIR`）：`pytest -v backend/tests --tb=short`（退出码 `0`，**65 passed, 1 warning in 5.70s**，含 `test_start.py` 4/4）。
- **未验证项与证据边界**：真机 iPad Chrome 触控/缩放/2×4 导航、真实浏览器端到端操作与网络抓包、Tailscale Serve HTTPS 与原用户库原地升级；`M2-INT-R4` 独立只读复审尚未执行。
- **下一步及接收人**：交由**全新独立只读 Antigravity Claude Opus 5.5 会话**执行 `M2-INT-R4` 正式复审（严禁复用前端开发会话或协调会话）。`PASS` 后立即出具 **M2 四件套**待用户人工验收与授权后再合入 `main`。**禁止 `git push`，暂不进入 M3。**

## 2026-12-31 · M2-INT-R4 独立只读 Antigravity Claude Opus 5.5 正式复审结论 · `CONDITIONAL PASS`（放行人工验收）

- **日期 / 任务 ID / 正式裁定**：2026-12-31｜`M2-INT-R4`｜**`CONDITIONAL PASS`（不阻塞本里程碑：P0=0，P1=0，P2=1 留待 M3 收口）**
- **复审目标与核验**：
  - 分支：`integration`｜复审目标：`8fea9979601209bb98e1250fdaaa58754e7261f6`｜R3 基线：`174a943fc30991b8ef8006702069e76f2fd621e8`（`174a943` 与 `433c087` 均为祖先）
  - 审查主体：**全新只读 Antigravity Claude Opus 5.5 会话**（因 Codex 额度耗尽，经用户明确授权启用备选审查模型）；审查前后原工作区保持干净，临时探针已删除（`/tmp/wos-r4-review` 隔离副本及日志可按需清理）。
- **目标修复复核结果**：
  - `M2-INT-P2-008`（普通周一复盘删除期间切周）：**已解决**（R3 基线反测失败，R4 通过，周→日探针 A 通过）。
  - `M2-INT-P2-009`（新建普通周复盘保存期间切周）：**已解决**（R3 基线反测失败，R4 通过，周→日探针 B 通过）。
  - 其余守卫、移除 `reflRefreshKey`（`ErrorBanner onRetry` 正常）与 `M2-INT-P2-007` 及全部既有回归测试：**无退化**。
- **非阻断已知问题（留待 M3 收口）**：
  - **`M2-INT-R4-P2-001`（P2 · 前端 · 不阻塞本里程碑）**：保存周复盘期间做「周→日→周」快速往返且回周后的列表请求晚于保存完成时，历史列表暂仅显示刚保存条目（不丢数据，下次切周/切类型刷新即恢复；建议 M3 参照删除路径在保存成功且类型匹配时补一次带 `historySeq` 与类型守卫的 `getReflections({period_type, limit:30})`）。
  - 观察项（R3 已存在，非本轮新增）：同一快速往返路径下，编辑区可能短暂显示保存完成前取得的旧快照，刷新即可看到服务器新内容。
- **独立动态验证汇总**（与协调者验证分开）：
  - 前端：`npm run typecheck` 退出码 `0`、Vitest `14 files / 89 tests passed`（0 失败 / 0 跳过）、`npm run build` 退出码 `0`（既有 >500 kB chunk 提示）；
  - 后端：`pytest backend/tests -q -p no:cacheprovider` 退出码 `0` — **`65/65` 通过**（含 `test_start.py` 4 项，1 条既有弃用警告）；
  - R3 基线反测：`planReview.test.tsx` 在 `174a943` 上 `9 passed / 2 failed`（精准命中 `P2-008` 与 `P2-009`）；
  - 跨类型探针 A/B/C：R4 上 A/B 通过、C 复现 `M2-INT-R4-P2-001`。
- **证据边界**：未在真实浏览器或 iPad Chrome 上做人工交互，未连接真实数据库，未覆盖 Tailscale Serve HTTPS；本次由用户授权备选审查模型执行。
- **放行意见**：M2 全量自动化回归 **154/154** 通过，工程复审与教学内容复核均已放行，正式进入 **M2 人工体验与验收阶段**。**仍须等待用户人工验收及明确授权后再合入 `main` 和进入 M3；禁止 `git push`。**

## 2027-01-01 · `M2-FE-UX1` 独立只读 Antigravity（agy）快速复审结论 · `CONDITIONAL PASS`

- **日期 / 任务 ID / 裁定**：2027-01-01｜`M2-FE-UX1`｜**`CONDITIONAL PASS`（P0=0 / P1=0 / P2=3）**
- **复审目标与范围核验**：
  - 工作区：`/home/canjia/Projects/Winter-OS/worktrees/integration`（分支 `integration`）
  - 审查对象：`6dc0b358823991358c7227b24b61e8930f46fb8c`｜对比基线：`b79e529158e2bf2d4b9cfdf5d2b11d3c1057694f`（祖先校验通过）
  - 变更范围：仅 6 个文件（业务改动严格限于 `TreeGraphView.tsx`、`KnowledgeTreePage.tsx`、`knowledgeTree.test.tsx`，其余为协调/交接文档），零后端/数据库/接口/脚本改动。
- **已验证通过项**：
  - 8 领域 4 阶段映射完整，自定义导入领域（每 2 个一组）与孤立节点（`stage_other`）降级不丢节点；
  - 「只看寒假主线（核心必学）」以 `priorityFilter === 'core'` 为单一数据源，双向同步无冲突；
  - 卡片主体 `<button>` 与底部「查关系」/「取消聚焦」`<button>` 为同级兄弟节点，无嵌套 `<button>` 且事件分离；
  - 「可开始」徽章与「建议先看 N 项」温和提示不锁死点击，零 API 写入调用；
  - 安全扫描：运行时源码零硬编码主机/IP/CDN、零 `rehype-raw`，`git diff --check` 退出码 `0`。
- **3 项非阻断 P2 问题**：
  1. **`M2-UX1-P2-1`**：`TreeGraphView.tsx:211-225` — 切换筛选隐藏已聚焦节点后，仅由派生值屏蔽未清除 `focusedNodeId`；关闭「只看寒假主线」/清除筛选时旧聚焦关系条会「幽灵复活」（已在 `/tmp` 探针中动态复现）。删除已聚焦节点同样会滞留 ID。
  2. **`M2-UX1-P2-2`**：`TreeGraphView.tsx:343-348` 与既有 `Layout.tsx:61`（`overflow-x-hidden`）及 `Layout.tsx:149`（`sticky top-0 z-30 lg:hidden`）— `overflow-x-hidden` 会导致后代 `position: sticky` 在真实浏览器失效；改用 `overflow-x-clip` 后 `<lg`（iPad 竖屏）关系条需匹配顶栏偏移防遮挡。
  3. **`M2-UX1-P2-3`**：`TreeGraphView.tsx:376-431` — 吸顶关系条双列 Grid 子项缺 `min-w-0`（超长自定义标题可能撑宽列宽），跳转按钮建议补 `min-w-[44px]` 兜底极短标题热区。
- **独立动态验证摘要**（`/tmp` 隔离副本，`trap EXIT` 清理，审查前后原工作区干净）：
  - `npm run typecheck`：退出码 `0`；
  - `npm run test`：退出码 `0` — **`14 passed (14)` / `94 passed (94)`**（含 `knowledgeTree.test.tsx` `20/20`，0 failed / 0 skipped）；
  - `npm run build`：退出码 `0`（`✓ built in 2.23s`，保留既有 >500 kB chunk 提示）；
  - 临时聚焦探针：探针 2 通过（点「查关系」不弹抽屉、切列表再切回清空聚焦），探针 1 复现 `M2-UX1-P2-1`。
- **未验证项**：真实桌面浏览器与真机 iPad Chrome 视觉/滚动/吸顶/触控手感、真实 FastAPI+SQLite 后端 32/47 种子数据联调。

## 2027-01-01 · `M2-FE-UX1-R1` 独立只读 Antigravity（agy）快速复审结论 · `CONDITIONAL PASS`

- **日期 / 任务 ID / 裁定**：2027-01-01｜`M2-FE-UX1-R1`｜**`CONDITIONAL PASS`（P0=0 / P1=0 / P2=1 非阻断）**
- **复审目标与范围核验**：
  - 工作区：`/home/canjia/Projects/Winter-OS/worktrees/integration`（分支 `integration`）
  - 审查对象：`390a6642c1bf748ce20bcc69e08d49de5fec79b3`｜文档基线：`efe1b3759e1ee8aaafd79e500ced6e0da5cd5930`｜代码对比基线：`6dc0b358823991358c7227b24b61e8930f46fb8c`（祖先关系均通过）
  - 变更范围：`6dc0b35..390a664` 共 7 文件（业务代码与测试仅 `TreeGraphView.tsx`、`Layout.tsx`、`knowledgeTree.test.tsx`，零后端/API/脚本改动）。
- **原 3 项 P2 闭环核验**：
  1. `M2-UX1-P2-1`（聚焦态防幽灵复活）：**已闭环**（`TreeGraphView.tsx:221-225` 补 `useEffect` 清理不可见聚焦态；基线反测精准捕获）。
  2. `M2-UX1-P2-2`（吸顶关系条生效且防 iPad 竖屏遮挡）：**部分闭环**（`Layout.tsx:61` 已改为 `overflow-x-clip`，关系条已改为 `lg:sticky lg:top-2 z-20`；但全局 `index.css:6-8` 仍存在 `html, body { overflow-x: hidden; }`，见下方 `M2-UX1-R1-P2-1`）。
  3. `M2-UX1-P2-3`（关系条 Grid 防撑宽与热区兜底）：**已闭环**（双列补 `min-w-0`，跳转按钮补 `min-w-[44px]`）。
- **新增非阻断缺陷**：
  - **`M2-UX1-R1-P2-1`（P2 · `frontend/src/index.css:6-8`）**：全局规则 `html, body { overflow-x: hidden; }` 会导致真实 Chrome/Safari 中所有后代 `position: sticky`（含桌面端关系条 `lg:sticky lg:top-2` 与 `<lg` 顶栏 `sticky top-0`）继续吸顶失效。建议 1 行将 `overflow-x: hidden;` 改为 `overflow-x: clip;`（不阻断核心功能，可顺手收口或留待 M3）。
- **独立动态验证与基线反测摘要**（`/tmp` 隔离副本，`trap EXIT` 清理，审查前后 4 个工作区干净）：
  - `npm run typecheck`：退出码 `0`；
  - `npm run test`：退出码 `0` — **`14 passed (14)` / `96 passed (96)`**（含 `knowledgeTree.test.tsx` `22/22`，0 failed / 0 skipped）；
  - `npm run build`：退出码 `0`（`✓ built in 2.20s`，保留既有 >500 kB chunk 提示）；
  - 安全扫描：零硬编码主机/IP/CDN、零 `rehype-raw`、`git diff --check` 退出码 `0`；
  - 基线反测（`6dc0b35` 覆写 R1 测试运行 `-t M2-FE-UX1-R1`）：退出码 `1`（2/2 精准失败，验证先红后绿有效）。
- **未验证项**：真实桌面 Chrome 及真机 iPad Chrome 视觉/滚动吸顶/超长标题截断/触控手感，真实 FastAPI+SQLite 后端 32/47 种子数据联调。

## 2027-01-01 · M2-FE-UX1-R2 / R3 独立快速复审

- R2 从 6bbbcfa 集成 708990db5a7cfa1f9523dd7b8dd224b606d53ba8 至 13b42d8903cd8a8d23b51c86b04b4ff3bcb13efa。全新只读 gpt-6.2-sol 判定 PASS，P0 至 P2 为 0，P3 一项。根元素横向裁切已修复，新增 CSS 测试在仓库根运行时 ENOENT。
- R3 从 13b42d8 集成 60a4292eece8c79b5e6c607b9e38a885f69645e9 至 c2c5635ff1be2ec0c6262c4a5e69bc532b4bd38c。另一全新只读 gpt-6.2-sol 判定 PASS，P0 至 P3 均为 0。按测试模块解析路径，原断言保留。根目录与 frontend 各 23/23，类型与 diff 检查通过，根目录有 Tailwind content 警告。
- 协调验证通过，前端 97/97，后端 65/65，构建成功，本机服务返回 API 1.1 与 32 个节点。独立 Chrome 功能测试 1280×720 与 390×720 在滚动 1200、1800 px 后关系条与小屏顶栏分别距顶 8、0 px，均无页面横向溢出。
- M2-INT-R4-P2-001 依原裁定留至 M3。Safari、iPad 真机、个人旧库迁移待验证。当前等待人工验收。
## 2027-01-01 · M2-FE-UX2-R1 独立快速复审

全新只读 Codex gpt-6.2-sol 复审 PASS，P0、P1、P2 均为 0。初版 UX2 集成 7699b88，代码复审通过，浏览器发现中心下偏 10 px。R1 集成 5edd205739ac3d9a82b77caf6518279238ab991d，定位层使用 !m-0，复审确认生产 CSS 的 margin:0!important 可覆盖父级间距。

协调验证通过。前端 97/97，类型检查与构建通过，有大分块提示。Chrome 四种视口 1850×1120、1280×720、820×1080、390×720 双轴中心偏差均小于 0.01 px，无横向溢出。打开编辑、取消、滚动至末尾和关闭均通过。Safari 与 iPad 真机未测。

## M3 第一轮独立快速复审

两次全新只读 gpt-6.2-sol 静态检查。协调者汇总如下。

- BE 7f87c36..2acb05f 退回。P1 多附件发布中途链接失败会留下孤立附件，旧附件也需安全回收。慢上传期间独占锁有阻塞风险。等价路径绕过缺乏复现，未定级。
- FE 7f87c36..0c01ce0 退回。P2 横移 90 px 纵移 400 px 的斜向滚动可能翻页，需区分主方向。

## M3 独立复审 R1 至首轮全栈审查

- 后端 R1 d4d13fa 快审有条件通过，前端 R1 d9cd27a PDF 分块异常 P2，R2 13f90f9 静态有条件通过。三次使用全新只读 gpt-6.2-sol。浏览器复现分块失败重开仍失败，退回 R3。
- 协调者 M2 样本恢复前后 121→122→122，Chrome 新增文献恢复后仍在。原因是恢复前快照覆盖临时源库。后端 R2 e33c948 新只读小审有条件通过，2 项备份测试通过。协调者另测旧库 122→123→122 和 PDF 逐字节回读通过，浏览器新增文献取消后 1、恢复后 0。
- 全新只读 gpt-6.3-astra 审查 569977d..8074524 FAIL。P1 两项，重复附件键导致联动删除，SQLite 提交后清理异常返回失败。P2 两项，专注开始时间无时区、开发代理 Origin 与 Host 不匹配。临时 TestClient 复现。已按工作区分派。

## M3 集成复审 R1 记录

- 新只读 gpt-6.2-sol 复审前端 13f90f9..4e6c926 和后端 e33c948..c32df48，静态检查未发现新增阻断问题。
- 全新只读 gpt-6.3-astra 对 c2ac06c 有条件通过，原四项关闭，P0=0、P1=0、P2=1。暂停 ZIP 响应体发送 350 ms 时健康检查被阻塞，已退回 M3-BE-R4。
- 集成验证 69 项后端、102 项前端通过。Vite 同源校验 200、跨站 403。Chrome 首次阻断 PDF 阅读器分块后点击刷新并确认，重新打开显示 1 / 2。隔离库浏览器 ZIP 下载校验恢复和 PDF 左滑完成，六页 834×1194 无横向溢出。

## M3 独立复审 R2、R3

- da4cec4 全新 gpt-6.2-sol 快审通过。dd04887 全新只读 gpt-6.3-astra 有条件通过，首轮四项与慢下载已关闭，备份专项 5/5。P2 合法 ZIP 的 10000 份附件清单开销 2680333 字节，超过 2 MiB 预算 583181 字节。
- eddb017 全新 gpt-6.2-sol 静态复审通过，1 GiB 原始载荷外留 4 MiB，上传提示已修正。集成端 71 项后端通过，102 项前端通过，类型检查和生产构建通过。未做满体积实传。
- 全新只读 gpt-6.3-astra 对 f9a4d60 增量复审 PASS。独立生成 10000 项 ZIP，清单 1120109 字节，总开销 2680333 字节，仍留 1513971 字节。校验和恢复边界通过，超限 1 字节 422。结合此前全栈复审，进入人工验收。仅测归档开销和请求边界，未传满容量文件。
