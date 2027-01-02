# 交接流程

本机四个 Git Worktree（`main`、`worktrees/frontend`、`worktrees/backend`、`worktrees/integration`）共享 Git 对象和分支引用，各自有独立文件与暂存区。Muse 在云端独立克隆中工作，与本机不共享文件系统；云端与本机只通过远程仓库的分支、提交和 PR 交接。保存文件不会同步到其他目录，提交并推送后可用 `git show` 跨分支读取。

现阶段为 Muse 试运行期（见 [协作约定](../../AGENTS.md) 与 [决策记录 D-015](../DECISIONS.md)）：Codex 负责整体规划、核心架构决策、接口契约、任务派发、集成与大环节审查；Muse 负责小环节开发与独立复审，开发与审查使用相互独立的会话。

## 1. 领取任务

先检查当前分支和未提交改动。云端独立克隆领取任务前必须先执行 `git fetch origin` 同步远程引用，以 `origin/main` 或派单指定的派发 SHA 读取任务看板及契约，避免读取过期的本地 `main`。远程 `integration` 分支存在：里程碑任务以 fetch 后的 `origin/integration` SHA 为准，本机 `integration` Worktree 仅在工作区干净且可快进时同步到 `origin/integration`，不可快进时先报告协调者，不得强推或重置。

```bash
git status -sb
git worktree list
git fetch origin
git show origin/main:docs/TASKS.md
git show origin/main:docs/API.md
git show origin/main:docs/handoff/coordinator.md
git show origin/main:docs/handoff/frontend.md
git show origin/main:docs/handoff/backend.md
git show origin/integration:docs/handoff/review.md
```

协调会话先在 `main` 提交需求、契约、看板和派单说明，派单必须写明：任务 ID、**任务基线 SHA**（完整 40 位）、任务分支、允许改动路径、契约版本与验收条件。Muse 确认任务已派发且云端克隆干净后，从基线 SHA 拉出独立分支（建议 `muse/<任务ID>-<简短描述>`）；本机 Worktree 任务则在各自工作区用 `git merge --ff-only <派发提交>` 同步。若已有分叉、暂存内容、文件冲突或契约不一致，先报告协调者。不要强推、重置或清除他人的文件。没有已派发任务时只做准备或报告，禁止自行开始业务开发。

## 2. 并行交付

| 分支 | 唯一负责的交接文件 | 可改范围 |
|---|---|---|
| main | coordinator.md | 看板、需求、架构、契约、决策 |
| muse/<任务ID>-<简短描述>（前端任务） | frontend.md | 前端任务指定文件 |
| muse/<任务ID>-<简短描述>（后端任务） | backend.md | 后端任务指定文件（默认 `backend/**`；`scripts/start.sh` 仅派单明确列出时可改） |
| dev/frontend | frontend.md | 大审后 Codex 前端修改指定文件 |
| dev/backend | backend.md | 大审后 Codex 后端修改指定文件 |
| integration | review.md | 由集成人员记录审查及验收，审查会话只读 |

前端交接文件原名 `antigravity.md`，自 OPS-004 起改为与模型无关的 `frontend.md`；历史记录中的旧文件名保留不改写，新记录一律写入 `frontend.md`。

先提交自己的实现和测试，再把**交付 SHA**（实现提交与交接提交的完整 40 位哈希）、变更摘要、测试结果、风险说明、遗留问题及下一步写入各自的交接文件并提交。按任务 ID 追加记录。仅暂存自己负责的文件。经用户授权后推送任务分支并创建 PR：独立小任务 PR 的目标分支为 `main`，里程碑范围内任务 PR 的目标分支为 `integration`；PR 描述须写明任务 ID、任务基线 SHA、交付 SHA、测试证据与风险。禁止把密钥、真实隐私数据或完整运行日志写入仓库。禁止直接推送 `main`、强制推送或未经批准合并 PR。

## 3. 集成和审查

