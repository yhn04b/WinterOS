# Winter OS

V1 的 M1、M2、M3 均已完成人工验收并合入 `main`。现阶段为 Muse 试运行期：由 Codex 主仓库协调会话负责整体规划、统筹与核心架构决策，**Muse** 在独立工作区及独立分支负责小规模前后端开发、Bug 修复、测试编写、文档维护与小环节独立复审（开发与审查使用相互独立的会话），**Codex（`gpt-6.3-astra`）** 负责大环节收官全栈只读工程审查与最终复审（大审查发现的普通实现缺陷优先由 Muse 返修，架构性缺陷、高风险或 Muse 无法解决的问题才交 Codex 修改），无需启动 Hermes 或任何调度服务。Muse 不得擅自修改核心架构、数据库 Schema 或 API 契约；禁止直接推送 `main`、强制推送、未经批准合并 PR，或未经授权向远程仓库推送代码。细则见 [协作约定](AGENTS.md)。

## 工作区

| 用途 | 本机入口 | 分支 |
|---|---|---|
| 统筹（Codex）：规划、核心架构决策、任务派发、稳定版本 | `~/Projects/Winter-OS` | `main` |
| Muse 小环节开发：前后端小规模开发、Bug 修复、测试与文档（独立工作区，文件归属隔离） | Muse 独立克隆/工作区 | `muse/<任务ID>-<简短描述>` |
| Muse 小环节独立复审（与开发相互独立的只读会话） | Muse 独立克隆/工作区 | 只读核对任务分支 diff |
| 大审后修改（`gpt-6.3-astra` 接手） | `~/Projects/Winter-OS/worktrees/frontend`、`~/Projects/Winter-OS/worktrees/backend` | `dev/frontend`、`dev/backend` |
| 集成、大环节独立审查（`gpt-6.3-astra`） | `~/Projects/Winter-OS/worktrees/integration` | `integration` |

本机 `worktrees/` 下的目录是独立 Git Worktree，均放在项目内部；Muse 使用其独立克隆/工作区，不与本机工作区共享文件。业务源码仍按各自仓库根目录下的 `frontend/` 和 `backend/` 组织。移动主仓库或清理 Worktree 前请检查 `git worktree list`，不要删除目标目录。详见[交接流程](docs/handoff/README.md)和[任务看板](docs/TASKS.md)。

## 日常使用

请按下表分别打开对应工作区。本机终端入口为 `codex`；Muse 通过其独立工作区协作。开始前让各会话阅读 [协作约定](AGENTS.md)，使用同一份 API 契约。

1. 在 Codex 主仓库协调会话中讨论需求、核心架构、接口、验收条件，明确任务范围与文件归属，并写入看板和派单。没有已派发任务时，Muse 只做准备或报告，不自行开始业务开发。
2. 小规模前后端开发、Bug 修复、测试编写和文档维护交给 Muse，在独立工作区及独立分支进行，严格遵守文件归属隔离，避免同时修改共享文件；不得擅自修改核心架构、数据库 Schema、API 契约或扩大任务范围。遇到复杂问题先自行定位和修复，不默认要求 Codex 接手。
3. 每项任务交付变更摘要、测试结果、风险说明及遗留问题，并按[交接流程](docs/handoff/README.md)报告任务基线 SHA、交付 SHA 与 PR，独立复审锁定审查目标 SHA。每个小环节完成后，由与开发相互独立的 Muse 只读会话独立复审；每个大环节（里程碑收官）完成后，再开全新的 Codex（`gpt-6.3-astra`）只读会话执行全栈复审，普通实现缺陷优先由 Muse 返修，架构性缺陷、高风险或 Muse 无法解决的问题交由 Codex（`gpt-6.3-astra`）在对应工作区修改，最终复审仍由全新独立 Codex 会话负责。Codex 任一会话（包括主仓库协调会话与大环节审查会话）或 Muse 不可用（额度不足或服务故障）时，先暂停受影响的工作并向用户汇报，未经用户明确确认不自动切换备选模型（备选审查模型为全新 Antigravity Claude Opus 5.5 只读会话）。面向 `main` 的独立小任务 PR 必须先在隔离集成环境验证候选合并结果（目标分支变化时即使 PR Head 未变化也要重新验证），通过全量回归及必要审查后，再经用户授权合入 `main`；小环节审查目标为 PR Head SHA，大环节审查目标为集成提交 SHA。所有仓库写入仍需用户授权，禁止直接推送 `main`、强制推送或未经批准合并 PR。
4. Muse 试运行自角色调整合入 `main` 起算，运行满一周或完成五个实际开发任务（以先到者为准）后，统计首次验收通过率、返工次数、缺陷数量、Codex 介入次数和额度消耗，由用户决定是否扩大 Muse 权限；决定作出前不扩大范围，评估期满未决定时暂停承接新的 Muse 开发任务。

## 可选工具

日常直接对话无需运行脚本。保留的 `./winter` 可直接调用本地双 CLI，角色说明来自本仓库的 [前端](roles/fe.md) 与 [后端](roles/be.md)。脚本仅适合有干净 Git 基线、同时改动 frontend/ 和 backend/ 的任务。运行 `./winter help` 查看用法，`./winter list` 查看历史记录。使用新任务号运行 demo 会消耗模型额度。只有示例项目配有自动 HTTP 和浏览器测试。

`install.sh` 仅初始化本地 smoke 示例仓库。旧 Hermes 方案保存在 archive/hermes，供历史查阅，无需运行。此前的 demo 和 flow1 均为基础设施联调，不属于正式业务。

## M3 数据管理与私网验收

在集成工作区运行以下命令。首次使用独立验收目录时会初始化教学节点。

```bash
cd ~/Projects/Winter-OS/worktrees/integration
WINTER_DATA_DIR="$HOME/.local/share/winter-os/m3-acceptance" ./scripts/start.sh --build
```

浏览器打开 http://127.0.0.1:8000/data 。使用「下载完整 ZIP」保存数据库与文献 PDF。请妥善保存 ZIP，其中含学习笔记和文献原件。JSON 导出用于阅读和分析。恢复时选择可信 ZIP，先校验文件及数量，保存草稿、关闭其他标签页，再确认覆盖。恢复前的快照位于数据目录的 before-*.zip，可在同一入口校验和恢复。手动保留充足空间容纳快照、临时文件与附件。若提示清理待完成，先重启服务，再刷新核对。

私网使用已有 Tailscale Serve 时，运行 `tailscale serve status` 核对仅 tailnet 可见及反向代理目标。登录同一私网的设备通过显示的 HTTPS 地址访问。仅向允许管理全部学习数据的设备开放，应用按单用户免登录设计。触屏在原始比例下水平快划 PDF 可翻页，缩放可用工具栏按钮。
