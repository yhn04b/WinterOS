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
- Python 新增 test_graph_algorithms.py 20 项：固定用例差分、
  固定种子 300 个随机图差分（合法性一致 + cycle_path 有效性）、
  2 万深链、5000 节点随机 DAG 插边成环、未知引用拒绝、
  显式回退/强制冲突、强制模式真实 HTTP 业务调用 Rust 证据
  （自环 PATCH 422 CYCLE_DETECTED + 合法更新 200，均监测到
  Rust 调用），以及创建/整树导入路径调用 Rust、拒绝后数据
  不变、重复节点 ID 异常、扩展缺失与加载异常区分。

## 性能基准（bench_dag.py + Rust example，完整输出 bench-rust002-output.txt）

三种 Rust 口径分别实测（不以中位数相加替代）：`rust_e2e`
含 Python 参数准备 + PyO3 提取 + 计算 + 返回转换；
`rust_prebuilt` 为预构建参数调用；`rust_core` 为独立 Rust
example 基准（同形状图，非逐字节相同输入）。cyclic 为链闭合
成单大环，insert 为稀疏 DAG 加一条拟新增回边，二者已区分。
release 构建、固定种子、多轮中位数（ms，sparse 图）：

| 节点 | Python | Rust 端到端 | Rust 预构建 | Rust 核心 |
|---|---|---|---|---|
| 100 | 0.188 | 0.068 | 0.061 | ~0.02 |
| 1000 | 2.068 | 0.613 | 0.574 | ~0.2 |
| 10000 | 24.142 | 6.943 | 6.677 | ~3 |
| 100000 | 422.975 | 87.750 | 73.661 | 30.094 |

10 万节点 cyclic：Python 373.5 / 端到端 74.1 / 核心 27.2 ms；
insert：336.4 / 76.6 / 23.5 ms。参数准备约 10–13 ms（10 万），
PyO3 字符串提取是端到端与核心之间差距的主要来源。
峰值 RSS（10 万 sparse）：双方均 132.7 MiB。

- 真实规模评价：个人知识树数百至数千节点时 Python 原实现
  0.2–2 ms 本就不构成瓶颈，用户无感知差异；Rust 端到端约
  3–5 倍快只在大树导入/批量校验时有余量价值，不夸大。

## 风险与遗留

- cycle_path 具体节点顺序在多环图中可能与 graphlib 不同
  （均为有效环、方向一致、首尾相同），前端仅展示时无影响；
  若未来依赖精确路径需再对齐。
- Rust 核心基准输入与 Python 侧同形状、非逐字节相同（LCG vs Python RNG），核心数字仅作量级参考。
- 平台仅 Linux 实测；本机 Ubuntu 未实测。

## 第一轮审查返修

- 基准口径：端到端含参数准备实测，预构建与 Rust 核心
  （examples/bench_dag.rs）分开报告，cyclic/insert 已区分。
- 回退机制：rust_bridge 区分 RustBridgeMissing（未安装，
  auto 可回退）与加载异常（上抛）；RUST-001 的
  file_integrity 同步收紧为仅缺失时回退。
- API 契约核对：docs/API.md 仅示例 cycle_path 格式，未要求
  精确顺序；前端仅展示 join。保留当前算法与差异说明。