实行**双层复审节奏**：小环节开发由 Muse 在独立分支完成，每完成一个小环节，由与开发相互独立的 Muse 只读会话快速复审（严禁复用开发会话或协调会话，问题交回开发会话修复）；每个**大环节（里程碑收官）**完成后，默认由全新只读 **Codex（`gpt-6.3-astra`）** 会话在 `integration` 只读执行全栈**工程代码审查**（检查 `git diff <基线>..<集成提交>`，同时核对需求、测试和接口）。

- **审查目标 SHA**：小环节独立复审以 PR 当前头提交为审查目标 SHA（PR Head SHA）并在审查记录中写明；大环节审查以组件合入后的集成提交 SHA 为审查目标，两者不得混用。审查开始后 PR Head 变化的，原审查结论失效，须对新目标 SHA 重新复审（至少覆盖增量 diff 与受影响测试）。
- **大环节返修分工**：大环节审查发现的普通实现缺陷优先由 Muse 返修（独立分支、独立复审）；仅架构性缺陷、高风险问题或 Muse 无法解决的问题交由 **Codex（`gpt-6.3-astra`）在对应工作区**（前端在 `worktrees/frontend` / `dev/frontend` 更新 `docs/handoff/frontend.md`，后端在 `worktrees/backend` / `dev/backend` 更新 `docs/handoff/backend.md`）修改。返修完成后，**大环节最终复审仍由全新独立只读 Codex 会话负责**（不得复用修改会话）。
- **候选合并验证与集成方式**：独立小任务面向 `main` 的 PR，必须先在隔离集成环境（独立临时 Worktree/克隆或干净的 `integration` Worktree）将 PR Head 合入当前 `origin/main` 形成候选合并结果，通过全量回归及必要审查后，再经用户授权合入 `main`；里程碑任务 PR 面向 `integration` 时同理先验证候选合并结果。目标分支发生变化时，即使 PR Head 未变化，也必须重新验证候选合并结果；审查与回归结论绑定 PR Head SHA、目标分支 SHA 与候选合并 SHA 三者。协调者在干净的本地 Worktree 中 fetch 后按交付 SHA 合入（保留合并历史，不强推、不重置他人提交），记录基线、交付与集成提交 SHA。基线已推进导致冲突时，由 Muse 将目标分支合入任务分支、解决冲突并重跑测试，产生新的审查目标 SHA 后重新复审。
- **集成后回归**：每次集成后必须运行全量回归（后端 `pytest`、前端 `npm test`、`npm run typecheck`、`npm run build`），记录命令、退出码与通过/失败/跳过数，并与基线结果对比；回归未通过不得进入验收或合并 `main`。

Codex 主仓库协调会话负责**教学内容审查**；协调者自测冒烟证据与独立审查证据须分开记录，不得混用。Codex 任一会话（包括主仓库协调会话与大环节审查会话，不局限于 `gpt-6.3-astra`）额度不足或服务故障导致规划统筹、核心架构决策、派发集成或大环节审查不可用时，必须先暂停受影响的工作并向用户汇报，未经用户明确确认不得自动切换备选模型（备选审查模型为全新 Antigravity Claude Opus 5.5 只读会话）；Muse 不可用时同样先暂停并汇报。集成人员把结论写入 review.md。

每个里程碑交付须提供四件套：测试报告、已知问题、启动方式、人工验收清单。禁止未经授权向远程仓库推送代码。验收通过（每个里程碑审查修复后须等待用户人工体验和验收）且用户授权后，由协调者将 integration 合入 main，更新看板。保留合并历史，下一轮前在各工作区检查能否快进到新基线。不要把未验收的集成分支当成稳定版。

## 4. Muse 试运行评估

试运行自 OPS-004 合入 `main` 之日起算，运行满一周或完成五个实际开发任务（以先到者为准，文档类任务不计）后进入评估。每项任务的交付记录须包含可统计的原始数据：首次独立复审是否通过、返工次数、缺陷数量及严重程度、Codex 介入次数（计划内大环节审查与计划外介入分开计数）、额度消耗（按各平台可查口径记录，无法精确计量时注明口径）。评估汇总写入任务看板，由用户决定扩大 Muse 权限、维持试运行范围或回退到原分工；用户作出决定前不得自行扩大范围，评估期满而用户尚未决定时，暂停承接新的 Muse 开发任务，仅保留只读复审与报告。
