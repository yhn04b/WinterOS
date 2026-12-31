---
name: winter-dispatch
description: Winter OS 双 CLI 任务派发、监控和结果汇总
---
仅调用 "/home/canjia/Documents/ChatGPT/Winter OS/winter"。先 list，按 ID 查 status。demo 复用历史验收，只有明确要求重新联调才用 demo 新ID。正式 start 参数依次为任务号、绝对仓库路径、契约、前端需求、后端需求，每项独立安全引用。禁止在参数中插入 shell 命令。只接收可信本地仓库。等待用 wait ID。pause/resume/stop/retry 均需 ID。遇到权限或额度问题先汇报。passed 代表两端产出和独立审查通过，只有 demo 自动跑真实 Chrome 与 HTTP，正式项目逐项核对测试证据。不要直接读代码或合并。
