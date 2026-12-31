# Winter OS 协作环境

2026-12-31 本机部署。这里是调度工具仓库，正式业务尚未开始。不要在此仓库中存放真实数据或密钥。

## 日常操作

打开 Hermes Desktop，选择 winter-lead 新会话，确认模型为 openai-codex / gpt-6.3-astra。已有默认 Agent 的对话不会自动切换。应用已运行时直接使用，未运行时可从应用菜单启动，或执行以下命令。

```bash
cd "/home/canjia/Documents/ChatGPT/Winter OS"
hermes desktop --skip-build --cwd "$PWD"
```

可直接发送以下消息。

- “列出所有任务，查询 flow1 的前端、后端、测试和审查结果，不重新执行。”
- “用新任务号 flow2 运行最小联调，等到完成后汇报。” 这会消耗模型额度。
- “暂停 flow2”“恢复 flow2”“停止 flow2”“检查失败原因，只重试失败阶段”。
- 正式项目准备好后可说“仓库在〈绝对路径〉，任务号〈唯一编号〉。先定 API 契约，再派发前后端、测试和独立审查。汇报补丁及未验证项，不合并。”

普通任务要求可信、干净、有提交的本机 Git 仓库，双方各有改动，分别在 frontend/ 和 backend/。契约作为任务说明保存。尚未支持纯单端任务、跨目录变更和自动合并。任务之间的依赖由主会话安排，未实现跨任务自动依赖队列。正式项目测试命令需随技术栈确定，当前只有 demo 有强制集成测试。普通任务的 passed 仅表示产出范围和审查通过，需看测试报告。

## 实际路由与权限

- ~/.hermes/profiles/winter-lead/SOUL.md 负责规划、调度、状态和汇总。原生 Hermes 模型通过 OpenAI Codex OAuth 调用。仅配置 terminal、skills 工具集。只运行 winter 是角色指令，终端本身仍有本机用户权限。
- ~/.hermes/profiles/winter-fe/SOUL.md 由 worker.py 加载，前端使用 ~/.gemini/bin/agy 1.6.5，gemini-4-neon-medium，accept-edits 加 sandbox。无头模式请求命令权限被拒后改用文件编辑，浏览器测试由外部程序执行。
- ~/.hermes/profiles/winter-be/SOUL.md 同样由 worker.py 加载，后端使用 ~/.local/bin/codex 0.171.0，gpt-6.3-astra，exec --ephemeral。开发 workspace-write，审查另开 read-only 进程，只提供任务与合并后的 staged diff 所在克隆。前端意见仅交回 agy，后端意见交回 Codex，最多修复一轮再新会话复审。
- 三个 Profile 都有独立 config.yaml，直接打开子 Profile 属于普通 Hermes 会话，不能代替上面的 CLI 路由。请只从 lead 派单。未安装 advanced-delegation，其 profile_routes 会另开 Hermes 子会话。当前子任务状态在 winter 中查询，不进入原生子代理列表。未接入 DeepSeek Harness。
- 模板位于 roles/，主 Skill 已装入 ~/.hermes/profiles/winter-lead/skills/winter-dispatch/。install.sh 用于本机重装，会先把各 Profile 的 SOUL.md、config.yaml 备份到该 Profile 的 backups/winter-*。变更路径时先改角色和 Skill 中的绝对路径。默认 Profile 未切换。不要把 ~/.hermes、.runs 或登录文件提交到版本库。
- Codex CLI 登录来源为 ChatGPT，Hermes 另有 openai-codex 授权。agy usage 可读账户额度，运行前后 Gemini 五小时剩余显示 100% 和 99%。不能据此推算费用或具体套餐。脚本不传 API 密钥，不启用付费回退。Hermes 原有 Google 密钥未作为本项目执行端。Profile 仍可能读取共享登录，不能视为独立系统账户。

## 运维与恢复

```bash
./winter help
./winter list
./winter status flow1
./winter wait flow1
# 以下仅在需要时对实际任务号使用
# ./winter pause ID
# ./winter resume ID
# ./winter stop ID
# ./winter retry ID
# ./winter start ID /绝对路径/仓库 '契约' '前端要求' '后端要求'
```

同 ID 同任务复用结果，参数或基线不同会拒绝。每个任务是 systemd 用户服务 winter-ID.service，关闭聊天不会主动停止服务。冻结时间仍计入超时，单次 CLI 15 分钟，服务最长 75 分钟。注销、重启可能中断服务，重新进入后查 list，按需 retry。已完成的 .ok 角色跳过，未完成阶段可能再次消耗额度。停止不会退还已发出的请求。会话关闭后不会主动通知，新会话可查状态。

.runs/ID/ 下 task.json 记录基线与要求，state 记录阶段，fe、be、review 是独立克隆，fe.patch、be.patch 是候选补丁。*.out 为结果，*.log 是私有诊断日志，tests 为 demo 验收记录。review 克隆可用 git diff --cached 查看。范围检查在产出后进行，Git 克隆不提供系统级隔离。不要在这些临时克隆手工改代码，重试会刷新审查副本。

- failed 时先查 status 和本地日志。权限被拒时保留沙箱，检查路径和测试方式。涉及登录时由本人确认，使用 codex login status、~/.gemini/bin/agy usage 或 Hermes 模型设置检查。不要粘贴原始日志或凭据。
- interrupted 时检查 systemctl --user status winter-ID.service 或 journalctl --user -u winter-ID.service。needs-human 表示复审仍有问题，先处理遗留意见，再用新编号派单。
- 如需还原，关闭相关会话、停止运行中的任务，从对应 backups/winter-* 选择所需版本恢复两个文件，再新建会话。无需删除任何 Profile。

## 验收记录

Ubuntu 26.04 LTS，Intel Core Ultra 7 251HX，系统可见 30 GiB，RTX 5070 Laptop 8151 MiB，Git 2.53，Hermes Agent 1.1.1，Desktop 安装自同一源码树。未升级工具。主目录未找到旧压缩包。

demo 分阶段实测 3 项单测。flow1 由 Hermes CLI 主会话发起并等待汇总，5 项单测通过。两轮均通过真实 HTTP、Chrome 点击成功、模拟断网失败及独立只读审查。随后增加 Bubblewrap 隔离并对两份产物重跑，后端只继承回环监听套接字，Chrome 使用独立临时目录。未实测 iPad。Desktop 查询 demo 已由用户确认并核对会话，尚未在原生窗口新建整轮任务。暂停、恢复、停止使用真实 systemd sleep 服务验证。非零退出、权限和超时、返修与复审分派采用本地测试替身，未制造真实模型审查缺陷。

```bash
python3 -m unittest -v test_dispatch
(cd .runs/flow1/review && python3 ../../../check_demo.py)
```

参考 [Hermes Desktop](https://hermes-agent.nousresearch.com/docs/user-guide/desktop/)、[Delegation](https://hermes-agent.nousresearch.com/docs/user-guide/features/delegation/)、[Antigravity Headless](https://antigravity.google/docs/cli/headless/)、[Codex exec](https://developers.openai.com/codex/noninteractive/)。
