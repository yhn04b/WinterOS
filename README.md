# Winter OS

当前处于 V1 / M2 人工验收阶段（M1 已验收合入 `main`）。按 [DECISIONS.md](docs/DECISIONS.md) D-013，由 Antigravity 主仓库协调会话（**Gemini Neon**）负责整体规划与统筹，**Codex（`gpt-6.2-sol`）** 负责前后端代码编写与小环节独立只读复审，**Codex（`gpt-6.3-astra`）** 负责大环节收官全栈只读工程审查及大审查后的代码修改，无需启动 Hermes 或任何调度服务。禁止未经授权向远程仓库推送代码。

## 工作区

| 用途 | 本机入口 | 分支 |
|---|---|---|
| 统筹（Antigravity Gemini Neon）：规划、任务派发、稳定版本 | `~/Projects/Winter-OS` | `main` |
| Codex（`gpt-6.2-sol`）前端（大审后修改由 `gpt-6.3-astra` 接手） | `~/Projects/Winter-OS/worktrees/frontend` | `dev/frontend` |
| Codex（`gpt-6.2-sol`）后端（大审后修改由 `gpt-6.3-astra` 接手） | `~/Projects/Winter-OS/worktrees/backend` | `dev/backend` |
| 集成、独立审查（小环节 `gpt-6.2-sol` / 大环节 `gpt-6.3-astra`） | `~/Projects/Winter-OS/worktrees/integration` | `integration` |

后三个目录是独立 Git Worktree，均放在项目内部。业务源码仍按各自仓库根目录下的 `frontend/` 和 `backend/` 组织。移动主仓库或清理 Worktree 前请检查 `git worktree list`，不要删除目标目录。详见[交接流程](docs/handoff/README.md)和[任务看板](docs/TASKS.md)。

## 日常使用

请按下表分别打开对应工作区。本机终端入口为 `codex` 和 `~/.gemini/bin/agy`。开始前让各会话阅读 [协作约定](AGENTS.md)，使用同一份 API 契约。

1. 在 Antigravity 主仓库协调会话（Gemini Neon）中讨论需求、接口、验收条件，明确前后端各自负责的文件，并写入看板和派单。
2. 后端任务交给 Codex（`gpt-6.2-sol`）独立后端会话（`worktrees/backend`），前端任务交给 Codex（`gpt-6.2-sol`）前端会话（`worktrees/frontend`）。两边保持独立会话并行开发，严格遵守工作区与文件归属隔离，避免同时修改共享文件。
3. 两边分别测试并记录实际执行结果。每个小环节完成后，新开全新只读 Codex（`gpt-6.2-sol`）会话独立快速复审；每个大环节（里程碑收官）完成后，再开全新的 Codex（`gpt-6.3-astra`）只读会话执行全栈复审（若 Codex 不可用，先暂停并向用户汇报，经确认后再切换至备选模型，审查备选为全新的 Antigravity Claude Opus 5.5 只读会话），发现问题交由 Codex（`gpt-6.3-astra`）在对应工作区修改至全新只读 Codex（`gpt-6.3-astra`）复审通过。

## 可选工具

日常直接对话无需运行脚本。保留的 `./winter` 可直接调用本地双 CLI，角色说明来自本仓库的 [前端](roles/fe.md) 与 [后端](roles/be.md)。脚本仅适合有干净 Git 基线、同时改动 frontend/ 和 backend/ 的任务。运行 `./winter help` 查看用法，`./winter list` 查看历史记录。使用新任务号运行 demo 会消耗模型额度。只有示例项目配有自动 HTTP 和浏览器测试。

`install.sh` 仅初始化本地 smoke 示例仓库。旧 Hermes 方案保存在 archive/hermes，供历史查阅，无需运行。此前的 demo 和 flow1 均为基础设施联调，不属于正式业务。
