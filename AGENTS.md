# Winter OS 协作约定

直接使用 Codex 和 Antigravity。不要启动 Hermes、调用其 Profile 或自动派发其他模型任务，除非用户另行要求。

- Antigravity 主仓库协调会话（Gemini Neon 或 Claude Opus 5.5）负责整体筹划与调度：需求梳理、接口契约、任务拆分与派发、集成及验收建议。维护 main 上的共享文档，不写业务代码。
- Codex 负责后端、数据库、算法和后端测试。独立审查默认使用全新 Codex（gpt-6.3-astra）只读会话，检查前后端，报告具体问题及验证依据。
- Antigravity 前端会话负责前端、可视化、交互、桌面和 iPad 适配、前端测试及前端返修，不承担代码审查。
- Codex 额度不足或用户指定时，改用全新的 Antigravity Claude Opus 5.5 只读会话审查，要求相同。审查会话不得同时承担开发或调度。
- 并行前先确认接口和文件归属。保留另一方的改动，不擅自修改共享契约。汇报已运行的测试及未验证项。
- 现有 smoke 和 .runs 是联调材料。正式业务架构未定，待用户明确提出开发任务后再实施。

## 会话启动与交接

1. 先运行 `git status -sb` 和 `git worktree list`，核对分支和目录。错开工作区时停止写入，不要强行切换分支。
2. 读 [交接流程](docs/handoff/README.md)。以 `git show main:docs/TASKS.md` 的派发状态为准。没有已派发任务时只做准备或报告，禁止自行开始业务开发。
3. 遵守任务中指定的基线、接口版本和文件归属。共享文档由主仓库协调会话（Gemini Neon 或 Claude Opus 5.5）维护，其他会话只更新各自的交接文件。交付时记录验证证据和遗留问题，避免覆盖他人改动。
