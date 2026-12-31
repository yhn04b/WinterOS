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
