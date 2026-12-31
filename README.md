# Winter OS

当前处于需求筹备阶段。直接在 Codex 和 Antigravity 两个独立会话中协作，无需启动 Hermes 或任何调度服务。

## 日常使用

在项目目录分别打开 Codex 和 Antigravity。本机终端入口为 `codex` 和 `~/.gemini/bin/agy`。开始前让两边阅读 [协作约定](AGENTS.md)，使用同一份 API 契约。

1. 在 Codex 中讨论需求、接口、验收条件，明确前后端各自负责的文件。
2. 把前端任务和契约交给 Antigravity。两边可并行开发，避免同时修改共享文件。
3. 两边分别测试，记录实际执行结果。再开全新的 Codex 只读会话审查两端改动。前端问题交回 Antigravity，后端问题交回 Codex，修复后重新审查。

## 可选工具

日常直接对话无需运行脚本。保留的 `./winter` 可直接调用本地双 CLI，角色说明来自本仓库的 [前端](roles/fe.md) 与 [后端](roles/be.md)。脚本仅适合有干净 Git 基线、同时改动 frontend/ 和 backend/ 的任务。运行 `./winter help` 查看用法，`./winter list` 查看历史记录。使用新任务号运行 demo 会消耗模型额度。只有示例项目配有自动 HTTP 和浏览器测试。

`install.sh` 仅初始化本地 smoke 示例仓库。旧 Hermes 方案保存在 archive/hermes，供历史查阅，无需运行。此前的 demo 和 flow1 均为基础设施联调，不属于正式业务。
