# RUST-002 知识树 DAG 图算法迁移

## 原有算法与调用链

- 数据模型：`knowledge_nodes`（字符串 ID）+ `knowledge_edges`
  （source_id=前置节点，target_id=依赖节点）。
- 唯一纯图计算：`backend/app/services/tree.py:validate()` 用
  `graphlib.TopologicalSorter(deps).prepare()` 做环路检测，
  `deps` 为 target -> [prerequisite_ids]，环路时抛
  422 `CYCLE_DETECTED` 并带 `cycle_path`。
- 调用链：节点创建/更新（routers/tree.py 两处）与整树导入
  （import_tree）都经 validate()；删除节点/依赖不做图计算。
- 不存在独立的拓扑排序业务输出或可达性判断：
  `unmet_prerequisites` 只看直接前置的掌握状态（提醒不锁定）；
  backup.py 的 TopologicalSorter 是恢复表顺序，属备份恢复
  机制，不在本任务范围。故迁移范围仅环路检测（新增依赖的
  可达性判断即同一检查）。

## Rust 实现

`winter_rust.find_cycle(deps: list[(id, [prereq_ids])])`
-> `list[str] | None`：

- 迭代式三色 DFS，显式栈，无递归，深链不溢出；O(V+E)。
- 节点 ID 先映射为索引，邻接表 Vec<Vec<usize>>。
- 返回 cycle_path 方向与 graphlib 一致（“是前置”方向，
  [start, ..., start]），确定性按输入顺序遍历。
- 重复边无害；未知前置/重复节点 ID 抛 ValueError
  （业务层此前已校验引用存在性，语义不变）。
- 纯计算段释放 GIL（allow_threads）；无 unsafe；
  Rust 不访问 SQLite。

## Python 桥接与业务接入

`backend/app/graph_algorithms.py` 为唯一入口，模式与 RUST-001
一致：`WINTER_RUST_GRAPH_BACKEND=auto|rust|python`，实验版
默认 Rust，纯 V1 环境 auto 回退 Python 参考实现（原 graphlib
代码原样保留），`WINTER_RUST_REQUIRE_BRIDGE=1` 强制 Rust 且
与 =python 冲突直接报错，Rust 运行时失败不静默回退。
`tree.validate()` 改走 find_cycle，错误码/状态码/cycle_path
语义不变；Schema、API、前置提醒与 mastery 规则未动。

## 测试

- Rust 单测新增 4 项（空图/菱形/不连通、自环/两节点/多节点环
  及 graphlib 方向、重复边/未知引用、10 万深链）。
- Python 新增 test_graph_algorithms.py 16 项：固定用例差分、
  固定种子 300 个随机图差分（合法性一致 + cycle_path 有效性）、
  2 万深链、5000 节点随机 DAG 插边成环、未知引用拒绝、
  显式回退/强制冲突、强制模式真实 HTTP 业务调用 Rust 证据
  （自环 PATCH 422 CYCLE_DETECTED + 合法更新 200，均监测到
  Rust 调用）。

## 性能基准（bench_dag.py，完整输出 bench-rust002-output.txt）

release 构建、相同输入、固定种子、多轮中位数（ms）：

| 节点 | 图 | Python | Rust 端到端 |
|---|---|---|---|
| 100 | sparse | 0.191 | 0.061 |
| 1000 | sparse | 2.120 | 0.605 |
| 10000 | sparse | 24.172 | 5.820 |
| 100000 | sparse | 525.188 | 80.304 |
| 100000 | chain | 405.302 | 52.760 |
| 100000 | branching | 895.672 | 127.019 |
| 100000 | cyclic/insert | 373.677 / 388.191 | 66.001 / 64.101 |

- Rust 约 3–7 倍快；参数转换（list(deps.items())）在 10 万
  节点约 12 ms，包含在端到端内仍显著占优；FFI 字符串拷贝
  是 Rust 侧主要成本之一。
- 峰值 RSS（10 万 sparse 子进程）：双方均 137.7 MiB，
  主要为 Python 侧图数据本身。
- 真实规模评价：个人知识树通常数百至数千节点，Python 原
  实现 0.2–2 ms 本就不构成瓶颈，用户无感知差异；收益主要
  在导入大树/批量校验的余量与后续图算法（RUST-003 统计等）
  的可信基线，不应夸大为体验提升。

## 风险与遗留

- cycle_path 具体节点顺序在多环图中可能与 graphlib 不同
  （均为有效环、方向一致、首尾相同），前端仅展示时无影响；
  若未来依赖精确路径需再对齐。
- 平台仅 Linux 实测；本机 Ubuntu 未实测。
