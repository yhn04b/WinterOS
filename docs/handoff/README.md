# 双客户端交接流程

四个工作区共享 Git 对象和分支引用，各自有独立文件与暂存区。保存文件不会同步到其他目录，提交后可立即用 git show 跨分支读取。本机未配置远程，无需推送。

## 1. 领取任务

先检查当前分支和未提交改动。在任何一个工作区都能读取最新协调记录。

```bash
git status -sb
git worktree list
git show main:docs/TASKS.md
git show main:docs/API.md
git show main:docs/handoff/coordinator.md
git show dev/frontend:docs/handoff/antigravity.md
git show dev/backend:docs/handoff/backend.md
git show integration:docs/handoff/review.md
```

main 上的协调会话（Antigravity Gemini Neon）先提交需求、契约、看板和派单说明，向双方提供任务 ID 与派发提交。确认任务已派发且目录干净后，在各自工作区用 `git merge --ff-only <派发提交>` 同步。若已有分叉、暂存内容、文件冲突或契约不一致，先报告协调者。不要强推、重置或清除他人的文件。

## 2. 并行交付

| 分支 | 唯一负责的交接文件 | 可改范围 |
|---|---|---|
| main | coordinator.md | 看板、需求、架构、契约、决策 |
| dev/frontend | antigravity.md | 前端任务指定文件 |
| dev/backend | backend.md | 后端任务指定文件 |
| integration | review.md | 由集成人员记录审查及验收，审查会话只读 |

先提交自己的实现和测试，再把实现提交号、测试结果、风险及下一步写入各自的交接文件并提交。按任务 ID 追加记录。仅暂存自己负责的文件。通知对方任务 ID 和交接提交号，对方用 git show 读取。禁止把密钥、真实隐私数据或完整运行日志写入仓库。

## 3. 集成和审查

协调者在干净的 integration 工作区同步任务基线，按提交号合入双方已交付的变更，记录基线和集成提交。实行**双层复审节奏（D-013）**：前后端日常开发均由独立的 **Codex（`gpt-6.2-sol`）** 会话在各自工作区完成（保留既有交接文件 `antigravity.md` 与 `backend.md`）；每完成一个小环节，新开**全新独立只读 Codex（`gpt-6.2-sol`）会话**快速复审（严禁复用前端开发会话、后端开发会话或协调会话，问题交回对应开发会话修复）；每个**大环节（里程碑收官）**完成后，默认由全新只读 **Codex（`gpt-6.3-astra`）** 会话在 `integration` 只读执行全栈**工程代码审查**（检查 `git diff <基线>..<集成提交>`，同时核对需求、测试和接口），发现的问题统一交由 **Codex（`gpt-6.3-astra`）在对应工作区**（前端在 `worktrees/frontend` / `dev/frontend` 更新 `docs/handoff/antigravity.md`，后端在 `worktrees/backend` / `dev/backend` 更新 `docs/handoff/backend.md`）修改至全新只读 Codex（`gpt-6.3-astra`）复审通过（不得复用修改会话）。主仓库协调会话（Antigravity Gemini Neon）负责**教学内容审查**；协调者自测冒烟证据与独立审查证据须分开记录，不得混用。若 Codex（`gpt-6.2-sol` 或 `gpt-6.3-astra`）不可用，必须先暂停并向用户汇报，未经确认不得自动切换备选模型（备选审查模型为全新 Antigravity Claude Opus 5.5 只读会话）。集成人员把结论写入 review.md。

每个里程碑交付须提供四件套：测试报告、已知问题、启动方式、人工验收清单。禁止未经授权向远程仓库推送代码。验收通过（每个里程碑审查修复后须等待用户人工体验和验收）且用户授权后，由协调者将 integration 合入 main，更新看板。保留合并历史，下一轮前在各工作区检查能否快进到新基线。不要把未验收的集成分支当成稳定版。
