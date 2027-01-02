# RUST-003 学习数据聚合迁移

## 源码分析与迁移决策

学习统计的绝大部分已由 SQLite 高效完成，保持不变：
`learning_analytics` 的按日分钟/任务数 GROUP BY、领域分钟
JOIN+GROUP BY、论文状态 FILTER 计数、活跃日期 HAVING 查询；
`overview` 的当日/总分钟与任务计数；周目标的区间 sum。
把这些改成查明细再跨语言聚合只会更慢，明确不迁移。

Python 中实际存在的纯计算仅一处：`learning_analytics` 在
SQL 结果之后构建零填充日序列、求总分钟/活跃天数、走
streak（连续活跃天数，含“今天未活跃不断 streak”与
date.min 边界）。窗口 API 限定 1–90 天（默认 14）。
专注时长取整（round+clamp）与 mastery 等业务规则不迁移。

迁移范围即该纯计算：`winter_rust.aggregate_learning`。

## Rust 实现

- 输入：start ordinal、days、minutes/done 按日映射、
  active_dates 集合；输出日序列、总分钟、活跃天数、streak。
- 日期换算用 civil-from-days 算法（无日期 crate），与
  Python date.toordinal/isoformat 对齐，闰日已测。
- i64 checked 累加，溢出抛 OverflowError；days<1 报错。
- 纯计算释放 GIL；不访问 SQLite；无 unsafe。
- 复杂度 O(days + M + T + A + streak)：分钟/任务映射与活跃
  集合构建 O(M+T+A)，日序列 O(days)，streak 遍历 O(streak)；
  空间 O(days + M + T + A)。
- 输入边界：start ordinal 须在 date.min..date.max
  （1..3652059），days 为正整数，结束 ordinal 用 checked
  运算且不得超出 date.max，分配前拒绝；核心不硬编码
  HTTP 的 90 天上限，大规模合成窗口仍可用。
- 异常语义差异（已记录）：窗口超出 date.max 时 Rust 抛
  ValueError，Python 参考实现抛 OverflowError（timedelta
  运算）。HTTP 路径可达性已核实：days 限定 1..90、
  end_date 经 Day 校验为合法日历日（<=9999-12-31），且
  service 在 days>end ordinal 时先行拒绝，故窗口恒在
  date.min..date.max 内，该差异在 HTTP 路径不触发；
  直接调用桥接时仍可能遇到。i64 累加溢出抛 OverflowError，Python 为
  任意精度不溢出——分钟总量现实中远低于 i64 上限。
- Python 桥接 `backend/app/learning_aggregation.py`，模式与
  RUST-001/002 一致：默认 Rust、原 Python 逻辑保留差分/显式
  回退（WINTER_RUST_LEARNING_BACKEND）、auto 仅扩展缺失回退、
  强制模式不静默回退。API 响应、时区/日期边界语义不变
  （日期仍是本地日历日字符串，无时区转换）。

## 测试

- Rust 单测新增 4 项（日期换算已知值含闰日、空数据与
  streak 规则、零时长/溢出/非法 days）。
- Python 新增 15 项：固定用例差分（空、零时长、跨月跨年、
  闰日、date.min、streak 间断）、固定种子 200 组随机差分、
  36500 天合成、溢出、回退/强制冲突/加载异常、强制模式
  真实 HTTP `/analytics/learning` 监测 Rust 调用。
- 未关联节点/已删除节点历史记录由 SQL JOIN 语义决定，
  本次未改 SQL，故不适用新增测试；时区不参与计算。

## 性能（bench_learning.py + example，完整输出 bench-rust003-output.txt）

中位数 ms（隔日活跃 30 分钟；rust_e2e 为完整业务桥接，
含参数准备/PyO3 提取/计算/返回转换/字典构造）：

| 天数 | Python | Rust 端到端(桥接) | Rust 预构建 | Rust 核心 |
|---|---|---|---|---|
| 14（默认） | 0.025 | 0.013 | 0.007 | — |
| 90（API 上限） | 0.137 | 0.059 | 0.041 | — |
| 1000 | 1.543 | 0.683 | 0.438 | 0.243 |
| 100000 | 181.4 | 100.1 | 59.5 | 29.1 |

峰值 RSS（独立子进程，相同输入/等价输出）：90 天与
100000 天双方均为 70.6 MiB。注意 Python 子进程经
bench_learning.make 间接导入了 winter_rust，双方均含扩展
加载开销；四组 RSS 相同不足以证明聚合增量内存完全相同，
更严格的增量内存测量纳入 RUST-005。

诚实评价：真实窗口 ≤90 天时双方都在 0.15 ms 以内，差异
完全被 SQL 与 HTTP 开销淹没，用户无感知。迁移价值是把
最后一块 Python 纯计算纳入已验证的桥接/差分体系，并为
RUST-005 架构评估提供完整样本；不应以性能为由宣称收益。

## 风险与遗留

- active_dates 全量传入（历史活跃日集合），个人规模无碍；
  若未来历史达数万天，转换成本线性增长，可再评估只传
  streak 所需尾部。
- 平台仅 Linux 实测；本机 Ubuntu 未实测。

## 第一轮审查返修

- rust_e2e 改为完整业务桥接实测（含字典构造）；对等内存
  基准（90/100000 天，双方子进程）。
- 日期/整数边界保护与 date.max/非法 ordinal/越界/溢出测试。
- 非空 HTTP 集成（每日时长/零填充/任务数/总量/活跃/streak
  跨窗口起始、Python/Rust 响应结构及数值一致（JSON 对象相等））与 auto 运行时
  异常传播测试。
