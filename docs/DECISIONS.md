# 决策记录

## D-001 · 2026-12-31 · 已确认

采用 Codex 与 Antigravity 直接协作。双方使用独立工作区，以 Git 提交和交接文档交换信息。Codex 负责后端，独立 Codex 会话审查两端，Antigravity 负责前端。当前不使用 Hermes 或 DeepSeek Harness。用户触发下一阶段，客户端不会自动互相通知。

## D-002 · 2026-12-31 · 已确认

调整 D-001 的分工。Claude 在 Antigravity 主仓库会话中负责整体筹划、接口契约、任务派发和共享文档维护，不写业务代码。Codex 负责后端，并默认以全新只读会话审查两端。Antigravity 前端会话负责前端。Codex 额度不足或用户指定时，由全新的 Antigravity Claude 只读会话审查。客户端之间仍不自动通知，由用户触发下一阶段。D-001 中其余约定继续有效。

## D-003 · 2026-12-31 · 已确认

细化 D-002 的模型分工。Antigravity 主仓库协调会话使用 Gemini Neon 或 Claude Opus 5.5 负责整体筹划、接口契约、任务派发和共享文档维护，不写业务代码。Codex 负责后端。Antigravity（agy）前端会话负责前端。独立代码审查默认使用全新 Codex（gpt-6.3-astra）只读会话，Codex 额度不足或用户指定时改用全新 Antigravity Claude Opus 5.5 只读会话。D-001、D-002 中其余约定继续有效。

后续每项记录日期、状态、背景、选项、选择依据、影响、替代或撤销条件。业务技术栈尚未确定。
